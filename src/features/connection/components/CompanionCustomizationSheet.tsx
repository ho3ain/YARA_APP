/**
 * CompanionCustomizationSheet — Bottom sheet for editing companion nickname (alias)
 * and theme appearance color, with text action buttons and clean RTL layout.
 */

import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, TextInput, View, useWindowDimensions } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Sheet } from "@/src/components/ui/Sheet";
import { Spacer } from "@/src/components/ui/Spacer";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import {
  MEDICATION_COLORS,
  medicationAppearanceColor,
  medicationAppearanceInk,
} from "@/src/features/treatment/utils/medicationAppearance";
import { useCompanionCustomizationStore } from "../state/useCompanionCustomizationStore";
import { useUpdateConnectionCustomization } from "../hooks/useConnections";

type Props = {
  visible: boolean;
  connectionId: string;
  originalName?: string;
  initialColorId?: string | null;
  initialAliasName?: string | null;
  onClose: () => void;
};

export function CompanionCustomizationSheet({
  visible,
  connectionId,
  originalName = "همراه",
  initialColorId,
  initialAliasName,
  onClose,
}: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const { width } = useWindowDimensions();

  const updateServerCustomization = useUpdateConnectionCustomization();
  const customization = useCompanionCustomizationStore(
    (s) => s.customizations[connectionId],
  );
  const setCustomization = useCompanionCustomizationStore(
    (s) => s.setCustomization,
  );

  const currentAlias = customization?.alias !== undefined
    ? customization.alias || ""
    : (initialAliasName && initialAliasName !== originalName ? initialAliasName : "");

  const currentColor = customization?.colorId !== undefined
    ? customization.colorId
    : (initialColorId ?? "teal");

  const [alias, setAlias] = useState(currentAlias);
  const [isEditingAlias, setIsEditingAlias] = useState(false);
  const [selectedColor, setSelectedColor] = useState<string | null>(currentColor);

  // Sync state whenever the bottom sheet opens or connection changes
  useEffect(() => {
    if (visible) {
      setAlias(currentAlias);
      setIsEditingAlias(false);
      setSelectedColor(currentColor);
    }
  }, [visible, connectionId, currentAlias, currentColor]);

  const nameParts = originalName.split(/\s+/).filter(Boolean);
  const initials =
    nameParts.length > 1
      ? `${nameParts[0].slice(0, 1)}${nameParts[nameParts.length - 1].slice(0, 1)}`
      : (nameParts[0]?.slice(0, 1) ?? "");

  const usableWidth =
    Math.min(width, theme.layout.sheetMaxWidth) - theme.spacing.lg * 2;
  const touchTarget = Math.max(44, theme.accessibility.touchTarget);
  const columns = Math.max(1, Math.min(6, Math.floor(usableWidth / touchTarget)));
  const cellWidth = `${100 / columns}%` as const;

  const handleSave = () => {
    const customAlias = alias.trim() ? alias.trim() : null;
    setCustomization(connectionId, {
      alias: customAlias,
      colorId: selectedColor,
    });

    // Async server sync
    void updateServerCustomization
      .mutateAsync({
        id: connectionId,
        payload: { custom_alias: customAlias, theme_color: selectedColor },
      })
      .catch(() => undefined);

    onClose();
  };

  const previewBg = selectedColor
    ? medicationAppearanceColor(theme, selectedColor)
    : theme.colors.action.primarySoft;
  const previewTextColor = selectedColor
    ? medicationAppearanceInk(theme, selectedColor)
    : theme.colors.action.primaryDark;

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      showGrabber
      maxHeight="expanded"
      scrollable
      style={styles.sheet}
    >
      <View style={styles.content}>
        {/* Top Sheet Header */}
        <AppText variant="headingSm" weight="bold" align="center" style={styles.sheetTitle}>
          شخصی‌سازی همراه
        </AppText>

        <Spacer size={8} />

        {/* Header Preview: Shows original real name under avatar, no borders */}
        <View style={styles.previewContainer}>
          <View style={[styles.avatarPreview, { backgroundColor: previewBg }]}>
            <AppText variant="headingLg" weight="bold" style={{ color: previewTextColor }}>
              {initials || "هم"}
            </AppText>
          </View>
          <Spacer size={8} />
          <AppText variant="bodyMd" weight="bold" align="center">
            {originalName}
          </AppText>
        </View>

        <Spacer size={16} />

        {/* Alias Section: Tap to edit with "تعیین نشده" fallback & Borderless Input with Exit Button */}
        {!isEditingAlias ? (
          <Pressable
            onPress={() => setIsEditingAlias(true)}
            accessibilityRole="button"
            accessibilityLabel="ویرایش نام مستعار"
            style={({ pressed }) => [
              styles.aliasDisplayRow,
              pressed && { opacity: 0.75 },
            ]}
          >
            <AppText variant="bodySm" weight="medium" color="primary">
              نام مستعار
            </AppText>
            <View style={styles.aliasValueSide}>
              {alias.trim() ? (
                <AppText variant="bodySm" weight="bold" color="primary">
                  {alias.trim()}
                </AppText>
              ) : (
                <AppText variant="bodySm" color="tertiary">
                  تعیین نشده
                </AppText>
              )}
              <AppIcon name="Edit3" size={16} color={theme.colors.action.primary} />
            </View>
          </Pressable>
        ) : (
          <View style={styles.aliasEditContainer}>
            <AppText variant="bodySm" weight="medium" color="primary" align="right">
              نام مستعار
            </AppText>
            <Spacer size={6} />
            <TextInput
              value={alias}
              onChangeText={setAlias}
              placeholder="مثال: مادر، همسر، پرستار شیفت"
              placeholderTextColor={theme.colors.text.tertiary}
              autoFocus
              textAlign="right"
              style={[
                styles.borderlessTextInput,
                {
                  color: theme.colors.text.primary,
                  fontFamily: theme.typography.fontFamily.persian,
                },
              ]}
            />
            <Spacer size={8} />
            {/* Button to exit editing mode */}
            <Pressable
              onPress={() => setIsEditingAlias(false)}
              accessibilityRole="button"
              accessibilityLabel="بستن ویرایش نام مستعار"
              style={({ pressed }) => [
                styles.exitAliasEditButton,
                pressed && { opacity: 0.7 },
              ]}
            >
              <AppIcon name="Check" size={14} color={theme.colors.action.primaryDark} />
              <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.action.primaryDark }}>
                تأیید ویرایش نام
              </AppText>
            </Pressable>
          </View>
        )}

        <Spacer size={20} />

        {/* Color Palette Header */}
        <View style={styles.colorHeader}>
          <AppText variant="labelLg" weight="bold" align="right">
            رنگ تم
          </AppText>
        </View>

        <Spacer size={12} />

        {/* Color Grid */}
        <View style={styles.colorGrid}>
          {MEDICATION_COLORS.filter((c) => c.id !== "no_color").map((item) => {
            const isSelected = selectedColor === item.id;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="radio"
                accessibilityLabel={`رنگ ${item.label}`}
                accessibilityState={{ checked: isSelected, selected: isSelected }}
                onPress={() => setSelectedColor(item.id)}
                style={[styles.colorCell, { width: cellWidth, minHeight: touchTarget }]}
              >
                <View
                  style={[
                    styles.colorRing,
                    isSelected && {
                      borderColor: theme.colors.action.primary,
                      borderWidth: 2.5,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.colorDot,
                      {
                        backgroundColor: item.hex ?? "#5087DA",
                        borderColor: theme.colors.border.secondary,
                        borderWidth: item.id === "white" ? 1 : 0,
                      },
                    ]}
                  />
                </View>
              </Pressable>
            );
          })}
        </View>

        <Spacer size={16} />

        {/* Action Buttons: Raised higher up, Cancel in Red */}
        <View style={styles.textActionsRow}>
          <Pressable
            onPress={handleSave}
            accessibilityRole="button"
            accessibilityLabel="ذخیره"
            style={({ pressed }) => [
              styles.dialogTextButton,
              pressed && { opacity: 0.7 },
            ]}
          >
            <AppText
              variant="labelLg"
              weight="bold"
              style={{ color: theme.colors.action.primaryDark }}
            >
              ذخیره
            </AppText>
          </Pressable>
          <Spacer size={16} horizontal />
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="انصراف"
            style={({ pressed }) => [
              styles.dialogTextButton,
              pressed && { opacity: 0.7 },
            ]}
          >
            <AppText
              variant="labelLg"
              weight="bold"
              color="error"
            >
              انصراف
            </AppText>
          </Pressable>
        </View>
      </View>
    </Sheet>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    sheet: {
      paddingBottom: theme.spacing[16],
    },
    content: {
      paddingHorizontal: theme.spacing[16],
      paddingTop: theme.spacing[4],
      paddingBottom: theme.spacing[8],
    },
    sheetTitle: {
      paddingVertical: theme.spacing.xs,
    },
    previewContainer: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: theme.spacing[8],
    },
    avatarPreview: {
      width: 68,
      height: 68,
      borderRadius: theme.radius.full,
      alignItems: "center",
      justifyContent: "center",
      ...theme.shadows.sm,
    },
    aliasDisplayRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: theme.spacing[10],
      paddingHorizontal: theme.spacing[4],
      minHeight: 44,
    },
    aliasValueSide: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    aliasEditContainer: {
      width: "100%",
      paddingVertical: theme.spacing[4],
    },
    borderlessTextInput: {
      borderWidth: 0,
      backgroundColor: "transparent",
      paddingVertical: theme.spacing[8],
      paddingHorizontal: 0,
      fontSize: 15,
      minHeight: 40,
    },
    exitAliasEditButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      alignSelf: "flex-end",
      gap: theme.spacing.xs,
      paddingVertical: theme.spacing.xs,
      paddingHorizontal: theme.spacing.sm,
      backgroundColor: theme.colors.action.primarySoft,
      borderRadius: theme.radius.full,
    },
    colorHeader: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-start",
    },
    colorGrid: {
      direction: "ltr",
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      alignItems: "center",
      justifyContent: "flex-start",
    },
    colorCell: {
      alignItems: "center",
      justifyContent: "center",
    },
    colorRing: {
      width: 36,
      height: 36,
      borderRadius: theme.radius.full,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 0,
    },
    colorDot: {
      width: 26,
      height: 26,
      borderRadius: theme.radius.full,
    },
    textActionsRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-start",
      paddingTop: 0,
      marginTop: theme.spacing[8],
    },
    dialogTextButton: {
      paddingVertical: theme.spacing.xs,
      paddingHorizontal: theme.spacing.xs,
      minHeight: 32,
      justifyContent: "center",
      alignItems: "center",
    },
  });
}
