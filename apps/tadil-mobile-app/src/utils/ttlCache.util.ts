import { Preferences } from "@capacitor/preferences";

interface CacheEntry<T> {
  expiresAt: number;
  value: T;
}

const memory = new Map<string, CacheEntry<unknown>>();

export async function readTtlCache<T>(key: string): Promise<T | undefined> {
  const now = Date.now();
  const fromMemory = memory.get(key) as CacheEntry<T> | undefined;
  if (fromMemory && fromMemory.expiresAt > now) return fromMemory.value;

  try {
    const { value } = await Preferences.get({ key });
    if (!value) return undefined;
    const parsed = JSON.parse(value) as CacheEntry<T>;
    if (!parsed || parsed.expiresAt <= now) {
      memory.delete(key);
      await Preferences.remove({ key });
      return undefined;
    }
    memory.set(key, parsed);
    return parsed.value;
  } catch {
    return undefined;
  }
}

export async function writeTtlCache<T>(
  key: string,
  value: T,
  ttlMs: number
): Promise<void> {
  const entry: CacheEntry<T> = { expiresAt: Date.now() + ttlMs, value };
  memory.set(key, entry);
  try {
    await Preferences.set({ key, value: JSON.stringify(entry) });
  } catch {
    // Memory cache still helps for the current session.
  }
}

export async function withTtlCache<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>
): Promise<T> {
  const cached = await readTtlCache<T>(key);
  if (cached !== undefined) return cached;
  const value = await loader();
  await writeTtlCache(key, value, ttlMs);
  return value;
}
