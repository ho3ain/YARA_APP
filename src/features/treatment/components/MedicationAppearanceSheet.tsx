import React, { useState } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import Svg, { Line } from "react-native-svg";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Sheet } from "@/src/components/ui/Sheet";
import {
  medicationAppearancePalette,
  medicationAppearanceSurface,
} from "@/src/constants/medicationAppearanceColors";
import { useAppTheme } from "@/src/theme/useAppTheme";
import {
  isLegacyMedicationColor,
  MEDICATION_COLORS,
  MEDICATION_SHAPE_GROUPS,
  MEDICATION_SHAPES,
  medicationAppearanceColor,
  medicationAppearanceFallbackInk,
  medicationAppearanceFill,
  medicationAppearanceInk,
  medicationAppearanceShape,
} from "../utils/medicationAppearance";
import { MedicationAppearanceGlyph } from "./MedicationAppearanceGlyph";

/** Reference-inspired full-height sheet with a pinned live preview. */
export function MedicationAppearanceSheet({
  visible,
  icon,
  color,
  dosageForm,
  onSelectIcon,
  onSelectColor,
  onClose,
}: {
  visible: boolean;
  icon: string | null;
  color: string | null;
  dosageForm?: string | null;
  onSelectIcon: (id: string | null) => void;
  onSelectColor: (id: string | null) => void;
  onClose: () => void;
}) {
  const theme = useAppTheme();
  const { width } = useWindowDimensions();
  const [colorsOpen, setColorsOpen] = useState(true);
  const usableWidth =
    Math.min(width, theme.layout.sheetMaxWidth) - theme.spacing.lg * 2;
  const touchTarget = Math.max(44, theme.accessibility.touchTarget);
  const columns = Math.max(
    1,
    Math.min(6, Math.floor(usableWidth / touchTarget)),
  );
  const cellWidth = `${100 / columns}%` as const;
  const selectedShape = medicationAppearanceShape(icon, dosageForm);
  const selectedShapeLabel =
    MEDICATION_SHAPES.find((item) => item.id === selectedShape)?.label ??
    "پیش‌فرض";
  const selectedColorLabel =
    MEDICATION_COLORS.find((item) => item.id === color)?.label ??
    (color ? "رنگ قبلی" : "پیش‌فرض");
  const border = theme.isDark
    ? medicationAppearanceSurface.dark.border
    : theme.colors.border.secondary;
  const text = theme.isDark
    ? medicationAppearanceSurface.dark.text
    : theme.colors.text.primary;
  const well = theme.isDark
    ? medicationAppearanceSurface.dark.well
    : theme.colors.background.secondary;
  const selection = theme.isDark
    ? medicationAppearanceSurface.dark.selection
    : theme.colors.action.primary;

  const header = (
    <View
      testID="appearance-pinned-header"
      style={{
        alignItems: "center",
        position: "relative",
        borderBottomWidth: 1,
        borderBottomColor: border,
        paddingBottom: theme.spacing.md,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="بستن انتخاب ظاهر دارو"
        onPress={onClose}
        hitSlop={8}
        style={{
          position: "absolute",
          left: 0,
          top: -theme.spacing.md,
          minWidth: 44,
          minHeight: 44,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <AppIcon name="X" size={theme.icons.md} color={text} />
      </Pressable>
      <View
        accessible
        accessibilityLabel={`پیش‌نمایش دارو، ${selectedShapeLabel}، ${selectedColorLabel}`}
        testID="appearance-preview"
        style={{
          width: 68,
          height: 68,
          borderRadius: theme.radius.pill,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: medicationAppearanceColor(theme, color),
        }}
      >
        <MedicationAppearanceGlyph
          icon={icon}
          dosageForm={dosageForm}
          size={48}
          color={medicationAppearanceInk(theme, color)}
          fill={medicationAppearanceFill(theme, color)}
          fallbackColor={medicationAppearanceFallbackInk(theme, color)}
        />
      </View>
      <AppText
        variant="labelMd"
        weight="regular"
        align="center"
        style={{ color: text, marginTop: theme.spacing.xl, maxWidth: 400 }}
      >
        شکل و رنگ دارو را انتخاب کنید تا با یک نگاه آن را بشناسید.
      </AppText>
    </View>
  );

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      showGrabber
      maxHeight="full"
      scrollable
      header={header}
      style={{
        paddingBottom: 0,
        backgroundColor: theme.isDark
          ? medicationAppearanceSurface.dark.background
          : theme.colors.background.elevated,
      }}
    >
      <View
        style={{
          paddingTop: theme.spacing.xs,
          paddingBottom: theme.spacing.xxxl,
        }}
      >
        <View style={{ position: "relative" }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="انتخاب رنگ"
            accessibilityState={{ expanded: colorsOpen }}
            aria-expanded={colorsOpen}
            onPress={() => setColorsOpen((current) => !current)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              minHeight: 44,
            }}
          >
            <AppIcon
              name={colorsOpen ? "ChevronUp" : "ChevronDown"}
              size={theme.icons.sm}
              color={text}
            />
            <AppText variant="labelLg" style={{ color: text }}>
              انتخاب رنگ
            </AppText>
          </Pressable>
          {colorsOpen ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="بازگشت به رنگ پیش‌فرض"
              onPress={() => onSelectColor(null)}
              style={{
                position: "absolute",
                left: 28,
                top: 0,
                minHeight: 44,
                paddingHorizontal: theme.spacing.xs,
                justifyContent: "center",
              }}
            >
              <AppText
                variant="captionMd"
                style={{
                  color: theme.isDark
                    ? medicationAppearanceSurface.dark.secondaryText
                    : theme.colors.action.primary,
                }}
              >
                پیش‌فرض
              </AppText>
            </Pressable>
          ) : null}
        </View>
        {colorsOpen ? (
          <>
            <View
              testID="appearance-color-grid"
              accessible={false}
              accessibilityRole="radiogroup"
              accessibilityLabel="رنگ دارو"
              style={{
                direction: "ltr",
                flexDirection: "row-reverse",
                flexWrap: "wrap",
                marginTop: 0,
              }}
            >
              {MEDICATION_COLORS.map((item) => {
                const selected = color === item.id;
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="radio"
                    accessibilityLabel={`رنگ ${item.label}`}
                    accessibilityState={{ checked: selected, selected }}
                    aria-checked={selected}
                    onPress={() => onSelectColor(item.id)}
                    style={{
                      width: cellWidth,
                      minHeight: touchTarget,
                      alignItems: "flex-end",
                      justifyContent: "center",
                    }}
                  >
                    <View
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: theme.radius.pill,
                        borderWidth: selected ? 2 : 0,
                        borderColor: selection,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <View
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: theme.radius.pill,
                          backgroundColor:
                            item.hex ?? medicationAppearancePalette.white,
                          borderWidth:
                            item.hex === null || item.id === "white" ? 1 : 0,
                          borderColor: theme.colors.border.strong,
                          overflow: "hidden",
                        }}
                      >
                        {item.hex === null ? (
                          <Svg width="100%" height="100%" viewBox="0 0 32 32">
                            <Line
                              x1="3"
                              y1="29"
                              x2="29"
                              y2="3"
                              stroke={medicationAppearanceSurface.noColorSlash}
                              strokeWidth="1.5"
                            />
                          </Svg>
                        ) : null}
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
            {isLegacyMedicationColor(color) ? (
              <View
                style={{
                  flexDirection: "row-reverse",
                  alignItems: "center",
                  gap: theme.spacing.sm,
                  marginTop: theme.spacing.xs,
                }}
              >
                <View
                  style={{
                    width: 20,
                    height: 20,
                    borderRadius: theme.radius.pill,
                    backgroundColor: medicationAppearanceFill(theme, color),
                    borderWidth: 1,
                    borderColor: border,
                  }}
                />
                <AppText variant="captionMd" style={{ color: text }}>
                  رنگ قبلی شما حفظ شده است.
                </AppText>
              </View>
            ) : null}
          </>
        ) : null}
        <View
          style={{
            borderTopWidth: 1,
            borderTopColor: border,
            marginTop: theme.spacing.sm,
            paddingTop: theme.spacing.xl,
          }}
        >
          <AppText
            variant="labelLg"
            align="right"
            style={{ color: text, marginBottom: theme.spacing.xs }}
          >
            انتخاب شکل
          </AppText>
          <View
            accessible={false}
            accessibilityRole="radiogroup"
            accessibilityLabel="شکل دارو"
          >
            {MEDICATION_SHAPE_GROUPS.map((group, groupIndex) => (
              <View
                key={group.id}
                testID={`appearance-group-${group.id}`}
                accessibilityLabel={group.label}
                style={{
                  borderTopWidth: groupIndex === 0 ? 0 : 1,
                  borderTopColor: border,
                  paddingTop: groupIndex === 0 ? 0 : theme.spacing.lg,
                  paddingBottom: theme.spacing.lg,
                }}
              >
                <View
                  style={{
                    direction: "ltr",
                    flexDirection: "row-reverse",
                    flexWrap: "wrap",
                  }}
                >
                  {group.shapes.map((item) => {
                    const selected = selectedShape === item.id;
                    return (
                      <Pressable
                        key={item.id}
                        accessibilityRole="radio"
                        accessibilityLabel={`شکل ${item.label}`}
                        accessibilityState={{ checked: selected, selected }}
                        aria-checked={selected}
                        onPress={() => onSelectIcon(item.id)}
                        style={{
                          width: cellWidth,
                          minHeight: Math.max(54, touchTarget),
                          alignItems: "flex-end",
                          justifyContent: "center",
                        }}
                      >
                        <View
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: theme.radius.pill,
                            borderWidth: selected ? 2 : 0,
                            borderColor: selection,
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <View
                            style={{
                              width: 40,
                              height: 40,
                              borderRadius: theme.radius.pill,
                              backgroundColor: well,
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <MedicationAppearanceGlyph
                              icon={item.id}
                              size={28}
                              color={text}
                            />
                          </View>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="بازگشت به شکل پیش‌فرض"
            onPress={() => onSelectIcon(null)}
            style={{
              alignSelf: "flex-end",
              minHeight: 44,
              justifyContent: "center",
            }}
          >
            <AppText
              variant="captionMd"
              style={{
                color: theme.isDark
                  ? medicationAppearanceSurface.dark.secondaryText
                  : theme.colors.action.primary,
              }}
            >
              شکل پیش‌فرض دارو
            </AppText>
          </Pressable>
        </View>
      </View>
    </Sheet>
  );
}
