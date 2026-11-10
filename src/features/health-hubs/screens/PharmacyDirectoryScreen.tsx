import React, { useState } from "react";
import { FlatList, Linking, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { SearchField } from "@/src/components/ui/SearchField";
import { Card } from "@/src/components/ui/Card";
import { Routes } from "@/src/navigation/routes";
import type { HealthHubsStackParamList } from "@/src/navigation/types";
import {
  useDebouncedText,
  useHubIdentity,
  usePharmacyDirectory,
} from "../hooks";
import {
  HubEmpty,
  HubFailure,
  HubSkeleton,
  useHubStyles,
} from "../components/HubUI";
type Props = NativeStackScreenProps<
  HealthHubsStackParamList,
  typeof Routes.HealthHubs.Pharmacies
>;
export function PharmacyDirectoryScreen({ navigation }: Props) {
  const s = useHubStyles();
  const [search, setSearch] = useState("");
  const q = useDebouncedText(search);
  const [city, setCity] = useState("");
  const [mapError, setMapError] = useState(false);
  const { canReadPharmacies } = useHubIdentity();
  const query = usePharmacyDirectory(q);
  const rows = [
    ...new Map(
      (query.data?.pages.flatMap((p) => p.items) ?? []).map((p) => [p.id, p]),
    ).values(),
  ];
  const items = rows.filter(
    (p) => !city.trim() || p.address?.includes(city.trim()),
  );
  return (
    <Screen contentPadding={0}>
      <Header
        title="فهرست داروخانه‌ها"
        showBack
        onBackPress={() => navigation.goBack()}
        align="center"
      />
      <FlatList
        testID="pharmacy-directory"
        data={query.isError ? [] : items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={s.stack}>
            <AppText variant="bodySm" color="secondary" align="right">
              این فهرست براساس فاصله مرتب نیست و ساعات کاری در دسترس نیست. برای
              موقعیت شما مجوزی درخواست نمی‌شود.
            </AppText>
            <SearchField
              accessibilityLabel="جست‌وجوی نام داروخانه"
              value={search}
              onChangeText={setSearch}
              placeholder="نام یا شمارهٔ پروانه داروخانه"
              maxLength={100}
            />
            <Input
              testID="pharmacy-city"
              label="شهر در نشانی‌های دریافت‌شده"
              hint="فیلتر شهر فقط روی نتایج بارگیری‌شده اعمال می‌شود؛ برای بررسی بقیه، نتایج بیشتری دریافت کنید."
              value={city}
              onChangeText={setCity}
              maxLength={100}
            />
            {mapError ? (
              <AppText
                variant="bodySm"
                color="secondary"
                align="right"
                accessibilityLiveRegion="polite"
              >
                نقشه باز نشد؛ می‌توانید از نشانی نمایش‌داده‌شده استفاده کنید.
              </AppText>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <Card variant="outlined" style={s.stack}>
            <AppText variant="headingSm" weight="semibold" align="right">
              {item.name}
            </AppText>
            <AppText variant="bodySm" color="secondary" align="right">
              {item.address || "نشانی ثبت نشده است."}
            </AppText>
            {item.latitude !== null && item.longitude !== null ? (
              <Button
                title="مسیریابی روی نقشه"
                variant="outline"
                onPress={() => {
                  setMapError(false);
                  void Linking.openURL(
                    `https://www.google.com/maps/dir/?api=1&destination=${item.latitude},${item.longitude}`,
                  ).catch(() => setMapError(true));
                }}
              />
            ) : (
              <AppText variant="captionMd" color="secondary" align="right">
                موقعیت معتبر برای مسیریابی ثبت نشده است.
              </AppText>
            )}
          </Card>
        )}
        ListEmptyComponent={
          !canReadPharmacies ? (
            <HubEmpty title="فهرست داروخانه‌ها برای این نقش در دسترس نیست" />
          ) : query.isPending ? (
            <HubSkeleton />
          ) : query.isError ? (
            <HubFailure retry={() => void query.refetch()} />
          ) : (
            <HubEmpty
              title="داروخانه‌ای در این نتایج پیدا نشد"
              message={
                city
                  ? "نشانی‌های دریافت‌شده با شهر انتخابی مطابقت ندارند؛ فیلتر را تغییر دهید یا نتایج بیشتری بارگیری کنید."
                  : "نام دیگری جست‌وجو کنید یا بعداً دوباره سر بزنید."
              }
              label="پاک کردن جست‌وجو و شهر"
              onPress={() => {
                setSearch("");
                setCity("");
              }}
            />
          )
        }
        ListFooterComponent={
          query.hasNextPage && !query.isError ? (
            <Button
              title="دریافت داروخانه‌های بیشتر"
              variant="outline"
              loading={query.isFetchingNextPage}
              onPress={() => void query.fetchNextPage()}
            />
          ) : null
        }
      />
    </Screen>
  );
}
