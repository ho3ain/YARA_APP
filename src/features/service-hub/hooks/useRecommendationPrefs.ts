/**
 * Dismiss / postpone for the Recommendations section.
 *
 * The recommendation ENGINE is not implemented, so the section is an honest
 * placeholder. These two controls are REAL UI actions (they persist on the
 * device) and therefore are not dead buttons: dismissing stops the placeholder
 * from nagging, postponing hides it for one day.
 *
 * `visible` is state (not a render-time `Date.now()`), so the component stays
 * pure and the react-hooks purity/set-state-in-effect rules are satisfied.
 */
import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "yara.service_hub.recommendations.v1";
const POSTPONE_MS = 24 * 60 * 60 * 1000;

type Prefs = { dismissed: boolean; postponedUntil: number | null };

const DEFAULT: Prefs = { dismissed: false, postponedUntil: null };

function parse(raw: string | null): Prefs {
  if (!raw) return DEFAULT;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return DEFAULT;
    const record = value as Record<string, unknown>;
    return {
      dismissed: record.dismissed === true,
      postponedUntil:
        typeof record.postponedUntil === "number" &&
        Number.isFinite(record.postponedUntil)
          ? record.postponedUntil
          : null,
    };
  } catch {
    return DEFAULT;
  }
}

function isVisible(prefs: Prefs, at: number): boolean {
  return !prefs.dismissed && (prefs.postponedUntil ?? 0) <= at;
}

export function useRecommendationPrefs() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    let alive = true;
    void AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!alive) return;
        const loaded = parse(raw);
        setVisible(isVisible(loaded, Date.now()));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const persist = useCallback((next: Prefs) => {
    setVisible(isVisible(next, Date.now()));
    void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(
      () => undefined,
    );
  }, []);

  const dismiss = useCallback(() => {
    persist({ dismissed: true, postponedUntil: null });
  }, [persist]);

  const postpone = useCallback(() => {
    persist({ dismissed: false, postponedUntil: Date.now() + POSTPONE_MS });
  }, [persist]);

  return { visible, dismiss, postpone };
}
