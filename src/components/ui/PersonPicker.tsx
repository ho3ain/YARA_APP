import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { Sheet } from "@/src/components/ui/Sheet";

export type PersonOption = {
  id: string;
  name: string;
  subtitle?: string;
};

type PersonPickerProps = {
  visible: boolean;
  onClose: () => void;
  /** Selection callback; the picker closes itself is the caller's choice. */
  onSelect: (person: PersonOption) => void;
  selectedId?: string | null;

  /** Data is owned by the caller — the picker is presentation-only. */
  persons?: PersonOption[] | null;
  isLoading?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;

  title?: string;
  description?: string;
  loadingMessage?: string;
  emptyTitle?: string;
  emptyMessage?: string;

  /**
   * Optional per-row domain detail (e.g. permitted-tab pills) so features can
   * extend rows without forking the presentation.
   */
  renderItemDetail?: (person: PersonOption) => React.ReactNode;
  /** Optional avatar node; defaults to an initial circle. */
  renderAvatar?: (person: PersonOption) => React.ReactNode;
};

/**
 * PersonPicker — the canonical person-selection overlay (Phase 2).
 *
 * One presentation for every "who am I looking at?" decision (progress
 * dashboard, profile hub): a `Sheet` listing people with loading / error+
 * retry / empty states, a selected check and full row accessibility
 * (`accessibilityState.selected`). Data fetching stays with the caller —
 * pass `persons` plus `isLoading`/`errorMessage`/`onRetry` from whatever
 * query owns the list.
 */
export function PersonPicker({
  visible,
  onClose,
  onSelect,
  selectedId,
  persons,
  isLoading = false,
  errorMessage,
  onRetry,
  title = "انتخاب فرد",
  // FEAT-002 R-03: no subtitle under the recipient-sheet title by default;
  // a caller may still pass one explicitly when its flow needs it.
  description,
  loadingMessage = "در حال دریافت افراد…",
  emptyTitle = "فردی در دسترس نیست",
  emptyMessage = "حساب شما به پروندهٔ سلامت فعالی متصل نیست.",
  renderItemDetail,
  renderAvatar,
}: PersonPickerProps) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const list = persons ?? [];

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={title}
      description={description}
      titleAlign="center"
      showCloseButton={false}
    >
      <View style={styles.body}>
        {isLoading ? (
          <LoadingState message={loadingMessage} />
        ) : errorMessage ? (
          <ErrorState message={errorMessage} onRetry={onRetry} retryLabel="تلاش دوباره" />
        ) : list.length === 0 ? (
          <EmptyState title={emptyTitle} message={emptyMessage} icon="Users" />
        ) : (
          <FlatList
            data={list}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            style={styles.list}
            renderItem={({ item }) => {
              const selected = item.id === selectedId;
              return (
                <Pressable
                  onPress={() => onSelect(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`انتخاب ${item.name}`}
                  accessibilityState={{ selected }}
                  style={({ pressed }) => [
                    styles.row,
                    selected && styles.rowSelected,
                    pressed && styles.rowPressed,
                  ]}
                >
                  {renderAvatar ? (
                    renderAvatar(item)
                  ) : (
                    <View style={styles.avatar}>
                      <AppText variant="labelLg" color="primary">
                        {item.name.trim().charAt(0) || "؟"}
                      </AppText>
                    </View>
                  )}

                  <View style={styles.rowText}>
                    <AppText variant="bodyMd" align="right">
                      {item.name}
                    </AppText>
                    {item.subtitle ? (
                      <AppText variant="captionMd" color="tertiary" align="right">
                        {item.subtitle}
                      </AppText>
                    ) : null}
                    {renderItemDetail ? renderItemDetail(item) : null}
                  </View>

                  {selected ? (
                    <AppIcon
                      name="CircleCheck"
                      size={theme.icons.md}
                      color={theme.colors.action.primary}
                    />
                  ) : null}
                </Pressable>
              );
            }}
          />
        )}
      </View>
    </Sheet>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    body: {
      minHeight: 220,
      maxHeight: 420,
    },
    list: {
      marginTop: theme.spacing.md,
      flexGrow: 0,
    },
    row: {
      direction: "rtl",
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
      marginBottom: theme.spacing.sm,
      minHeight: 72,
    },
    rowSelected: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primarySoft,
    },
    rowPressed: { opacity: theme.motion.pressed.opacity },
    avatar: {
      width: 44,
      height: 44,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.background.secondary,
      alignItems: "center",
      justifyContent: "center",
    },
    rowText: { flex: 1, gap: theme.spacing.xxs, textAlign: "right" },
  });
