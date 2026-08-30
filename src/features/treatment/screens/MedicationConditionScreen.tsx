import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import {
  NativeStackNavigationProp,
  NativeStackScreenProps,
} from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useState, useMemo } from "react";
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppText } from "@/src/components/ui/AppText";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { useAppTheme, AppTheme } from "@/src/theme/useAppTheme";
import { Spacer } from "@/src/components/ui/Spacer";
import { useMedicalConditions } from "../hooks/useMedications";
import type {
  MedicalCondition,
  MedicationConditionState,
} from "@/src/lib/api/endpoints/medication";
import { useMedicationWizardStore } from "@/src/features/reminder/state/medicationWizardStore";
import type { WizardConditionState } from "@/src/features/reminder/types/medicationWizard.types";

type MedicationConditionRouteProp = NativeStackScreenProps<
  TreatmentStackParamList,
  "MedicationCondition"
>["route"];

type MedicationConditionNavigationProp = NativeStackNavigationProp<
  TreatmentStackParamList,
  "MedicationCondition"
>;

function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}

export function MedicationConditionScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const navigation = useNavigation<MedicationConditionNavigationProp>();
  const route = useRoute<MedicationConditionRouteProp>();

  const [isFocused, setIsFocused] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 400);

  const [selectedState, setSelectedState] = useState<
    MedicationConditionState | null
  >(null);
  const [selectedCondition, setSelectedCondition] =
    useState<MedicalCondition | null>(null);
  const [customCondition, setCustomCondition] = useState("");

  const { data, isLoading, isError } =
    useMedicalConditions(debouncedSearchQuery);
  const conditions = data || [];

  const handleSelectCondition = (condition: MedicalCondition) => {
    setSelectedState("CATALOG");
    setSelectedCondition(condition);
    setSearchQuery(condition.name);
    Keyboard.dismiss();
  };

  const handleSelectPreferNotToSay = () => {
    setSelectedState("PREFER_NOT_TO_SAY");
    setSelectedCondition(null);
    setCustomCondition("");
    setSearchQuery("");
    Keyboard.dismiss();
  };

  const handleSelectOther = () => {
    setSelectedState("OTHER");
    setSelectedCondition(null);
    setSearchQuery("");
  };

  const isContinueEnabled =
    selectedState === "CATALOG" && selectedCondition !== null ||
    selectedState === "PREFER_NOT_TO_SAY" ||
    (selectedState === "OTHER" && customCondition.trim().length > 0);

  const { setCondition, goToStep } = useMedicationWizardStore();

  const handleContinue = () => {
    if (!isContinueEnabled) return;

    // Wizard step 6 → step 7 (review). The condition is written into the
    // wizard store; the review screen reads everything from the store.
    setCondition({
      state: selectedState as WizardConditionState,
      conditionId: selectedCondition?.condition_id,
      conditionCustom: customCondition.trim() || undefined,
    });
    goToStep(7);
    navigation.navigate(Routes.Reminder.MedicationReview);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar
        backgroundColor={theme.colors.background.primary}
        barStyle={theme.isDark ? "light-content" : "dark-content"}
      />

      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          hitSlop={12}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
        >
          <Ionicons
            name="chevron-back"
            size={theme.icons.lg}
            color={theme.colors.text.primary}
          />
        </Pressable>
      </View>

      <View style={styles.titleSection}>
        <AppText variant="titleMd" weight="bold" style={styles.title}>
          این دارو را برای چه شرایطی مصرف می‌کنید؟
        </AppText>
      </View>

      <View style={styles.content}>
        <View
          style={[
            styles.searchContainer,
            {
              backgroundColor: theme.colors.background.secondary,
              borderColor: isFocused
                ? theme.colors.primary
                : theme.colors.border.secondary,
              borderWidth: 1,
            },
          ]}
        >
          <Ionicons
            name="search-outline"
            size={20}
            color={isFocused ? theme.colors.primary : theme.colors.text.tertiary}
          />
          <TextInput
            style={[
              styles.searchInput,
              {
                color: theme.colors.text.primary,
                fontFamily: theme.typography.fontFamily.persian,
              },
            ]}
            placeholder="جستجوی بیماری یا شرایط..."
            placeholderTextColor={theme.colors.text.tertiary}
            value={searchQuery}
            onChangeText={(text) => {
              setSearchQuery(text);
              if (selectedState === "CATALOG") {
                setSelectedState(null);
                setSelectedCondition(null);
              }
            }}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            autoCorrect={false}
          />
          {searchQuery.length > 0 && (
            <Pressable
              onPress={() => setSearchQuery("")}
              style={styles.clearButton}
            >
              <Ionicons
                name="close-circle"
                size={18}
                color={theme.colors.text.tertiary}
              />
            </Pressable>
          )}
        </View>

        {debouncedSearchQuery.length > 0 && selectedState !== "CATALOG" ? (
          <View style={styles.resultsContainer}>
            {isLoading && (
              <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
              </View>
            )}

            {!isLoading && isError && (
              <View style={styles.centerContainer}>
                <AppText color="error">خطایی در جستجو رخ داد.</AppText>
              </View>
            )}

            {!isLoading && !isError && (
              <FlatList
                data={conditions}
                keyExtractor={(item) => item.condition_id}
                keyboardShouldPersistTaps="handled"
                onScroll={() => Keyboard.dismiss()}
                renderItem={({ item }) => (
                  <Pressable
                    onPress={() => handleSelectCondition(item)}
                    style={({ pressed }) => [
                      styles.resultItem,
                      {
                        backgroundColor: pressed
                          ? theme.colors.background.secondary
                          : theme.colors.background.primary,
                        borderBottomColor: theme.colors.border.secondary,
                      },
                    ]}
                  >
                    <AppText variant="bodyMd" weight="medium">
                      {item.name}
                    </AppText>
                    {item.category && (
                      <AppText variant="bodySm" color="tertiary">
                        {item.category}
                      </AppText>
                    )}
                  </Pressable>
                )}
                ListEmptyComponent={
                  <View style={styles.emptyContainer}>
                    <AppText variant="bodySm" color="tertiary" align="center">
                      موردی یافت نشد. می‌توانید از گزینه سایر استفاده کنید.
                    </AppText>
                  </View>
                }
              />
            )}
          </View>
        ) : (
          <View style={styles.staticOptionsContainer}>
            <Pressable
              style={[
                styles.optionRow,
                { borderBottomColor: theme.colors.border.secondary },
              ]}
              onPress={handleSelectPreferNotToSay}
            >
              <View
                style={[
                  styles.radio,
                  { borderColor: theme.colors.border.primary },
                  selectedState === "PREFER_NOT_TO_SAY" && {
                    borderColor: theme.colors.primary,
                    borderWidth: 6,
                  },
                ]}
              />
              <AppText variant="bodyMd">تمایلی به گفتن ندارم</AppText>
            </Pressable>

            <Pressable
              style={styles.optionRow}
              onPress={handleSelectOther}
            >
              <View
                style={[
                  styles.radio,
                  { borderColor: theme.colors.border.primary },
                  selectedState === "OTHER" && {
                    borderColor: theme.colors.primary,
                    borderWidth: 6,
                  },
                ]}
              />
              <AppText variant="bodyMd">سایر</AppText>
            </Pressable>

            {selectedState === "OTHER" && (
              <TextInput
                style={[
                  styles.customInput,
                  {
                    color: theme.colors.text.primary,
                    borderColor: theme.colors.border.primary,
                    backgroundColor: theme.colors.background.secondary,
                    fontFamily: theme.typography.fontFamily.persian,
                  },
                ]}
                placeholder="لطفا بنویسید..."
                placeholderTextColor={theme.colors.text.tertiary}
                value={customCondition}
                onChangeText={setCustomCondition}
                autoFocus
              />
            )}
          </View>
        )}
      </View>

      <View style={styles.footer}>
        <Pressable
          onPress={handleContinue}
          disabled={!isContinueEnabled}
          style={({ pressed }) => [
            styles.continueButton,
            pressed && styles.continueButtonPressed,
            !isContinueEnabled && styles.continueButtonDisabled,
          ]}
        >
          <AppText
            variant="bodyMd"
            weight="bold"
            style={styles.continueButtonText}
          >
            ادامه
          </AppText>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.colors.background.primary,
    },
    header: {
      height: 56,
      justifyContent: "center",
      alignItems: "flex-start",
      paddingHorizontal: theme.spacing.md,
    },
    backButton: {
      width: 44,
      height: 44,
      borderRadius: theme.radius.full,
      alignItems: "center",
      justifyContent: "center",
    },
    titleSection: {
      paddingHorizontal: theme.spacing.lg,
      marginBottom: theme.spacing.xl,
    },
    title: {
      color: theme.colors.text.primary,
      textAlign: "right",
    },
    content: {
      flex: 1,
      paddingHorizontal: theme.spacing.lg,
    },
    searchContainer: {
      flexDirection: "row-reverse",
      alignItems: "center",
      height: 48,
      borderRadius: 12,
      paddingHorizontal: 12,
      marginBottom: 16,
    },
    searchInput: {
      flex: 1,
      height: "100%",
      fontSize: 16,
      marginRight: 8,
      textAlign: "right",
    },
    clearButton: {
      padding: 4,
    },
    resultsContainer: {
      flex: 1,
    },
    resultItem: {
      paddingVertical: 12,
      paddingHorizontal: 8,
      borderBottomWidth: StyleSheet.hairlineWidth,
      alignItems: "flex-end",
    },
    staticOptionsContainer: {
      marginTop: 8,
    },
    optionRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      paddingVertical: 16,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    radio: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 2,
      marginLeft: 12,
    },
    customInput: {
      marginTop: 12,
      height: 48,
      borderRadius: 8,
      borderWidth: 1,
      paddingHorizontal: 12,
      textAlign: "right",
    },
    centerContainer: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingTop: 32,
    },
    emptyContainer: {
      paddingTop: 32,
    },
    footer: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      paddingBottom:
        Platform.OS === "ios" ? theme.spacing.xl : theme.spacing.lg,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
    },
    continueButton: {
      height: 56,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.action.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    continueButtonPressed: {
      backgroundColor: theme.colors.action.primaryPressed,
    },
    continueButtonDisabled: {
      opacity: 0.5,
    },
    continueButtonText: {
      color: theme.colors.text.inverse,
    },
    pressed: {
      opacity: 0.7,
    },
  });
