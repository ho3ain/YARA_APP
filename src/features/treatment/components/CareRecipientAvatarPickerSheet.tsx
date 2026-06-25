import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useRef } from "react";
import { Animated, Modal, Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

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
  const translateY = useRef(new Animated.Value(360)).current;

  useEffect(() => {
    Animated.timing(translateY, {
      toValue: visible ? 0 : 360,
      duration: theme.motion.duration.normal,
      useNativeDriver: true,
    }).start();
  }, [theme.motion.duration.normal, translateY, visible]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.modalRoot}>
        <Pressable style={styles.backdrop} onPress={onClose} />

        <Animated.View
          style={[
            styles.sheet,
            {
              transform: [{ translateY }],
              backgroundColor: theme.colors.background.primary,
              borderTopLeftRadius: theme.radius.xl,
              borderTopRightRadius: theme.radius.xl,
            },
          ]}
        >
          <SafeAreaView edges={["bottom"]}>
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
                      <Ionicons
                        name={iconName}
                        size={theme.icons.lg}
                        color={
                          isSelected ? "#FFFFFF" : theme.colors.text.secondary
                        }
                      />
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </SafeAreaView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.28)",
  },
  sheet: {
    overflow: "hidden",
  },
  content: {
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 16,
  },
  description: {
    maxWidth: 280,
    lineHeight: 20,
  },
  colorRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  colorOptionOuter: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  colorOptionInner: {
    width: 28,
    height: 28,
    borderRadius: 14,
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
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
});
