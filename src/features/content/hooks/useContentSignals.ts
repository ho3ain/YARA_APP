import { useMutation } from "@tanstack/react-query";
import { useCallback, useRef } from "react";
import { v4 as uuidv4 } from "uuid";
import { todayKeyInZone } from "@/src/shared/calendar/localDate";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useAuthStore } from "@/src/app/state/authStore";
import { contentApi } from "@/src/lib/api/endpoints/content";
import type { ContentInteractionKind } from "@/src/lib/api/endpoints/content";

/**
 * Signals about reading: that a card was seen, that an article was opened, that it was
 * read, that a call to action was used.
 *
 * Two rules shape this file.
 *
 * **An impression is recorded once per article per reader per day, at the moment a card
 * is genuinely visible — never once per render.** A feed re-renders whenever a mutation
 * lands, whenever the app returns to the foreground, whenever the orientation changes.
 * If every render POSTed, the backend's seen-cooldown and per-article daily cap would be
 * measuring the view tree instead of the reader, and the quality of tomorrow's feed
 * would quietly degrade. So the key is `user:article:day` and it lives in a ref.
 *
 * **These are signals, not state.** Nothing here writes to a cache or changes what is on
 * screen; an impression changes what tomorrow's feed looks like. A lost signal is not
 * retried (the reader may have moved on) and never replayed twice.
 *
 * `OPEN` and `READ` stay separate because the backend counts them separately: a tap is
 * not a read. `markRead` fires only after the article has really been visible for some
 * seconds and the reader has really moved through part of it, and the seconds it reports
 * are the seconds measured, not a gesture rounded up.
 */

export const CONTENT_READ_MIN_VISIBLE_MS = 5000;
export const CONTENT_READ_MIN_SCROLL_PROGRESS = 0.35;

function signalKey(userId: string, id: string, timeZone?: string): string {
  // Subject-local calendar day, matching Today's day bucketing instead of a
  // UTC date that flips the dedupe key in the middle of the patient's day.
  const day = todayKeyInZone(timeZone);
  return `${userId}:${id}:${day}`;
}

/** `POST /content/articles/:id/impression` — "this card was actually seen". */
export function useContentImpressions() {
  const userId = useAuthStore((state) => state.user?.user_id ?? null);
  const subjectTimezone = useAccountStore((state) => state.selfPatient?.timezone);
  const sent = useRef<Set<string>>(new Set());

  const mutation = useMutation({
    mutationFn: (articleId: string) => contentApi.recordImpression(articleId, uuidv4()),
  });

  /** Driven by a viewability callback, so it is called on every scroll frame. */
  const record = useCallback(
    (articleId: string | null | undefined) => {
      if (!userId || !articleId) return;
      const key = signalKey(userId, articleId, subjectTimezone);
      if (sent.current.has(key)) return;
      sent.current.add(key);
      mutation.mutate(articleId);
    },
    // `mutation.mutate` is stable across renders in v5; the identity that matters is
    // whose cache this is recording for.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [userId, subjectTimezone],
  );

  /** Test seam, and the right thing to do when a flow is left mid-scroll. */
  const reset = useCallback(() => sent.current.clear(), []);

  return { record, reset };
}

export interface ContentInteractionPayload {
  kind: ContentInteractionKind;
  read_seconds?: string;
  slot_id?: string;
  target_id?: string;
  reason?: string;
}

/**
 * Interaction recorder for one article.
 *
 * `surface` is passed through to the backend, which counts per surface; the app never
 * rewrites a kind into another kind to make a screen "work".
 */
export function useContentInteraction(
  articleId: string | null,
  surface: "FEED" | "DETAIL" | "SEARCH" | "PREVIEW" = "DETAIL",
) {
  const openSentFor = useRef<string | null>(null);
  const readSentFor = useRef<string | null>(null);
  const visibleSince = useRef<number | null>(null);
  const furthestProgress = useRef(0);

  const mutation = useMutation({
    mutationFn: (payload: ContentInteractionPayload) =>
      contentApi.recordInteraction(articleId as string, { ...payload, surface }, uuidv4()),
  });

  const send = useCallback(
    (payload: ContentInteractionPayload) => {
      if (!articleId) return;
      mutation.mutate(payload);
    },
    [articleId, mutation],
  );

  const markOpen = useCallback(() => {
    if (!articleId || openSentFor.current === articleId) return;
    openSentFor.current = articleId;
    visibleSince.current = Date.now();
    send({ kind: "OPEN" });
  }, [articleId, send]);

  /** Call on scroll, with 0..1 of the article's height passed. */
  const noteProgress = useCallback((progress: number) => {
    if (!Number.isFinite(progress)) return;
    if (progress > furthestProgress.current) furthestProgress.current = progress;
  }, []);

  /** Call when the article leaves the screen or unmounts, after real reading. */
  const markRead = useCallback(() => {
    if (!articleId || readSentFor.current === articleId) return;
    const started = visibleSince.current;
    if (started == null) return;
    const visibleMs = Date.now() - started;
    if (visibleMs < CONTENT_READ_MIN_VISIBLE_MS) return;
    if (furthestProgress.current < CONTENT_READ_MIN_SCROLL_PROGRESS) return;
    readSentFor.current = articleId;
    send({ kind: "READ", read_seconds: String(Math.round(visibleMs / 1000)) });
  }, [articleId, send]);

  return {
    markOpen,
    markRead,
    noteProgress,
    send,
    /** True while the last signal is in flight — no spinner depends on it. */
    isPending: mutation.isPending,
    error: mutation.error,
  };
}

/**
 * Campaign telemetry: shown, clicked, dismissed.
 *
 * Dismissal is a *state* on the backend (a reader who dismissed once is not asked
 * again), so it is safe to send once per session; impressions follow the same daily
 * dedupe as content cards. There is no "sent"/"delivered" event anywhere, because
 * nothing sends — these three are the only facts the backend can honestly observe.
 */
export function useCampaignSignals() {
  const userId = useAuthStore((state) => state.user?.user_id ?? null);
  const shown = useRef<Set<string>>(new Set());

  const impression = useMutation({
    mutationFn: (campaignId: string) => contentApi.recordCampaignImpression(campaignId, uuidv4()),
  });
  const interaction = useMutation({
    mutationFn: (params: { campaignId: string; kind: "CAMPAIGN_CLICK" | "CAMPAIGN_DISMISS" }) =>
      contentApi.campaignInteraction(params.campaignId, params.kind, "FEED", uuidv4()),
  });

  const recordShownOnce = useCallback(
    (campaignId: string | null | undefined) => {
      if (!userId || !campaignId) return;
      const key = signalKey(userId, `campaign:${campaignId}`);
      if (shown.current.has(key)) return;
      shown.current.add(key);
      impression.mutate(campaignId);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [userId],
  );

  const recordClick = useCallback(
    (campaignId: string) => interaction.mutate({ campaignId, kind: "CAMPAIGN_CLICK" }),
    [interaction],
  );

  const recordDismiss = useCallback(
    (campaignId: string) => interaction.mutate({ campaignId, kind: "CAMPAIGN_DISMISS" }),
    [interaction],
  );

  return { recordShownOnce, recordClick, recordDismiss };
}
