import type { AppTheme } from "@/src/theme/types";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import {
    useNavigation,
    useRoute,
    type RouteProp,
} from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useMemo, useState } from "react";
import {
    Pressable,
    StyleSheet,
    TextInput,
    View,
} from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Spacer } from "@/src/components/ui/Spacer";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

import {
    CareRecipientAvatar,
    type CareRecipientAvatarIconName,
} from "../components/CareRecipientAvatar";
import { AvatarPickerSheet } from "@/src/components/avatar/AvatarPickerSheet";
import { avatarColorOptions } from "@/src/lib/avatar/avatar.constants";
import { normalizeAvatarValue } from "@/src/lib/avatar/avatarValidation";
import type { AvatarValue } from "@/src/lib/avatar/avatar.types";

type AddCareRecipientNavigationProp =
  NativeStackNavigationProp<TreatmentStackParamList>;

type AddCareRecipientRouteProp = RouteProp<
  TreatmentStackParamList,
  typeof Routes.Treatment.AddCareRecipient
>;

function getInitials(name: string) {
  const trimmed = name.trim();
  if (!trimmed) return "";

  const parts = trimmed.split(" ").filter(Boolean);

  if (parts.length === 1) {
    return parts[0].slice(0, 1);
  }

  return `${parts[0].slice(0, 1)}${parts[1].slice(0, 1)}`;
}

export function AddCareRecipientScreen() {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const navigation = useNavigation<AddCareRecipientNavigationProp>();
  const route = useRoute<AddCareRecipientRouteProp>();

  // P6 — one curated set for every avatar surface (hub, picker, treatment):
  // resolved from the token system, never re-listed per screen.
  const avatarBackgroundColors = useMemo(
    () => Object.values(avatarColorOptions(theme)),
    [theme],
  );

  const [nickname, setNickname] = useState("");
  const [selectedIconName, setSelectedIconName] =
    useState<CareRecipientAvatarIconName>("User");
  const [selectedBackgroundColor, setSelectedBackgroundColor] = useState(
    avatarBackgroundColors[0],
  );
  const [isAvatarPickerVisible, setIsAvatarPickerVisible] = useState(true);

  const handleSaveProfile = () => {
    const trimmedNickname = nickname.trim();
    if (!trimmedNickname) {
      return;
    }

    const newRecipient = {
      id: `care-recipient-${Date.now()}`,
      name: trimmedNickname,
      subtitle: "فرد تحت مراقبت",
      initials: getInitials(trimmedNickname),
      avatarColor: selectedBackgroundColor,
      avatarIconName: selectedIconName,
      isMe: false,
    };

    navigation.navigate(Routes.Treatment.MedicationRecipient, {
      medicationId: route.params?.medicationId,
      medicationName: route.params?.medicationName ?? "",
      medicationType: route.params?.medicationType,
      isCustom: route.params?.isCustom ?? false,
      newRecipient,
    });
  };

  return (
    <Screen contentPadding={0} edges={["top", "bottom"]}>
        <View
          style={[
            styles.header,
            {
              borderBottomColor: theme.colors.border.secondary,
            },
          ]}
        >
          <Pressable
            onPress={() => navigation.goBack()}
            style={styles.headerIconButton}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="بستن"
          >
            <AppIcon
              name="X"
              size={theme.icons.xl}
              color={theme.colors.text.primary}
            />
          </Pressable>

          <AppText variant="headingMd" color="primary" style={styles.title}>
            افزودن فرد تحت مراقبت
          </AppText>

          <View style={styles.headerPlaceholder} />
        </View>

        <View style={styles.body}>
          <CareRecipientAvatar
            iconName={selectedIconName}
            backgroundColor={selectedBackgroundColor}
            editable
            onEditPress={() => setIsAvatarPickerVisible(true)}
          />

          <Spacer size={24} />

          <AppText
            variant="bodyMd"
            color="secondary"
            align="center"
            style={styles.description}
          >
            برای فردی که از او مراقبت می‌کنید یک پروفایل بسازید تا درمان‌هایش را
            مدیریت کنید و مطمئن شوید همه چیز در مسیر درست پیگیری می‌شود
          </AppText>

          <Spacer size={32} />

          <View
            style={[
              styles.inputContainer,
              {
                backgroundColor: theme.colors.background.secondary,
                borderColor: theme.colors.border.secondary,
                borderRadius: theme.radius.md,
              },
            ]}
          >
            <TextInput
              value={nickname}
              onChangeText={setNickname}
              placeholder="نام مستعار"
              placeholderTextColor={theme.colors.text.tertiary}
              autoCorrect={false}
              returnKeyType="done"
              style={[
                styles.input,
                {
                  color: theme.colors.text.primary,
                  fontFamily: theme.typography.fontFamily.persian,
                },
              ]}
            />
          </View>
        </View>

        <View style={styles.footer}>
          <Pressable
            onPress={handleSaveProfile}
            disabled={!nickname.trim()}
            style={({ pressed }) => [
              styles.saveButton,
              {
                backgroundColor: nickname.trim()
                  ? theme.colors.action.primary
                  : theme.colors.action.disabled,
              },
              pressed && nickname.trim() && styles.saveButtonPressed,
            ]}
          >
            <AppText
              variant="bodyMd"
              weight="bold"
              style={styles.saveButtonText}
            >
              ذخیره پروفایل
            </AppText>
          </Pressable>
        </View>

      <AvatarPickerSheet
        visible={isAvatarPickerVisible}
        value={normalizeAvatarValue({
          color: selectedBackgroundColor,
          icon: selectedIconName,
        })}
        onConfirm={(next: AvatarValue) => {
          // The whole screen IS the draft (creation flow): a confirmed pick
          // becomes the form state and the sheet closes. Nothing is persisted
          // until «ذخیره پروفایل» (P6 §20 — preview locally, persist on commit).
          if (next.color) setSelectedBackgroundColor(next.color);
          if (next.icon) setSelectedIconName(next.icon);
          setIsAvatarPickerVisible(false);
        }}
        onClose={() => setIsAvatarPickerVisible(false)}
      />
    </Screen>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    header: {
      height: 56,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    headerIconButton: {
      width: 44,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    title: {
      flex: 1,
      textAlign: "center",
    },
    headerPlaceholder: {
      width: 44,
      height: 44,
    },
    body: {
      flex: 1,
      alignItems: "center",
      paddingHorizontal: theme.spacing.xxl,
      paddingTop: theme.spacing["4xl"],
    },
    description: {
      maxWidth: 320,
      lineHeight: 24,
    },
    inputContainer: {
      width: "100%",
      height: 52,
      borderWidth: StyleSheet.hairlineWidth,
      justifyContent: "center",
      paddingHorizontal: theme.spacing.lg,
    },
    input: {
      flex: 1,
      padding: 0,
      fontSize: theme.typography.body.md.fontSize,
      textAlign: "right",
    },
    footer: {
      paddingHorizontal: theme.spacing.xxl,
      paddingBottom: theme.spacing.xl,
      paddingTop: theme.spacing.md,
    },
    saveButton: {
      minHeight: 52,
      borderRadius: theme.radius.lg,
      alignItems: "center",
      justifyContent: "center",
    },
    saveButtonPressed: {
      opacity: 0.88,
    },
    saveButtonText: {
      color: theme.colors.text.inverse,
      textAlign: "center",
    },
  });
