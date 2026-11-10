import React, { useState } from "react";
import { FlatList, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { SearchField } from "@/src/components/ui/SearchField";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { FUTURE_PRODUCT_CATEGORIES } from "../catalog";
import { Card } from "@/src/components/ui/Card";
import { Routes } from "@/src/navigation/routes";
import type { HealthHubsStackParamList } from "@/src/navigation/types";
import {
  useDebouncedText,
  useHubIdentity,
  useMedicationCatalog,
} from "../hooks";
import { HubFilters, type AppliedHubFilters } from "../components/HubFilters";
import {
  HubEmpty,
  HubFailure,
  HubSkeleton,
  ProductCard,
  useHubStyles,
} from "../components/HubUI";
type Props = NativeStackScreenProps<
  HealthHubsStackParamList,
  typeof Routes.HealthHubs.Store
>;
export function StoreScreen(props: Props) {
  const { userId } = useHubIdentity();
  return (
    <StoreBody
      key={`${userId}:${JSON.stringify(props.route.params ?? {})}`}
      {...props}
    />
  );
}
function StoreBody({ route, navigation }: Props) {
  const s = useHubStyles();
  const [search, setSearch] = useState(route.params?.q ?? "");
  const q = useDebouncedText(search);
  const [filters, setFilters] = useState<AppliedHubFilters>({
    brand: route.params?.brand,
  });
  const [sheet, setSheet] = useState(false);
  const { canReadCatalog } = useHubIdentity();
  const query = useMedicationCatalog({ q, brand: filters.brand }, true);
  const items = [
    ...new Map(
      (query.data?.pages.flatMap((page) => page.items) ?? []).map((item) => [
        item.medication_id,
        item,
      ]),
    ).values(),
  ];
  const blocked = [
    "علاقه‌مندی‌ها",
    "سبد خرید",
    "تسویه و پرداخت",
    "سفارش‌های خرید",
  ];
  return (
    <Screen contentPadding={0}>
      <Header
        title="فروشگاه یارا"
        showBack
        onBackPress={() => navigation.goBack()}
        align="center"
      />
      <FlatList
        testID="yara-store"
        data={query.isError ? [] : items}
        keyExtractor={(item) => item.medication_id}
        contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={6}
        ListHeaderComponent={
          <View style={s.stack}>
            <AppText variant="headingSm" weight="bold" align="right">
              کاتالوگ مرجع دارو
            </AppText>
            <AppText variant="bodySm" color="secondary" align="right">
              اطلاعات دارو را مرور کنید. فروشگاه تجاری، قیمت، موجودی و خرید هنوز
              فعال نیستند؛ ثبت دارو در درمان نیز خرید محسوب نمی‌شود.
            </AppText>
            {route.params?.purpose === "interactions" ? (
              <AppText variant="bodySm" align="right">
                ابتدا دارو را انتخاب کنید؛ بررسی تداخل با داروهای فعال خودتان در
                صفحهٔ جزئیات انجام می‌شود.
              </AppText>
            ) : null}
            <SearchField
              testID="store-search"
              accessibilityLabel="جست‌وجوی کاتالوگ دارو"
              value={search}
              onChangeText={setSearch}
              placeholder="نام، مادهٔ مؤثره یا برند"
              maxLength={100}
            />
            <HubFilters
              key={JSON.stringify(filters)}
              kind="pharmacy"
              value={filters}
              onChange={setFilters}
              open={sheet}
              onOpen={() => setSheet(true)}
              onClose={() => setSheet(false)}
            />
            <View style={s.wrap}>
              {blocked.map((label) => (
                <Button
                  key={label}
                  title={label}
                  disabled
                  variant="outline"
                  size="sm"
                  leftIcon="LockKeyhole"
                />
              ))}
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <ProductCard
            item={item}
            onDetails={() =>
              navigation.navigate(Routes.HealthHubs.MedicationInfo, {
                medicationId: item.medication_id,
              })
            }
          />
        )}
        ListEmptyComponent={
          !canReadCatalog ? (
            <HubEmpty title="کاتالوگ برای این نقش در دسترس نیست" />
          ) : query.isPending ? (
            <HubSkeleton />
          ) : query.isError ? (
            <HubFailure retry={() => void query.refetch()} />
          ) : (
            <HubEmpty
              title="محصول مرجعی پیدا نشد"
              message="عبارت جست‌وجو یا برند را تغییر دهید."
              label="پاک کردن جست‌وجو و فیلترها"
              onPress={() => {
                setSearch("");
                setFilters({});
              }}
            />
          )
        }
        ListFooterComponent={
          <View style={s.stack}>
            {query.hasNextPage && !query.isError ? (
              <Button
                title="نمایش بیشتر"
                variant="outline"
                loading={query.isFetchingNextPage}
                onPress={() => void query.fetchNextPage()}
              />
            ) : null}
            <Card variant="outlined" style={s.stack}>
              <AppText variant="headingSm" weight="bold" align="right">
                دسته‌بندی محصولات فروشگاه
              </AppText>
              <AppText variant="captionMd" color="secondary" align="right">
                پس از اتصال دسته‌ها و محصولات واقعی فروش فعال می‌شوند؛ دسته‌بندی
                تجاری با اطلاعات مرجع دارو متفاوت است.
              </AppText>
              <View style={s.wrap}>
                {FUTURE_PRODUCT_CATEGORIES.map(([label, icon]) => (
                  <Button
                    key={label}
                    title={label}
                    leftIcon={icon}
                    variant="outline"
                    size="sm"
                    disabled
                  />
                ))}
              </View>
            </Card>
          </View>
        }
      />
    </Screen>
  );
}
