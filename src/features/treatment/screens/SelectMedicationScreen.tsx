import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  Animated,
  FlatList,
  Keyboard,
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

import { CreateCustomMedicationCard } from "../components/CreateCustomMedicationCard";
import { MedicationSearchItem } from "../components/MedicationSearchItem";
import {
  medicationMasterData,
  type MedicationMasterItem,
} from "../constants/medicationMasterData";

type SelectMedicationNavigationProp =
  NativeStackNavigationProp<TreatmentStackParamList>;

const MIN_SEARCH_LENGTH = 1;

export function SelectMedicationScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<SelectMedicationNavigationProp>();

  const [isFocused, setIsFocused] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const animationValue = useRef(new Animated.Value(0)).current;
  const inputRef = useRef<TextInput>(null);

  const trimmedQuery = searchQuery.trim();

  const toggleSearchMode = useCallback(
    (focus: boolean) => {
      setIsFocused(focus);

      Animated.timing(animationValue, {
        toValue: focus ? 1 : 0,
        duration: theme.motion.duration.normal,
        useNativeDriver: false,
      }).start(() => {
        if (focus) {
          inputRef.current?.focus();
        }
      });

      if (!focus) {
        Keyboard.dismiss();
        setSearchQuery("");
      }
    },
    [animationValue, theme.motion.duration.normal],
  );

  const filteredMedications = useMemo(() => {
    if (trimmedQuery.length < MIN_SEARCH_LENGTH) {
      return [];
    }

    const normalizedQuery = trimmedQuery.toLowerCase();

    return medicationMasterData.filter((item) => {
      const searchableText = [item.name, item.genericName, item.category]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchableText.includes(normalizedQuery);
    });
  }, [trimmedQuery]);

  const shouldShowIntro = trimmedQuery.length === 0;
  const shouldShowResults = trimmedQuery.length >= MIN_SEARCH_LENGTH;
  const hasResults = filteredMedications.length > 0;

  const handleSelectMedication = useCallback(
    (item: MedicationMasterItem) => {
      Keyboard.dismiss();

      navigation.navigate(Routes.Treatment.MedicationRecipient, {
        medicationId: item.id,
        medicationName: item.name,
        medicationType: item.type,
        isCustom: false,
      });
    },
    [navigation],
  );

  const handleCreateCustomMedication = useCallback(() => {
    const customName = trimmedQuery.length > 0 ? trimmedQuery : "داروی جدید";

    Keyboard.dismiss();

    navigation.navigate(Routes.Treatment.SelectMedicationUnit, {
      medicationName: customName,
      medicationId: undefined,
      medicationType: "other",
      isCustom: true,
    });
  }, [navigation, trimmedQuery]);

  const headerHeight = animationValue.interpolate({
    inputRange: [0, 1],
    outputRange: [116, 64],
  });

  const firstRowOpacity = animationValue.interpolate({
    inputRange: [0, 0.3, 1],
    outputRange: [1, 0, 0],
  });

  const searchBarTranslateY = animationValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -52],
  });

  const searchBackgroundOpacity = animationValue.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0],
  });

  const searchIconOpacity = animationValue.interpolate({
    inputRange: [0, 0.3, 1],
    outputRange: [1, 0, 0],
  });

  const renderMedicationItem = useCallback(
    ({ item }: { item: MedicationMasterItem }) => (
      <MedicationSearchItem
        item={item}
        searchQuery={trimmedQuery}
        onPress={handleSelectMedication}
      />
    ),
    [handleSelectMedication, trimmedQuery],
  );

  return (
    <SafeAreaView
      edges={["top"]}
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.background.primary,
        },
      ]}
    >
      <Animated.View
        style={[
          styles.headerContainer,
          {
            height: headerHeight,
            borderBottomColor: theme.colors.border.secondary,
          },
        ]}
      >
        <Animated.View style={[styles.firstRow, { opacity: firstRowOpacity }]}>
          <Pressable
            onPress={() => navigation.goBack()}
            style={styles.headerIconButton}
            hitSlop={8}
          >
            <Ionicons
              name="arrow-back"
              size={theme.icons.lg}
              color={theme.colors.text.primary}
            />
          </Pressable>

          <AppText
            variant="headingMd"
            color="primary"
            style={styles.headerTitle}
          >
            انتخاب دارو
          </AppText>
        </Animated.View>

        <Animated.View
          style={[
            styles.searchRow,
            {
              transform: [{ translateY: searchBarTranslateY }],
            },
          ]}
        >
          {isFocused && (
            <Pressable
              onPress={() => navigation.goBack()}
              style={styles.headerIconButton}
              hitSlop={8}
            >
              <Ionicons
                name="arrow-back"
                size={theme.icons.lg}
                color={theme.colors.text.primary}
              />
            </Pressable>
          )}

          <View style={styles.searchBoxContainer}>
            <Animated.View
              pointerEvents="none"
              style={[
                styles.searchBackground,
                {
                  backgroundColor: theme.colors.background.secondary,
                  borderRadius: theme.radius.md,
                  opacity: searchBackgroundOpacity,
                },
              ]}
            />

            <View style={styles.searchContent}>
              {!isFocused && (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.searchIconWrapper,
                    {
                      opacity: searchIconOpacity,
                    },
                  ]}
                >
                  <Ionicons
                    name="search"
                    size={theme.icons.md}
                    color={theme.colors.text.tertiary}
                  />
                </Animated.View>
              )}

              <TextInput
                ref={inputRef}
                value={searchQuery}
                onChangeText={setSearchQuery}
                onFocus={() => {
                  if (!isFocused) {
                    toggleSearchMode(true);
                  }
                }}
                placeholder="search for medication"
                placeholderTextColor={theme.colors.text.tertiary}
                autoCorrect={false}
                autoCapitalize="none"
                returnKeyType="search"
                style={[
                  styles.searchInput,
                  {
                    color: theme.colors.text.primary,
                    fontFamily: theme.typography.fontFamily.persian,
                    fontSize: isFocused ? 18 : 15,
                  },
                ]}
              />
            </View>
          </View>

          {isFocused && (
            <Pressable
              onPress={() => toggleSearchMode(false)}
              style={styles.closeButton}
              hitSlop={8}
            >
              <Ionicons
                name="close"
                size={theme.icons.xl}
                color={theme.colors.text.primary}
              />
            </Pressable>
          )}
        </Animated.View>
      </Animated.View>

      <View style={styles.body}>
        {shouldShowIntro && (
          <View style={styles.introContainer}>
            <Ionicons
              name="medkit-outline"
              size={64}
              color={theme.colors.text.tertiary}
            />

            <Spacer size={20} />

            <AppText
              variant="bodyLg"
              color="secondary"
              align="center"
              style={styles.introText}
            >
              نام دارو، ویتامین یا مکملی را که می‌خواهید به درمان اضافه کنید
              جستجو کنید
            </AppText>
          </View>
        )}

        {shouldShowResults && (
          <FlatList
            data={filteredMedications}
            keyExtractor={(item) => item.id}
            renderItem={renderMedicationItem}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.listContent,
              !hasResults && styles.emptyListContent,
            ]}
            ListHeaderComponent={
              hasResults ? (
                <CreateCustomMedicationCard
                  searchQuery={trimmedQuery}
                  onPress={handleCreateCustomMedication}
                />
              ) : null
            }
            ListEmptyComponent={
              !hasResults ? (
                <View style={styles.notFoundContainer}>
                  <Ionicons
                    name="search-outline"
                    size={56}
                    color={theme.colors.text.tertiary}
                  />

                  <Spacer size={16} />

                  <AppText variant="bodyLg" color="primary" align="center">
                    دارویی با این نام پیدا نشد
                  </AppText>

                  <Spacer size={8} />

                  <AppText
                    variant="bodyMd"
                    color="tertiary"
                    align="center"
                    style={styles.notFoundText}
                  >
                    می‌توانید «{trimmedQuery}» را به عنوان داروی جدید اضافه کنید
                  </AppText>

                  <Spacer size={20} />

                  <CreateCustomMedicationCard
                    searchQuery={trimmedQuery}
                    onPress={handleCreateCustomMedication}
                  />
                </View>
              ) : null
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerContainer: {
    paddingHorizontal: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  firstRow: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
  },
  headerIconButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  closeButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    marginRight: -4,
  },
  headerTitle: {
    marginLeft: 8,
  },
  searchRow: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
  },
  searchBoxContainer: {
    flex: 1,
    height: 46,
    justifyContent: "center",
  },
  searchBackground: {
    ...StyleSheet.absoluteFillObject,
  },
  searchContent: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
  },
  searchIconWrapper: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    height: "100%",
    padding: 0,
    textAlign: "right",
  },
  body: {
    flex: 1,
  },
  introContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 36,
    marginTop: -48,
  },
  introText: {
    lineHeight: 30,
  },
  listContent: {
    paddingBottom: 32,
  },
  emptyListContent: {
    flexGrow: 1,
  },
  notFoundContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 80,
  },
  notFoundText: {
    lineHeight: 24,
  },
});

export default SelectMedicationScreen;
