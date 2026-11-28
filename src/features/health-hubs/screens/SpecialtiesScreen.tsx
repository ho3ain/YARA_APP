import React, { useState, useMemo } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { SearchField } from "@/src/components/ui/SearchField";
import { Button } from "@/src/components/ui/Button";
import { useProfessionalDirectory } from "@/src/features/professionals/hooks";
import { Routes } from "@/src/navigation/routes";
import type { HealthHubsStackParamList } from "@/src/navigation/types";
import { openDoctorArea } from "../navigation";
import { useHubStyles } from "../components/HubUI";
import { MASTER_MEDICAL_SPECIALTIES } from "../data/iranLocationsAndSpecialties";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { SpecialtyIcon } from "@/src/components/ui/SpecialtyIcon";

type Props = NativeStackScreenProps<
  HealthHubsStackParamList,
  typeof Routes.HealthHubs.Specialties
>;

export function SpecialtiesScreen({ navigation }: Props) {
  const s = useHubStyles();
  const theme = useAppTheme();
  const [search, setSearch] = useState("");
  const query = useProfessionalDirectory({ role: "doctor" });

  const dynamicAreas = query.data?.pages.flatMap((page) =>
    page.items.flatMap((p) => p.specialties),
  ) ?? [];

  const allSpecialties = useMemo(() => {
    const list = [
      ...dynamicAreas.map((title) => ({ key: title, label: title, value: title })),
      ...MASTER_MEDICAL_SPECIALTIES,
    ];
    const unique = [
      ...new Map(list.map((item) => [item.label, item])).values(),
    ];
    if (!search.trim()) return unique;
    const q = search.trim().toLowerCase();
    return unique.filter((item) => item.label.toLowerCase().includes(q));
  }, [dynamicAreas, search]);

  return (
    <Screen contentPadding={0}>
      <Header
        title="تخصص‌های پزشکی"
        showBack
        onBackPress={() => navigation.goBack()}
        align="center"
      />
      <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4 }}>
        <SearchField
          appearance="default"
          inputSize="sm"
          testID="specialties-search"
          accessibilityLabel="جست‌وجوی تخصص پزشکی"
          placeholder="جست‌وجوی تخصص (مانند قلب، پوست، مغز و اعصاب...)"
          value={search}
          onChangeText={setSearch}
        />
      </View>
      <FlatList
        data={allSpecialties}
        keyExtractor={(item) => item.key}
        contentContainerStyle={s.content}
        ListHeaderComponent={
          <AppText variant="captionMd" color="secondary" align="right">
            فهرست رسمی تخصص‌ها و فوق‌تخصص‌های پزشکی مورد تأیید در سامانه یارا:
          </AppText>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => openDoctorArea(item.label)}
            style={({ pressed }) => [
              styles.itemRow,
              {
                backgroundColor: theme.colors.background.surface,
                borderColor: theme.colors.border.secondary,
              },
              pressed && { opacity: 0.8 },
            ]}
          >
            <View
              style={[
                styles.iconWrap,
                { backgroundColor: theme.colors.action.primarySoft },
              ]}
            >
              <SpecialtyIcon
                name={item.label}
                size={22}
                color={theme.colors.action.primary}
              />
            </View>
            <View style={{ flex: 1 }}>
              <AppText variant="bodySm" weight="bold" align="right">
                {item.label}
              </AppText>
            </View>
            <AppIcon
              name="ChevronLeft"
              size={18}
              color={theme.colors.text.tertiary}
            />
          </Pressable>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  itemRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginVertical: 3,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});
