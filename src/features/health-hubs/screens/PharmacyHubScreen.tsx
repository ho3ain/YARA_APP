import React, { useState, useMemo } from "react";
import { FlatList, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { SearchField } from "@/src/components/ui/SearchField";
import { Sheet } from "@/src/components/ui/Sheet";
import { Routes } from "@/src/navigation/routes";
import type { HealthHubsStackParamList } from "@/src/navigation/types";
import {
  actionsForIdentity,
  FUTURE_PRODUCT_CATEGORIES,
  PHARMACY_ACTIONS,
  PHARMACY_SECTIONS,
} from "../catalog";
import {
  useDebouncedText,
  useHubIdentity,
  useMedicationCatalog,
} from "../hooks";
import { openHubAction, openHubProfile } from "../navigation";
import { HubFilters, type AppliedHubFilters } from "../components/HubFilters";
import { HubOptionPicker } from "../components/HubOptionPicker";
import {
  CampaignCard,
  HubEmpty,
  HubFailure,
  HubSectionView,
  HubSkeleton,
  ProductCard,
  QuickActionGrid,
  useHubStyles,
} from "../components/HubUI";
import {
  PersonalizedSection,
  ProductShowcase,
  RankingSection,
} from "../components/FutureSections";
import { MedicationReminderSection } from "../components/MedicationReminderSection";
import type { MedicationReference } from "../api";

type Props = NativeStackScreenProps<
  HealthHubsStackParamList,
  typeof Routes.HealthHubs.Pharmacy
>;

export function PharmacyHubScreen(props: Props) {
  const { userId } = useHubIdentity();
  return <PharmacyHubBody key={userId ?? "guest"} {...props} />;
}

function PharmacyHubBody({ navigation }: Props) {
  const s = useHubStyles();
  const [search, setSearch] = useState("");
  const q = useDebouncedText(search);
  const [filters, setFilters] = useState<AppliedHubFilters>({});
  const [sheet, setSheet] = useState(false);

  const identity = useHubIdentity();
  const { isPatient, canReadCatalog } = identity;
  const actions = actionsForIdentity(PHARMACY_ACTIONS, identity);
  const hasSearch = Boolean(q || filters.brand);
  const query = useMedicationCatalog({ q, brand: filters.brand }, hasSearch);

  const items = useMemo(() => {
    const rawPages = query.data?.pages ?? [];
    const flatItems = rawPages.flatMap((page) => page?.items || []);
    return [
      ...new Map(
        flatItems
          .filter((item): item is MedicationReference => Boolean(item && item.medication_id))
          .map((item) => [item.medication_id, item]),
      ).values(),
    ];
  }, [query.data]);

  const unavailable = (id: string) => {
    const section = PHARMACY_SECTIONS.find((s) => s.id === id);
    if (!section) return null;
    return (
      <HubEmpty
        icon={section.icon}
        title={
          section.title === "دوباره بخرید"
            ? "خرید مجدد هنوز فعال نیست"
            : `${section.title} هنوز در دسترس نیست`
        }
        message={section.reason}
      />
    );
  };

  const content: Record<string, React.ReactNode> = {
    search: (
      <View style={s.stack}>
        <SearchField
          appearance="hub"
          inputSize="sm"
          testID="hub-search"
          accessibilityLabel="جست‌وجوی دارو و محصول"
          value={search}
          onChangeText={setSearch}
          placeholder="نام دارو، نام تجاری یا مادهٔ مؤثره"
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

        {hasSearch ? (
          !canReadCatalog ? (
            <HubEmpty title="جست‌وجوی کاتالوگ برای این نقش در دسترس نیست" />
          ) : query.isPending ? (
            <HubSkeleton />
          ) : query.isError ? (
            <HubFailure retry={() => void query.refetch()} />
          ) : items.length ? (
            <View style={s.stack}>
              {items.slice(0, 4).map((item) => (
                <ProductCard
                  key={item.medication_id}
                  item={item}
                  onDetails={() =>
                    navigation.navigate(Routes.HealthHubs.MedicationInfo, {
                      medicationId: item.medication_id,
                    })
                  }
                />
              ))}
              <Button
                title="نمایش همهٔ نتایج در فروشگاه"
                variant="outline"
                onPress={() =>
                  navigation.navigate(Routes.HealthHubs.Store, {
                    q,
                    brand: filters.brand,
                  })
                }
              />
            </View>
          ) : (
            <HubEmpty
              title="نتیجه‌ای پیدا نشد"
              message="نام دارو یا برند را تغییر دهید."
              label="پاک کردن جست‌وجو و فیلترها"
              onPress={() => {
                setSearch("");
                setFilters({});
              }}
            />
          )
        ) : null}
        <Card variant="elevated" style={[s.stack, s.notice]}>
          <View style={s.emptyRow}>
            <AppIcon name="ShoppingBag" size={32} />
            <View style={s.flex}>
              <AppText variant="headingSm" weight="bold" align="right">
                فروشگاه یارا
              </AppText>
              <AppText variant="captionMd" color="secondary" align="right">
                مرور اطلاعات دارو فعال است؛ خرید به‌زودی.
              </AppText>
            </View>
          </View>
          <Button
            title="ورود به فروشگاه یارا"
            onPress={() => openHubAction("store")}
          />
        </Card>
      </View>
    ),
    quickActions: <QuickActionGrid items={actions} onAction={openHubAction} />,
    personalized: <PersonalizedSection />,
    sponsored: <CampaignCard kind="pharmacy" />,
    showcase: (
      <View style={s.stack}>
        <ProductShowcase />
        <Button
          title="مشاهدهٔ همهٔ محصولات قابل خرید"
          variant="outline"
          disabled
          leftIcon="LockKeyhole"
        />
      </View>
    ),
    categories: (
      <View style={s.stack}>
        <AppText variant="captionMd" color="secondary" align="right">
          این دسته‌ها برای فروشگاه پیش‌بینی شده‌اند؛ تا اتصال محصول واقعی، فعال
          نیستند.
        </AppText>
        <View style={s.quickGrid}>
          {FUTURE_PRODUCT_CATEGORIES.map(([label, icon]) => (
            <View
              key={label}
              style={s.quick}
              accessibilityState={{ disabled: true }}
            >
              <AppIcon name={icon} size={24} />
              <AppText variant="captionMd" align="center">
                {label}
              </AppText>
              <AppText variant="captionSm" color="secondary">
                به‌زودی
              </AppText>
            </View>
          ))}
        </View>
      </View>
    ),
    bestsellers: unavailable("bestsellers"),
    trending: unavailable("trending"),
    leaderboard: <RankingSection kind="pharmacy" onProfile={openHubProfile} />,
    deals: (
      <View style={s.stack}>
        {unavailable("deals")}
        <Button
          title="همهٔ تخفیف‌ها و پیشنهادها"
          variant="outline"
          disabled
          leftIcon="LockKeyhole"
        />
      </View>
    ),
    purchased: unavailable("purchased"),
    buyAgain: unavailable("buyAgain"),
    favorites: unavailable("favorites"),
    brands: (
      <View style={s.stack}>
        {unavailable("brands")}
        <Button
          title="مشاهدهٔ همهٔ برندهای فروشگاه"
          variant="outline"
          disabled
        />
      </View>
    ),
    new: unavailable("new"),
    nearby: (
      <HubEmpty
        icon="MapPin"
        title="داروخانه‌ها را پیدا کنید"
        message="فهرست واقعی و نشانی‌ها در دسترس است. فاصله و باز یا بسته بودن نمایش داده نمی‌شود؛ شهر را می‌توانید در نشانی‌های دریافت‌شده جست‌وجو کنید."
        label="فهرست داروخانه‌ها و انتخاب شهر"
        onPress={() => openHubAction("pharmacies")}
      />
    ),
    orders: (
      <HubEmpty
        icon="Truck"
        title="سفارش محصولی برای پیگیری در دسترس نیست"
        message="پیگیری خرید و تحویل پس از فعال‌شدن سفارش فروشگاه ارائه می‌شود؛ پرداخت مشاوره، سفارش محصول نیست."
        label="پیگیری سفارش"
        disabled
      />
    ),
    reminder: <MedicationReminderSection />,
    ask: (
      <Card variant="outlined" style={s.stack}>
        <AppText variant="bodyMd" weight="semibold" align="right">
          پرسش دارویی دارید؟
        </AppText>
        <AppText variant="bodySm" color="secondary" align="right">
          با زمینهٔ فعالیت داروسازان آشنا شوید یا پرسش خود را برای تیم داروسازان
          بفرستید. انتخاب یک پروفایل، تخصیص مشاوره به آن فرد نیست.
        </AppText>
        <Button
          title="مشاهدهٔ داروسازان"
          variant="outline"
          onPress={() => openHubAction("pharmacistDirectory")}
        />
        <Button
          title="پرسش از تیم داروسازان"
          variant="secondary"
          disabled={!isPatient}
          onPress={() => openHubAction("teamConsultation")}
        />
        <Button
          title="گفتگوها و درخواست‌های من"
          variant="ghost"
          disabled={!isPatient}
          onPress={() => openHubAction("consultations")}
        />
        {!isPatient ? (
          <AppText variant="captionMd" color="secondary" align="right">
            ثبت و پیگیری درخواست مشاوره برای حساب بیمار فعال است.
          </AppText>
        ) : null}
      </Card>
    ),
  };

  return (
    <Screen contentPadding={0}>
      <Header
        title="خدمات داروساز"
        titleVariant="headingSm"
        showBack
        onBackPress={() => navigation.goBack()}
        align="center"
      />
      <FlatList
        data={PHARMACY_SECTIONS}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <HubSectionView section={item}>{content[item.id]}</HubSectionView>
        )}
        contentContainerStyle={s.content}
        initialNumToRender={5}
        maxToRenderPerBatch={4}
        windowSize={7}
        keyboardShouldPersistTaps="handled"
        testID="pharmacy-hub"
      />

      {/* Brand Selection Bottom Sheet */}
      <Sheet
        visible={sheet}
        onClose={() => setSheet(false)}
        title="انتخاب برند محصول"
        titleAlign="center"
      >
        <HubOptionPicker
          kind="brand"
          value={filters.brand}
          onSelect={(brand) => {
            setFilters((prev) => ({ ...prev, brand }));
            setSheet(false);
          }}
        />
      </Sheet>
    </Screen>
  );
}
