import { SearchField } from "@/src/components/ui/SearchField";
import { Spinner } from "@/src/components/ui/Spinner";
import type { AppTheme } from "@/src/theme/types";
import { Screen } from "@/src/components/layout/Screen";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { Routes } from "@/src/navigation";

import { useNavigation } from "@react-navigation/native";
import React, { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  Keyboard,
  Pressable,
  StyleSheet,
  View,
} from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useActivityTemplates } from "../hooks/useActivities";
import type { ActivityTemplate } from "@/src/lib/api/endpoints/activity";

function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}

export function SelectActivityScreen() {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const navigation = useNavigation<NativeStackNavigationProp<TreatmentStackParamList>>();
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 400);

  const { data: templates = [], isLoading, isError } = useActivityTemplates(debouncedSearchQuery);

  const handleSelect = useCallback(
    (template: ActivityTemplate) => {
      navigation.navigate(Routes.Treatment.ActivityRecipient, {
        activityDetails: {
          templateId: template.id,
          displayName: template.name,
          metricType: template.metric_type,
          unitCode: template.default_unit,
        }
      });
    },
    [navigation]
  );

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <View style={styles.header}>
        <SearchField
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="جستجوی فعالیت..."
          onCancel={navigation.goBack}
          autoFocus
          autoCorrect={false}
          returnKeyType="search"
        />
      </View>

      <View style={styles.content}>
        {isLoading && (
          <View style={styles.centerContainer}>
            <Spinner size="large"/>
          </View>
        )}
        {!isLoading && isError && (
          <View style={styles.centerContainer}>
            <AppText color="error">خطایی رخ داد.</AppText>
          </View>
        )}
        {!isLoading && !isError && (
          <FlatList
            data={templates}
            keyExtractor={(item) => item.id}
            keyboardShouldPersistTaps="handled"
            onScroll={() => Keyboard.dismiss()}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => handleSelect(item)}
                style={({ pressed }) => [
                  styles.resultItem,
                  {
                    backgroundColor: pressed ? theme.colors.background.secondary : theme.colors.background.primary,
                    borderBottomColor: theme.colors.border.secondary,
                  },
                ]}
              >
                <AppText variant="bodyMd" weight="medium">{item.name}</AppText>
                {item.category && (
                  <AppText variant="captionMd" color="tertiary" numberOfLines={1}>{item.category}</AppText>
                )}
              </Pressable>
            )}
            ListEmptyComponent={
              <View style={styles.centerContainer}>
                <AppText color="secondary">موردی یافت نشد.</AppText>
              </View>
            }
          />
        )}
      </View>
    </Screen>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    header: { flexDirection: "row-reverse", alignItems: "center", paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.md },
    content: { flex: 1 },
    centerContainer: { flex: 1, alignItems: "center", justifyContent: "center", paddingTop: theme.spacing.xxxl },
    resultItem: { paddingVertical: theme.spacing.lg, paddingHorizontal: theme.spacing.xl, borderBottomWidth: StyleSheet.hairlineWidth, alignItems: "flex-end" },
  });
