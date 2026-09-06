import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { contentDebugMessage, contentUserMessage, isContentOfflineError } from "@/src/lib/api/endpoints/content";

/**
 * The four states every content surface must distinguish — and the exact copy.
 *
 * These are not interchangeable, and collapsing them is the single easiest way to make a
 * health app feel dishonest: "nothing to show" (the backend answered, and there is nothing
 * for you today) is a different fact from "we could not ask" (offline, or a failure), and
 * both differ from "still waiting". Every screen below routes through this one component so
 * a reader never sees a spinner pretending to be an empty state, and an empty state never
 * hides a network failure.
 *
 * The wording is the product's: the feed empty line is «فعلاً محتوای پیشنهادی برای شما
 * آماده نیست.» and a failed request is «دریافت محتوای پیشنهادی با مشکل مواجه شد.» with
 * «تلاش دوباره». No error code, no URL, no token ever reaches the text — codes and
 * `contentDebugMessage` go to the console only.
 */
export const CONTENT_EMPTY_MESSAGE = "فعلاً محتوای پیشنهادی برای شما آماده نیست.";
export const CONTENT_ERROR_MESSAGE = "دریافت محتوای پیشنهادی با مشکل مواجه شد.";
export const CONTENT_RETRY_LABEL = "تلاش دوباره";

export const CONTENT_UNAVAILABLE_MESSAGE = "این محتوا دیگر در دسترس نیست.";

type ViewKind = "loading" | "empty" | "error";

export function contentStateFor(params: {
  isPending: boolean;
  isError: boolean;
  isEmpty: boolean;
}): { kind: ViewKind; offline: boolean } {
  if (params.isPending) return { kind: "loading", offline: false };
  if (params.isError) {
    return { kind: "error", offline: false };
  }
  if (params.isEmpty) return { kind: "empty", offline: false };
  return { kind: "loading", offline: false };
}

type Props = {
  state: "loading" | "empty" | "error";
  error?: unknown;
  onRetry?: () => void;
  /** Empty-state title, so a saved list can say «کتابچهٔ شما» and not «محتو». */
  emptyTitle?: string;
  emptyMessage?: string;
  /** When true the failure is a connectivity problem, so the copy and CTA change. */
  offline?: boolean;
};

export function ContentStateView({
  state,
  error,
  onRetry,
  emptyTitle = "محتوای پیشنهادی",
  emptyMessage = CONTENT_EMPTY_MESSAGE,
  offline = false,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  if (state === "loading") {
    return (
      <View style={styles.box}>
        <LoadingState message="در حال دریافت محتوا…" size="small" />
      </View>
    );
  }

  if (state === "empty") {
    return (
      <View style={styles.box}>
        <EmptyState title={emptyTitle} message={emptyMessage} icon="Inbox" />
      </View>
    );
  }

  // One sentence per failure, and all of them come from the API layer's mapper: the
  // transport already distinguishes offline / 401-403 / 404 / 429 in Persian, and a screen
  // that re-worded some of those would end up with two copies of the same truth.
  const isOffline = offline || isContentOfflineError(error);
  const detail = error ? contentDebugMessage(error) : undefined;
  if (process.env.NODE_ENV !== "production" && detail) {
    // Debug-only trace; the reader sees none of it (§ never surface codes).
    console.warn(`[content] ${detail}`);
  }

  return (
    <View style={styles.box}>
      <ErrorState
        message={contentUserMessage(error, CONTENT_ERROR_MESSAGE)}
        onRetry={onRetry}
        retryLabel={CONTENT_RETRY_LABEL}
      />
      {isOffline ? (
        <AppText variant="captionSm" color="tertiary" align="right" style={styles.footnote}>
          بدون اینترنت، محتوای ذخیره‌شدهٔ شما در دسترس می‌ماند.
        </AppText>
      ) : null}
    </View>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    box: {
      paddingVertical: theme.spacing[24],
    },
    footnote: {
      textAlign: "center",
      marginTop: theme.spacing[8],
    },
  });
