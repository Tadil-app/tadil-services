import { Preferences } from "@capacitor/preferences";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readTtlCache, withTtlCache, writeTtlCache } from "./ttlCache.util";

vi.mock("@capacitor/preferences", () => ({
  Preferences: {
    get: vi.fn(),
    set: vi.fn(),
    remove: vi.fn(),
  },
}));

describe("ttlCache", () => {
  beforeEach(() => {
    vi.mocked(Preferences.get).mockResolvedValue({ value: null });
    vi.mocked(Preferences.set).mockResolvedValue();
    vi.mocked(Preferences.remove).mockResolvedValue();
  });

  it("returns a fresh value from the loader and stores it", async () => {
    const loader = vi.fn().mockResolvedValue([{ id: "1" }]);
    await expect(withTtlCache("catalog.models.all", 60_000, loader)).resolves.toEqual([
      { id: "1" },
    ]);
    expect(loader).toHaveBeenCalledTimes(1);
    expect(Preferences.set).toHaveBeenCalled();
  });

  it("reuses a persisted entry that has not expired", async () => {
    await writeTtlCache("catalog.models.all", [{ id: "cached" }], 60_000);
    vi.mocked(Preferences.get).mockResolvedValue({
      value: JSON.stringify({
        expiresAt: Date.now() + 60_000,
        value: [{ id: "cached" }],
      }),
    });
    await expect(readTtlCache("catalog.models.all")).resolves.toEqual([
      { id: "cached" },
    ]);
  });

  it("does not call the loader again while the entry is fresh", async () => {
    const loader = vi.fn().mockResolvedValue([{ id: "fresh" }]);
    await withTtlCache("catalog.models.men", 60_000, loader);
    await expect(withTtlCache("catalog.models.men", 60_000, loader)).resolves.toEqual([
      { id: "fresh" },
    ]);
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it("reloads after the persisted entry expires", async () => {
    vi.mocked(Preferences.get).mockResolvedValue({
      value: JSON.stringify({
        expiresAt: Date.now() - 1,
        value: [{ id: "stale" }],
      }),
    });
    await expect(readTtlCache("catalog.models.expired")).resolves.toBeUndefined();
    expect(Preferences.remove).toHaveBeenCalledWith({ key: "catalog.models.expired" });
  });
});
