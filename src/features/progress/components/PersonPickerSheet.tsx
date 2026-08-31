import { BottomSheetBackdrop, BottomSheetModal, BottomSheetView } from "@gorhom/bottom-sheet";
import type { BottomSheetBackdropProps } from "@gorhom/bottom-sheet";
import React, { useCallback, useEffect, useMemo, useRef } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import type { ProgressPerson } from "@/src/lib/api/endpoints/progress";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { PROGRESS_TAB_LABELS_FA } from "./progressTabLabels";
import { ProgressAvatar } from "./ProgressAvatar";

type Props = {
  visible: boolean;
  persons: ProgressPerson[] | undefined;
  selectedPatientId: string | null;
  isLoading: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
  onClose: () => void;
  onSelect: (person: ProgressPerson) => void;
};

/**
 * Floating person selector.
 *
 * The list is `GET /progress/persons` — the server decides which subjects this
 * account may open and which tabs of theirs, so a caregiver never sees a person
 * (or a tab) their link does not cover. The chosen person drives every query on
 * the dashboard.
 */
export function PersonPickerSheet({
  visible,
  persons,
  selectedPatientId,
  isLoading,
  errorMessage,
  onRetry,
  onClose,
  onSelect,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const sheetRef = useRef<BottomSheetModal>(null);

  const snapPoints = useMemo(() => ["55%", "80%"], []);

  useEffect(() => {
    if (visible) sheetRef.current?.present();
    else sheetRef.current?.dismiss();
  }, [visible]);

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} />
    ),
    [],
  );

  const list = persons ?? [];

  return (
    <BottomSheetModal
      ref={sheetRef}
      index={0}
      snapPoints={snapPoints}
      enableDismissOnClose
      onDismiss={onClose}
      backdropComponent={renderBackdrop}
      backgroundStyle={{ backgroundColor: theme.colors.background.surface }}
      handleIndicatorStyle={{ backgroundColor: theme.colors.border.primary }}
    >
      <BottomSheetView style={styles.content}>
        <View style={styles.header}>
          <AppText variant="headingMd">انتخاب فرد</AppText>
          <AppText variant="captionMd" color="secondary">
            داده‌های سلامت همین فرد در همهٔ تب‌ها نمایش داده می‌شود.
          </AppText>
        </View>

        {isLoading ? (
          <LoadingState message="در حال دریافت افراد…" />
        ) : errorMessage ? (
          <ErrorState message={errorMessage} onRetry={onRetry} retryLabel="تلاش دوباره" />
        ) : list.length === 0 ? (
          <EmptyState
            title="فردی در دسترس نیست"
            message="حساب شما به پروندهٔ سلامت فعالی متصل نیست."
            icon="Users"
          />
        ) : (
          <FlatList
            data={list}
            keyExtractor={(item) => item.patient_id}
            showsVerticalScrollIndicator={false}
            style={styles.list}
            renderItem={({ item }) => {
              const selected = item.patient_id === selectedPatientId;
              return (
                <Pressable
                  onPress={() => onSelect(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`نمایش پیشرفت ${item.display_name}`}
                  accessibilityState={{ selected }}
                  style={({ pressed }) => [
                    styles.row,
                    selected && styles.rowSelected,
                    pressed && styles.rowPressed,
                  ]}
                >
                  <ProgressAvatar person={item} size={44} />

                  <View style={styles.rowText}>
                    <AppText variant="bodyMd">{item.display_name}</AppText>
                    <AppText variant="captionMd" color="tertiary">
                      {item.is_self ? "خودم" : "زیرپوشش"}
                      {` · ${item.timezone}`}
                    </AppText>
                    <View style={styles.tabsRow}>
                      {item.permitted_tabs.length ? (
                        item.permitted_tabs.map((tab) => (
                          <View key={tab} style={styles.tabPill}>
                            <AppText variant="captionSm">{PROGRESS_TAB_LABELS_FA[tab]}</AppText>
                          </View>
                        ))
                      ) : (
                        <AppText variant="captionSm" color="warning">
                          بدون دسترسی خواندن
                        </AppText>
                      )}
                    </View>
                  </View>

                  {selected ? (
                    <AppIcon name="CircleCheck" size={theme.icons.md} color={theme.colors.action.primary} />
                  ) : null}
                </Pressable>
              );
            }}
          />
        )}
      </BottomSheetView>
    </BottomSheetModal>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    content: {
      flex: 1,
      paddingHorizontal: theme.spacing.lg,
      gap: theme.spacing.xs,
    },
    header: { gap: 2, paddingTop: theme.spacing.xs },
    list: { marginTop: theme.spacing.md, flex: 1 },
    row: {
      flexDirection: "row",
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
    rowText: { flex: 1, gap: 2 },
    tabsRow: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.xs, marginTop: 2 },
    tabPill: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 1,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.background.secondary,
    },
  });
