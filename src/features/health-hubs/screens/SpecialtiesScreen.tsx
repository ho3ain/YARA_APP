import React from "react";
import { FlatList, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { useProfessionalDirectory } from "@/src/features/professionals/hooks";
import { Routes } from "@/src/navigation/routes";
import type { HealthHubsStackParamList } from "@/src/navigation/types";
import { openDoctorArea } from "../navigation";
import {
  HubEmpty,
  HubFailure,
  HubSkeleton,
  useHubStyles,
} from "../components/HubUI";
type Props = NativeStackScreenProps<
  HealthHubsStackParamList,
  typeof Routes.HealthHubs.Specialties
>;
export function SpecialtiesScreen({ navigation }: Props) {
  const s = useHubStyles();
  const query = useProfessionalDirectory({ role: "doctor" });
  const areas = [
    ...new Set(
      query.data?.pages.flatMap((page) =>
        page.items.flatMap((p) => p.specialties),
      ) ?? [],
    ),
  ];
  return (
    <Screen contentPadding={0}>
      <Header
        title="حوزه‌های پزشکان"
        showBack
        onBackPress={() => navigation.goBack()}
        align="center"
      />
      <FlatList
        data={query.isError ? [] : areas}
        keyExtractor={(item) => item}
        contentContainerStyle={s.content}
        ListHeaderComponent={
          <AppText variant="bodySm" color="secondary" align="right">
            حوزه‌های اعلام‌شده توسط صاحبان پروفایل‌های دریافت‌شده؛ این فهرست
            جایگزین واژه‌نامهٔ تخصص رسمی یا تأیید تخصص نیست.
          </AppText>
        }
        renderItem={({ item }) => (
          <Button
            title={item}
            variant="outline"
            leftIcon="Stethoscope"
            onPress={() => openDoctorArea(item)}
          />
        )}
        ListEmptyComponent={
          query.isPending ? (
            <HubSkeleton />
          ) : query.isError ? (
            <HubFailure retry={() => void query.refetch()} />
          ) : (
            <HubEmpty title="هنوز حوزه‌ای ثبت نشده است" />
          )
        }
        ListFooterComponent={
          <View>
            {query.hasNextPage && !query.isError ? (
              <Button
                title="دریافت حوزه‌های پروفایل‌های بیشتر"
                loading={query.isFetchingNextPage}
                variant="outline"
                onPress={() => void query.fetchNextPage()}
              />
            ) : null}
          </View>
        }
      />
    </Screen>
  );
}
