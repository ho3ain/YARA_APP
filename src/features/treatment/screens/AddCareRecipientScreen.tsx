import { Ionicons } from "@expo/vector-icons";
import {
    useNavigation,
    useRoute,
    type RouteProp,
} from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useMemo, useState } from "react";
import {
    KeyboardAvoidingView,
    Platform,
    Pressable,
    StyleSheet,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppText } from "@/src/components/ui/AppText";
import { Spacer } from "@/src/components/ui/Spacer";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

import {
    CareRecipientAvatar,
    type CareRecipientAvatarIconName,
} from "../components/CareRecipientAvatar";
import { CareRecipientAvatarPickerSheet } from "../components/CareRecipientAvatarPickerSheet";

type AddCareRecipientNavigationProp =
  NativeStackNavigationProp<TreatmentStackParamList>;

type AddCareRecipientRouteProp = RouteProp<
  TreatmentStackParamList,
  typeof Routes.Treatment.AddCareRecipient
>;

const avatarIcons: CareRecipientAvatarIconName[] = [
  "person",
  "woman",
  "man",
  "happy",
  "heart",
  "star",
  "flower",
  "leaf",
  "paw",
  "home",
  "medkit",
  "accessibility",
];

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
  const navigation = useNavigation<AddCareRecipientNavigationProp>();
  const route = useRoute<AddCareRecipientRouteProp>();

  const avatarBackgroundColors = useMemo(
    () => [
      theme.colors.action.primary,
      "#22C55E",
      "#F97316",
      "#8B5CF6",
      "#EC4899",
    ],
    [theme.colors.action.primary],
  );

  const [nickname, setNickname] = useState("");
  const [selectedIconName, setSelectedIconName] =
    useState<CareRecipientAvatarIconName>("person");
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
    <SafeAreaView
      edges={["top", "bottom"]}
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.background.primary,
        },
      ]}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.keyboardContainer}
      >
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
          >
            <Ionicons
              name="close"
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
      </KeyboardAvoidingView>

      <CareRecipientAvatarPickerSheet
        visible={isAvatarPickerVisible}
        selectedIconName={selectedIconName}
        selectedBackgroundColor={selectedBackgroundColor}
        backgroundColors={avatarBackgroundColors}
        avatarIcons={avatarIcons}
        onSelectIconName={setSelectedIconName}
        onSelectBackgroundColor={setSelectedBackgroundColor}
        onClose={() => setIsAvatarPickerVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardContainer: {
    flex: 1,
  },
  header: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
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
    paddingHorizontal: 24,
    paddingTop: 40,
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
    paddingHorizontal: 16,
  },
  input: {
    flex: 1,
    padding: 0,
    fontSize: 16,
    textAlign: "right",
  },
  footer: {
    paddingHorizontal: 24,
    paddingBottom: 20,
    paddingTop: 12,
  },
  saveButton: {
    minHeight: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  saveButtonPressed: {
    opacity: 0.88,
  },
  saveButtonText: {
    color: "#FFFFFF",
    textAlign: "center",
  },
});
