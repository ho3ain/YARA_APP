import { useCallback, useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Toast from "react-native-toast-message";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { contentUserMessage } from "@/src/lib/api/endpoints/content";
import { useToggleSaveContent } from "../hooks/useContentMutations";

/**
 * The save control — a real mutation with a real failure.
 *
 * Three things are non-negotiable here, and they are the difference between a bookmark
 * and a decoration:
 *
 *  1. It is only enabled when the backend's `allowed_interactions` says `SAVE` or
 *     `UNSAVE` is available right now. An article the reader already saved does not offer
 *     a second save; the server's `reader_state.saved` decides, not local memory.
 *  2. The label and icon follow the server's state, updated optimistically and **rolled
 *     back** if the request fails — the reader sees the bookmark move back, together with
 *     a toast quoting the real error.
 *  3. Success is not announced as anything more than what happened. Saving stores the
 *     article in this reader's own list; it does not download it for offline reading, and
 *     no copy here may imply that it did.
 */
export type ContentSaveButtonProps = {
  articleId: string | null;
  saved: boolean;
  /** `allowed_interactions` for this article, already resolved by the caller. */
  canSave: boolean;
  canUnsave: boolean;
  size?: "inline" | "header";
};

export function ContentSaveButton({ articleId, saved, canSave, canUnsave, size = "header" }: ContentSaveButtonProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const toggle = useToggleSaveContent(articleId, saved);

  const enabled = Boolean(articleId) && (saved ? canUnsave : canSave);
  const label = saved ? "ذخیره شده" : "ذخیرهٔ مقاله";

  const onPress = useCallback(() => {
    if (!enabled) return;
    toggle.mutate(undefined, {
      onError: (error) => {
        Toast.show({ type: "error", text1: contentUserMessage(error, "ذخیرهٔ این مقاله انجام نشد.") });
      },
    });
  }, [enabled, toggle]);

  return (
    <Pressable
      onPress={onPress}
      disabled={!enabled || toggle.isPending}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: saved, disabled: !enabled }}
      style={({ pressed }) => [
        styles.base,
        size === "header" ? styles.header : styles.inline,
        pressed ? { opacity: theme.motion.pressed.opacity } : null,
        !enabled ? { opacity: 0.5 } : null,
      ]}
    >
      <AppIcon
        name={saved ? "BookmarkCheck" : "Bookmark"}
        size={20}
        color={enabled ? theme.colors.action.primary : theme.colors.text.disabled}
      />
      {size === "inline" ? (
        <AppText variant="labelMd" color={enabled ? "primary" : "disabled"}>
          {label}
        </AppText>
      ) : null}
      {toggle.isPending ? <View style={styles.busy} /> : null}
    </Pressable>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    base: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing[8],
      minHeight: 44,
      minWidth: 44,
      paddingHorizontal: theme.spacing[12],
      borderRadius: theme.radius.md,
    },
    header: {
      paddingHorizontal: theme.spacing[8],
    },
    inline: {
      alignSelf: "flex-start",
    },
    busy: {
      width: 8,
      height: 8,
      borderRadius: theme.radius.xs,
      backgroundColor: theme.colors.action.primarySoft,
    },
  });
