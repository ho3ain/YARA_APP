/**
 * CompanionCustomizationSheet — Bottom sheet for editing companion nickname (alias)
 * and theme appearance color, with text action buttons and clean RTL layout.
 */

import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { Input } from "@/src/components/ui/Input";
import { Sheet } from "@/src/components/ui/Sheet";
import { Spacer } from "@/src/components/ui/Spacer";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import {
  MEDICATION_COLORS,
  medicationAppearanceColor,
  medicationAppearanceFill,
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
  const [selectedColor, setSelectedColor] = useState<string | null>(currentColor);

  // Sync state whenever the bottom sheet opens or connection changes
  useEffect(() => {
    if (visible) {
      setAlias(currentAlias);
      setSelectedColor(currentColor);
    }
  }, [visible, connectionId, currentAlias, currentColor]);

  const displayName = alias.trim() || originalName;
  const safeName = displayName || "همراه";
  const nameParts = safeName.split(/\s+/).filter(Boolean);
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
    ? medicationAppearanceFill(theme, selectedColor)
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

        {/* Header Preview */}
        <View style={styles.previewContainer}>
          <View style={[styles.avatarPreview, { backgroundColor: previewBg }]}>
            <AppText variant="headingLg" weight="bold" style={{ color: previewTextColor }}>
              {initials || "هم"}
            </AppText>
          </View>
          <Spacer size={10} />
          <AppText variant="bodyMd" weight="bold" align="center">
            {displayName}
          </AppText>
          {originalName !== displayName ? (
            <AppText variant="captionSm" color="secondary" align="center">
              نام حساب: {originalName}
            </AppText>
          ) : null}
        </View>

        <Spacer size={16} />

        {/* Alias Input */}
        <Input
          label="نام مستعار"
          placeholder="مثال: مادر، همسر، پرستار شیفت"
          value={alias}
          onChangeText={setAlias}
          labelStyle={styles.rightLabel}
          helperText="این نام فقط در گوشی شما نمایش داده می‌شود و برای شناخت آسان‌تر است."
        />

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

        <Spacer size={24} />

        {/* Action Buttons: Text buttons located at bottom right */}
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
              weight="medium"
              style={{ color: theme.colors.text.secondary }}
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
      paddingBottom: theme.spacing[24],
    },
    content: {
      paddingHorizontal: theme.spacing[16],
      paddingTop: theme.spacing[4],
      paddingBottom: theme.spacing[16],
    },
    sheetTitle: {
      paddingVertical: theme.spacing.xs,
    },
    rightLabel: {
      textAlign: "right",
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
      paddingTop: theme.spacing.xs,
    },
    dialogTextButton: {
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.xs,
      minHeight: 36,
      justifyContent: "center",
      alignItems: "center",
    },
  });
}
