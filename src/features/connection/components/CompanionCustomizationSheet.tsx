/**
 * CompanionCustomizationSheet — Bottom sheet for editing companion nickname (alias)
 * and theme appearance color, styled identically to the medication appearance sheet.
 */

import React, { useState } from "react";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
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
import { medicationAppearanceSurface } from "@/src/constants/medicationAppearanceColors";
import { useCompanionCustomizationStore } from "../state/useCompanionCustomizationStore";
import { useUpdateConnectionCustomization } from "../hooks/useConnections";

type Props = {
  visible: boolean;
  connectionId: string;
  originalName?: string;
  onClose: () => void;
};

export function CompanionCustomizationSheet({
  visible,
  connectionId,
  originalName = "همراه",
  onClose,
}: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const { width } = useWindowDimensions();

  const updateServerCustomization = useUpdateConnectionCustomization();
  const getAlias = useCompanionCustomizationStore((s) => s.getAlias);
  const getColorId = useCompanionCustomizationStore((s) => s.getColorId);
  const setCustomization = useCompanionCustomizationStore(
    (s) => s.setCustomization,
  );

  const initialAlias = getAlias(connectionId, "");
  const initialColor = getColorId(connectionId, "teal");

  const [alias, setAlias] = useState(initialAlias === originalName ? "" : initialAlias);
  const [selectedColor, setSelectedColor] = useState<string | null>(initialColor);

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

  const handleSave = async () => {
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
        {/* Header Preview */}
        <View style={styles.previewContainer}>
          <View style={[styles.avatarPreview, { backgroundColor: previewBg }]}>
            <AppText variant="headingLg" weight="bold" style={{ color: previewTextColor }}>
              {initials || "هم"}
            </AppText>
          </View>
          <Spacer size={12} />
          <AppText variant="headingSm" weight="bold" align="center">
            {displayName}
          </AppText>
          <AppText variant="captionSm" color="secondary" align="center">
            {originalName !== displayName ? `نام اصلی حساب: ${originalName}` : "شخصی‌سازی نام و رنگ تم همراه"}
          </AppText>
        </View>

        <Spacer size={16} />

        {/* Alias Input */}
        <Input
          label="نام مستعار همراه (اختیاری)"
          placeholder="مثال: مادر، همسر، پرستار شیفت"
          value={alias}
          onChangeText={setAlias}
          leftIcon="UserCheck"
          helperText="این نام فقط در گوشی شما نمایش داده می‌شود و برای شناخت آسان‌تر است."
        />

        <Spacer size={20} />

        {/* Color Palette Header */}
        <View style={styles.colorHeader}>
          <AppText variant="labelLg" weight="bold">
            رنگ تم همراه
          </AppText>
          {selectedColor ? (
            <Pressable
              onPress={() => setSelectedColor(null)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="بازگشت به رنگ پیش‌فرض"
            >
              <AppText variant="captionMd" style={{ color: theme.colors.action.primaryDark }}>
                پیش‌فرض
              </AppText>
            </Pressable>
          ) : null}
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

        <Spacer size={28} />

        {/* Action Buttons */}
        <View style={styles.actions}>
          <Button
            title="ذخیره تغییرات"
            variant="primary"
            fullWidth
            onPress={handleSave}
          />
          <Spacer size={10} />
          <Button
            title="انصراف"
            variant="outline"
            fullWidth
            onPress={onClose}
          />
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
      paddingTop: theme.spacing[8],
      paddingBottom: theme.spacing[16],
    },
    previewContainer: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: theme.spacing[12],
    },
    avatarPreview: {
      width: 72,
      height: 72,
      borderRadius: theme.radius.full,
      alignItems: "center",
      justifyContent: "center",
      ...theme.shadows.sm,
    },
    colorHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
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
    actions: {
      marginTop: theme.spacing[8],
    },
  });
}
