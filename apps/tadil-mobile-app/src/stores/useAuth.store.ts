import { apiClient, apiInstance } from "@/integration/api";
import { AuthResponseDto, User, UpdateProfileDto, DisplayAddressDto, CreateAddressDto, UpdateAddressDto } from "@/integration/dtos";
import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import { disablePushForSession, enablePushForSession } from "@/push/pushNotifications";
import { bearerFromHeaders, unauthorizedSessionAction } from "@/utils/sessionAccess.util";
import { defineStore } from "pinia";
import { ref } from "vue";

type StoredSession = { token: string; userId: string; userRole: string };

export const useAuthStore = defineStore("auth", () => {
  const userId = ref("");
  const userRole = ref("");
  const token = ref("");
  const userInfo = ref<User | null>(null);
  const userAddresses = ref<DisplayAddressDto[]>([]);
  const walletDetails = ref<any>(null);
  let isLoggingOut = false;
  let handling401 = false;
  // Bumped on every login and logout so a slow restore cannot overwrite a newer session.
  let sessionGen = 0;
  // One restore at a time. Later callers, including the notification tap, wait for it.
  let restoring: Promise<void> | null = null;
  // Preference writes run in order so an older login cannot land after a newer one.
  let writeQueue: Promise<void> = Promise.resolve();

  function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = writeQueue.then(task, task);
    writeQueue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  async function readStoredSession(): Promise<StoredSession> {
    const readOnce = async (): Promise<StoredSession> => {
      const [storedToken, storedUserId, storedUserRole] = await Promise.all([
        Preferences.get({ key: "token" }),
        Preferences.get({ key: "userId" }),
        Preferences.get({ key: "userRole" }),
      ]);
      return {
        token: storedToken.value || "",
        userId: storedUserId.value || "",
        userRole: storedUserRole.value || "",
      };
    };

    const first = await readOnce();
    // Opening the app from an iOS notification can ask for the saved login
    // before the native storage bridge answers. One empty read is not a logout.
    if (first.token || !Capacitor.isNativePlatform()) return first;
    await new Promise((resolve) => setTimeout(resolve, 300));
    const second = await readOnce();
    return second.token ? second : first;
  }

  function applySession(stored: StoredSession) {
    token.value = stored.token;
    userId.value = stored.userId;
    userRole.value = stored.userRole;
    apiInstance.setSecurityData(stored.token || null);
  }

  function initAuth() {
    if (!restoring) {
      const gen = sessionGen;
      restoring = restoreSession(gen).catch((error) => {
        console.error("Failed to restore the saved session", error);
      });
    }
    return restoring;
  }

  async function restoreSession(gen: number) {
    const stored = await enqueue(() => readStoredSession());
    if (gen !== sessionGen) return;
    applySession(stored);
    if (!stored.token) return;

    await fetchProfile();
    if (gen !== sessionGen || token.value !== stored.token) return;
    await fetchAddresses();
    if (gen !== sessionGen || token.value !== stored.token) return;
    if (stored.userRole === "tailor" || stored.userRole === "courier") {
      await fetchWallet();
    }
    // fetchProfile signs out on a rejected session; only a live one gets pushes.
    if (gen === sessionGen && token.value) void enablePushForSession(userRole.value);
  }

  /**
   * A request came back 401. Sign out only when this phone's saved login is the
   * one the server refused. A newer login kept on the phone is put back instead,
   * which is what a notification tap must see.
   */
  async function noteUnauthorized(headers: unknown) {
    if (isLoggingOut || handling401) return;
    handling401 = true;
    try {
      const failed = bearerFromHeaders(headers);
      const stored = await enqueue(() => readStoredSession());
      const action = unauthorizedSessionAction(token.value, failed, stored.token);
      if (action === "ignore") return;

      if (action === "restore") {
        sessionGen++;
        const gen = sessionGen;
        applySession(stored);
        try {
          const { data } = await apiClient.authControllerGetProfile();
          if (gen !== sessionGen) return;
          userInfo.value = data;
          await fetchAddresses();
          if (gen !== sessionGen) return;
          if (stored.userRole === "tailor" || stored.userRole === "courier") {
            await fetchWallet();
          }
          if (gen === sessionGen && token.value) void enablePushForSession(stored.userRole);
          return;
        } catch (error) {
          const status = (error as { response?: { status?: number } })?.response?.status;
          if (status !== 401 || gen !== sessionGen || token.value !== stored.token) return;
        }
      }

      await logout();
    } finally {
      handling401 = false;
    }
  }

  async function login(phone: string): Promise<AuthResponseDto> {
    const { data } = await apiClient.authControllerLogin({
      phone,
    });

    if (data.status === "authenticated" && data.token && data.user) {
      await setSession(data.token, data.user);
    }

    return data;
  }

  async function completeProfile(phone: string, firstName: string, lastName: string): Promise<AuthResponseDto> {
    const { data } = await apiClient.authControllerCompleteProfile({
      phone,
      firstName,
      lastName,
    });

    if (data.status === "authenticated" && data.token && data.user) {
      await setSession(data.token, data.user);
    }

    return data;
  }

  async function fetchProfile() {
    const used = token.value;
    try {
      const { data } = await apiClient.authControllerGetProfile();
      if (used !== token.value) return;
      userInfo.value = data;
    } catch (error) {
      const status = (error as { response?: { status?: number }; config?: { headers?: unknown } })?.response?.status;
      if (status === 401) {
        await noteUnauthorized((error as { config?: { headers?: unknown } }).config?.headers);
        return;
      }
      console.error("Failed to fetch profile", error);
    }
  }

  async function updateProfile(dto: UpdateProfileDto) {
    await apiClient.authControllerUpdateProfile(dto);
    await fetchProfile();
  }

  async function fetchAddresses() {
    try {
      const { data } = await apiClient.authControllerGetAddresses();
      userAddresses.value = data;
    } catch (error) {
      console.error("Failed to fetch addresses", error);
    }
  }

  async function addAddress(dto: CreateAddressDto) {
    await apiClient.authControllerAddAddress(dto);
    await fetchAddresses();
  }

  async function updateAddress(id: string, dto: UpdateAddressDto) {
    await apiClient.authControllerUpdateAddress(id, dto);
    await fetchAddresses();
  }

  async function deleteAddress(id: string) {
    await apiClient.authControllerDeleteAddress(id);
    await fetchAddresses();
  }

  async function fetchWallet() {
    if (!userId.value) return;
    try {
      const { data } = await apiClient.walletControllerGetDetails(userId.value);
      walletDetails.value = data;
    } catch (error) {
      console.error("Failed to fetch wallet", error);
    }
  }

  async function requestPayout(amount: number) {
    if (!userId.value) return;
    await apiClient.walletControllerRequestPayout(userId.value, { amount });
    await fetchWallet();
  }

  async function setSession(newToken: string, user: User) {
    sessionGen++;
    const gen = sessionGen;
    // This login is the session. A restore that started earlier must not replace it.
    restoring = Promise.resolve();
    applySession({ token: newToken, userId: user.id, userRole: user.role });
    userInfo.value = user;

    await enqueue(async () => {
      if (gen !== sessionGen) return;
      await Preferences.set({ key: "token", value: newToken });
      await Preferences.set({ key: "userId", value: user.id });
      await Preferences.set({ key: "userRole", value: user.role });
    });

    if (gen !== sessionGen) return;
    await fetchProfile();
    if (gen !== sessionGen) return;
    await fetchAddresses();
    if (gen !== sessionGen) return;
    if (user.role === "tailor" || user.role === "courier") {
      await fetchWallet();
    }
    if (gen === sessionGen) void enablePushForSession(user.role);
  }

  async function deleteAccount() {
    await apiClient.authControllerDeleteAccount();
    await logout();
  }

  async function logout() {
    // Several requests can fail with 401 at once; sign out only once.
    if (isLoggingOut) return;
    isLoggingOut = true;
    sessionGen++;
    const gen = sessionGen;
    restoring = Promise.resolve();
    const revoked = token.value;
    // While the session token still authenticates the unregister call.
    await disablePushForSession();
    // Revoke on the server so a copied token stops working. Sign out locally
    // even if this fails (offline, or the token was already refused).
    if (revoked && token.value === revoked) {
      await apiClient.authControllerLogout().catch(() => undefined);
    }
    if (gen !== sessionGen) {
      isLoggingOut = false;
      return;
    }
    applySession({ token: "", userId: "", userRole: "" });
    userInfo.value = null;
    userAddresses.value = [];
    walletDetails.value = null;
    await enqueue(async () => {
      if (gen !== sessionGen) return;
      await Preferences.remove({ key: "token" });
      await Preferences.remove({ key: "userId" });
      await Preferences.remove({ key: "userRole" });
    });
    // Do not await this navigation. Logout can run while the router is waiting
    // for the saved session (the notification tap). Waiting here would deadlock
    // that navigation, and the user would stay on the login screen.
    isLoggingOut = false;
    if (gen !== sessionGen) return;
    void import("@/router").then(({ default: router }) => {
      if (gen !== sessionGen) return;
      void router.replace({ name: "login" });
    });
  }

  return { 
    userId, 
    userRole, 
    token, 
    userInfo, 
    userAddresses, 
    walletDetails,
    initAuth, 
    noteUnauthorized,
    login, 
    completeProfile, 
    fetchProfile, 
    updateProfile, 
    fetchAddresses, 
    addAddress,
    updateAddress,
    deleteAddress,
    fetchWallet,
    requestPayout,
    deleteAccount,
    logout 
  };
});
