import { AppIcon } from "@/src/components/ui/AppIcon";
import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Spacer } from "@/src/components/ui/Spacer";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { TreatmentItem, TreatmentSectionViewModel } from "../types/treatment.types";

type Props = {
  section: TreatmentSectionViewModel;
  items: TreatmentItem[];
  /** Optional honest note under the empty state (e.g. list view coming later). */
  emptyNote?: string;
  isExpanded: boolean;
  onToggle: () => void;
  onPressAdd: () => void;
  onPressItem: (item: TreatmentItem) => void;
  /** Optional immediate entry action (manual Mood & Symptoms), distinct from reminder setup. */
  secondaryActionLabel?: string;
  onPressSecondary?: () => void;
};

export function TreatmentSectionCard({
  section,
  items,
  emptyNote,
  isExpanded,
  onToggle,
  onPressAdd,
  onPressItem,
  secondaryActionLabel,
  onPressSecondary,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  // انتخاب آیکون مناسب بر اساس نام بخش
  const sectionIcon = useMemo(() => {
    switch (section.id) {
      case "medication":
        return "Pill";
      case "measurement":
        return "BarChart3";
      case "activities":
        return "Dumbbell";
      case "mood":
        return "Heart";
      default:
        return "List";
    }
  }, [section.id]);

  return (
    <View
      style={[
        styles.cardContainer,
        {
          backgroundColor: theme.colors.background.secondary,
          borderColor: theme.colors.border.secondary,
        },
      ]}
    >
      {/* هدر بخش (قابل کلیک برای باز و بسته شدن) */}
      <Pressable
        onPress={onToggle}
        style={({ pressed }) => [
          styles.headerPressable,
          pressed && { opacity: theme.motion.pressed.opacity },
        ]}
      >
        <View style={styles.headerLeft}>
          <View
            style={[
              styles.iconWrapper,
              { backgroundColor: theme.colors.action.primaryFaint },
            ]}
          >
            <AppIcon
              name={sectionIcon}
              size={20}
              color={theme.colors.action.primary}
            />
          </View>
          <Spacer size={12} horizontal />
          <View>
            <AppText variant="bodyLg" weight="semibold" color="primary">
              {section.title}
            </AppText>
            {items.length > 0 && !isExpanded && (
              <AppText variant="bodySm" color="tertiary">
                {items.length} آیتم فعال
              </AppText>
            )}
          </View>
        </View>

        <AppIcon
          name={isExpanded ? "ChevronUp" : "ChevronDown"}
          size={20}
          color={theme.colors.text.tertiary}
        />
      </Pressable>

      {/* محتوای بازشونده (لیست آیتم‌ها و دکمه افزودن) */}
      {isExpanded && (
        <View style={styles.expandedContent}>
          <View
            style={[
              styles.divider,
              { backgroundColor: theme.colors.border.secondary },
            ]}
          />

          {items.length === 0 ? (
            // حالت خالی — صادقانه؛ از متن مصوب همان بخش استفاده می‌کنیم
            <View style={styles.emptyContainer}>
              <AppText variant="bodyMd" color="secondary" align="center">
                {section.emptyTitle}
              </AppText>
              <Spacer size={4} />
              <AppText variant="bodySm" color="tertiary" align="center">
                {section.emptyDescription}
              </AppText>
              {emptyNote ? (
                <>
                  <Spacer size={4} />
                  <AppText variant="captionSm" color="tertiary" align="center">
                    {emptyNote}
                  </AppText>
                </>
              ) : null}
            </View>
          ) : (
            // لیست آیتم‌های ثبت شده
            <View style={styles.itemsList}>
              {items.map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() => onPressItem(item)}
                  style={({ pressed }) => [
                    styles.itemRow,
                    {
                      borderColor: theme.colors.border.secondary,
                      opacity: pressed ? theme.motion.pressed.opacity : 1,
                    },
                  ]}
                >
                  <View style={styles.itemInfo}>
                    <AppText variant="bodyMd" weight="medium" color="primary">
                      {item.title}
                    </AppText>
                    {item.subtitle && (
                      <AppText variant="bodySm" color="secondary">
                        {item.subtitle}
                      </AppText>
                    )}
                  </View>
                  <AppIcon
                    name="ChevronLeft"
                    size={16}
                    color={theme.colors.text.tertiary}
                  />
                </Pressable>
              ))}
            </View>
          )}

          <Spacer size={16} />

          {secondaryActionLabel && onPressSecondary ? (
            <>
              <Pressable
                onPress={onPressSecondary}
                accessibilityRole="button"
                accessibilityLabel={secondaryActionLabel}
                style={({ pressed }) => [
                  styles.addButton,
                  {
                    borderColor: theme.colors.action.primary,
                    backgroundColor: theme.colors.action.primaryFaint,
                    opacity: pressed ? theme.motion.pressed.opacity : 1,
                  },
                ]}
              >
                <AppIcon name="ClipboardPen" size={20} color={theme.colors.action.primary} />
                <Spacer size={8} horizontal />
                <AppText variant="bodyMd" weight="medium" style={{ color: theme.colors.action.primary }}>
                  {secondaryActionLabel}
                </AppText>
              </Pressable>
              <Spacer size={12} />
            </>
          ) : null}

          {/* دکمه افزودن آیتم جدید */}
          <Pressable
            onPress={onPressAdd}
            accessibilityRole="button"
            accessibilityLabel={`افزودن جدید در بخش ${section.title}`}
            style={({ pressed }) => [
              styles.addButton,
              {
                borderColor: theme.colors.action.primary,
                opacity: pressed ? theme.motion.pressed.opacity : 1,
              },
            ]}
          >
            <AppIcon name="Plus" size={20} color={theme.colors.action.primary} />
            <Spacer size={8} horizontal />
            <AppText variant="bodyMd" weight="medium" style={{ color: theme.colors.action.primary }}>
              افزودن جدید
            </AppText>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    cardContainer: {
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      borderRadius: theme.radius.xl,
      ...theme.shadows.xs,
    },
    headerPressable: {
      flexDirection: "row-reverse", // جهت راست‌به‌چپ برای زبان فارسی
      alignItems: "center",
      justifyContent: "space-between",
      padding: theme.spacing.lg,
    },
    headerLeft: {
      flexDirection: "row-reverse",
      alignItems: "center",
    },
    iconWrapper: {
      width: 36,
      height: 36,
      borderRadius: theme.radius.sm,
      alignItems: "center",
      justifyContent: "center",
    },
    expandedContent: {
      paddingHorizontal: theme.spacing.lg,
      paddingBottom: theme.spacing.lg,
    },
    divider: {
      height: 1,
      width: "100%",
      marginBottom: theme.spacing.md,
    },
    emptyContainer: {
      paddingVertical: theme.spacing.xl,
      alignItems: "center",
    },
    itemsList: {
      gap: 10,
    },
    itemRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: theme.spacing.md,
      paddingHorizontal: theme.spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    itemInfo: {
      alignItems: "flex-end", // راست‌چین کردن متون
      gap: theme.spacing.xxs,
    },
    addButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: theme.spacing.md,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderStyle: "dashed",
    },
  });
