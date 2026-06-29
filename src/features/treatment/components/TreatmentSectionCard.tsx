import { Ionicons } from "@expo/vector-icons";
import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Spacer } from "@/src/components/ui/Spacer";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { TreatmentItem, TreatmentSection } from "../types/treatment.types";

type Props = {
  section: TreatmentSection;
  items: TreatmentItem[];
  isExpanded: boolean;
  onToggle: () => void;
  onPressStart: () => void;
  onPressAdd: () => void;
  onPressItem: (item: TreatmentItem) => void;
};

export function TreatmentSectionCard({
  section,
  items,
  isExpanded,
  onToggle,
  onPressStart,
  onPressAdd,
  onPressItem,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  // انتخاب آیکون مناسب بر اساس نام بخش
  const sectionIcon = useMemo(() => {
    switch (section.id) {
      case "medication":
        return "medkit-outline";
      case "measurement":
        return "analytics-outline";
      case "activities":
        return "fitness-outline";
      case "mood":
        return "heart-outline";
      default:
        return "list-outline";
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
      <Pressable onPress={onToggle} style={styles.headerPressable}>
        <View style={styles.headerLeft}>
          <View
            style={[
              styles.iconWrapper,
              { backgroundColor: theme.colors.primary + "10" },
            ]}
          >
            <Ionicons
              name={sectionIcon}
              size={20}
              color={theme.colors.primary}
            />
          </View>
          <Spacer size={10} horizontal />
          <View>
            <AppText variant="bodyLg" weight="semiBold" color="primary">
              {section.title}
            </AppText>
            {items.length > 0 && !isExpanded && (
              <AppText variant="bodySm" color="tertiary">
                {items.length} آیتم فعال
              </AppText>
            )}
          </View>
        </View>

        <Ionicons
          name={isExpanded ? "chevron-up" : "chevron-down"}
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
            // حالت خالی
            <View style={styles.emptyContainer}>
              <AppText variant="bodyMd" color="tertiary" align="center">
                هنوز هیچ موردی در این بخش ثبت نشده است.
              </AppText>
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
                      opacity: pressed ? 0.7 : 1,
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
                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={theme.colors.text.tertiary}
                  />
                </Pressable>
              ))}
            </View>
          )}

          <Spacer size={16} />

          {/* دکمه افزودن آیتم جدید */}
          <Pressable
            onPress={onPressAdd}
            style={({ pressed }) => [
              styles.addButton,
              {
                borderColor: theme.colors.primary,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Ionicons name="add" size={20} color={theme.colors.primary} />
            <Spacer size={6} horizontal />
            <AppText variant="bodyMd" weight="medium" color="brand">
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
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      marginBottom: 16,
      overflow: "hidden",
    },
    headerPressable: {
      flexDirection: "row-reverse", // جهت راست‌به‌چپ برای زبان فارسی
      alignItems: "center",
      justifyContent: "space-between",
      padding: 16,
    },
    headerLeft: {
      flexDirection: "row-reverse",
      alignItems: "center",
    },
    iconWrapper: {
      width: 36,
      height: 36,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
    },
    expandedContent: {
      paddingHorizontal: 16,
      paddingBottom: 16,
    },
    divider: {
      height: 1,
      width: "100%",
      marginBottom: 12,
    },
    emptyContainer: {
      paddingVertical: 20,
      alignItems: "center",
    },
    itemsList: {
      gap: 10,
    },
    itemRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 12,
      paddingHorizontal: 8,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    itemInfo: {
      alignItems: "flex-end", // راست‌چین کردن متون
      gap: 2,
    },
    addButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 12,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderStyle: "dashed",
    },
  });
