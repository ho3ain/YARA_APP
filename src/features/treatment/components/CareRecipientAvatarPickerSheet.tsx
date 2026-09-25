import type { AppTheme } from "@/src/theme/types";
import { AppIcon } from "@/src/components/ui/AppIcon";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Sheet } from "@/src/components/ui/Sheet";
import { AppText } from "@/src/components/ui/AppText";
import { Spacer } from "@/src/components/ui/Spacer";
import { useAppTheme } from "@/src/theme/useAppTheme";

import {
    CareRecipientAvatar,
    type CareRecipientAvatarIconName,
} from "./CareRecipientAvatar";

type CareRecipientAvatarPickerSheetProps = {
  visible: boolean;
  selectedIconName: CareRecipientAvatarIconName;
  selectedBackgroundColor: string;
  backgroundColors: string[];
  avatarIcons: CareRecipientAvatarIconName[];
  onSelectIconName: (iconName: CareRecipientAvatarIconName) => void;
  onSelectBackgroundColor: (backgroundColor: string) => void;
  onClose: () => void;
};

export function CareRecipientAvatarPickerSheet({
  visible,
  selectedIconName,
  selectedBackgroundColor,
  backgroundColors,
  avatarIcons,
  onSelectIconName,
  onSelectBackgroundColor,
  onClose,
}: CareRecipientAvatarPickerSheetProps) {
  const theme = useAppTheme();
  const styles = createStyles(theme);

  return (
    <Sheet visible={visible} onClose={onClose}>
      <View style={styles.content}>
              <CareRecipientAvatar
                iconName={selectedIconName}
                backgroundColor={selectedBackgroundColor}
                size={96}
              />

              <Spacer size={12} />

              <AppText
                variant="captionMd"
                color="tertiary"
                align="center"
                style={styles.description}
              >
                یک آواتار منحصربه‌فرد بسازید تا هر پروفایل متمایز باشد
              </AppText>

              <Spacer size={20} />

              <View style={styles.colorRow}>
                {backgroundColors.map((backgroundColor) => {
                  const isSelected =
                    backgroundColor === selectedBackgroundColor;

                  return (
                    <Pressable
                      key={backgroundColor}
                      onPress={() => onSelectBackgroundColor(backgroundColor)}
                      hitSlop={8}
                      style={[
                        styles.colorOptionOuter,
                        {
                          borderColor: isSelected
                            ? theme.colors.action.primary
                            : "transparent",
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.colorOptionInner,
                          {
                            backgroundColor,
                          },
                        ]}
                      />
                    </Pressable>
                  );
                })}
              </View>

              <Spacer size={20} />

              <View
                style={[
                  styles.divider,
                  {
                    backgroundColor: theme.colors.border.secondary,
                  },
                ]}
              />

              <Spacer size={20} />

              <View style={styles.iconGrid}>
                {avatarIcons.map((iconName) => {
                  const isSelected = iconName === selectedIconName;

                  return (
                    <Pressable
                      key={iconName}
                      onPress={() => onSelectIconName(iconName)}
                      accessibilityRole="button"
                      accessibilityLabel={`آیکون ${iconName}`}
                      accessibilityState={{ selected: isSelected }}
                      style={[
                        styles.iconOption,
                        {
                          backgroundColor: isSelected
                            ? selectedBackgroundColor
                            : theme.colors.background.secondary,
                          borderColor: isSelected
                            ? selectedBackgroundColor
                            : theme.colors.border.secondary,
                        },
                      ]}
                    >
                      <AppIcon
                        name={iconName}
                        size={theme.icons.lg}
                        color={
                          isSelected ? theme.colors.raw.white : theme.colors.text.secondary
                        }
                      />
                    </Pressable>
                  );
                })}
              </View>
    </View>
    </Sheet>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({

    content: {
      alignItems: "center",
      paddingHorizontal: theme.spacing.xxl,
      paddingTop: theme.spacing.xxl,
      paddingBottom: theme.spacing.lg,
    },
    description: {
      maxWidth: 280,
      lineHeight: 20,
    },
    colorRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.md,
    },
    colorOptionOuter: {
      width: 38,
      height: 38,
      borderRadius: theme.radius.pill, // perfect circle (was raw 19)
      borderWidth: 2,
      alignItems: "center",
      justifyContent: "center",
    },
    colorOptionInner: {
      width: 28,
      height: 28,
      borderRadius: theme.radius.pill, // perfect circle (was raw 14)
    },
    divider: {
      width: "100%",
      height: StyleSheet.hairlineWidth,
    },
    iconGrid: {
      width: "100%",
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "center",
      gap: 14,
    },
    iconOption: {
      width: 56,
      height: 56,
      borderRadius: theme.radius.pill, // perfect circle (was raw 28 = width/2)
      borderWidth: StyleSheet.hairlineWidth,
      alignItems: "center",
      justifyContent: "center",
    },
  });
