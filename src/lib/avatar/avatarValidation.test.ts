/** P6 — avatar validation/normalization: client-side honesty + safe fallback. */
import { AVATAR_ICON_NAMES } from "./avatar.types";
import { isAvatarColor, isAvatarIconName, normalizeAvatarValue } from "./avatarValidation";

describe("avatar icon allowlist", () => {
  it("accepts exactly the curated set", () => {
    for (const icon of AVATAR_ICON_NAMES) {
      expect(isAvatarIconName(icon)).toBe(true);
    }
    expect(isAvatarIconName("Bomb")).toBe(false);
    expect(isAvatarIconName("<script>")).toBe(false);
    expect(isAvatarIconName(42)).toBe(false);
    expect(isAvatarIconName(undefined)).toBe(false);
  });
});

describe("avatar color format", () => {
  it("accepts only #RRGGBB", () => {
    expect(isAvatarColor("#7358E8")).toBe(true);
    expect(isAvatarColor("#ffffff")).toBe(true);
    expect(isAvatarColor("7358E8")).toBe(false);
    expect(isAvatarColor("#7358E")).toBe(false);
    expect(isAvatarColor("#7358E88")).toBe(false);
    expect(isAvatarColor("url(https://evil)")).toBe(false);
    expect(isAvatarColor("")).toBe(false);
  });
});

describe("normalizeAvatarValue — the safe fallback contract (§38)", () => {
  it("passes null/undefined through (no avatar is a real state)", () => {
    expect(normalizeAvatarValue(null)).toBeNull();
    expect(normalizeAvatarValue(undefined)).toBeNull();
  });

  it("keeps valid values untouched", () => {
    expect(normalizeAvatarValue({ color: "#7358E8", icon: "Heart" })).toEqual({
      color: "#7358E8",
      icon: "Heart",
    });
  });

  it("degrades unknown parts to null instead of crashing", () => {
    expect(normalizeAvatarValue({ color: "javascript:alert(1)", icon: "Bomb" })).toEqual({
      color: null,
      icon: null,
    });
    expect(normalizeAvatarValue({ color: null, icon: 7 })).toEqual({ color: null, icon: null });
  });
});
