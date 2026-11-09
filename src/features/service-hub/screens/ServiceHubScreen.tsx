/**
 * YARA Care & Services Hub — the Support tab home.
 *
 * Feature-complete architecture: every capability from the owner's MASTER
 * EXECUTION PROMPT is in `serviceHubCatalog.ts` and is rendered here with its REAL
 * readiness state. READY / PARTIALLY_READY features are pressable and go to real
 * mounted routes; NOT_READY / BLOCKED / COMING_SOON features are visible but
 * disabled, with an honest reason. No fake data, no dead CTA, no invented price.
 *
 * Data (counts, subscription, refill signal) comes from `useServiceHubData`; all
 * navigation goes through `useServiceHubNavigation`. UI and data stay separated.
 */
import React, { useMemo, useState } from "react";
import {
  Image,
  ScrollView,
  StyleSheet,
  View,
  type ImageSourcePropType,
} from "react-native";
import { useNetInfo } from "@react-native-community/netinfo";

import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Chip } from "@/src/components/ui/Chip";
import { SearchField } from "@/src/components/ui/SearchField";
import { formatJalaliDayFa } from "@/src/shared/calendar/jalaliDate";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import {
  READINESS_LABELS,
  SERVICE_HUB_CATEGORIES,
  SERVICE_HUB_FEATURES,
  featuresByGroup,
  isActionable,
  type ServiceFeature,
} from "../catalog/serviceHubCatalog";
import {
  EmptyBlock,
  ErrorBlock,
  HubSectionTitle,
  MetricPill,
  QuotaBar,
  ServiceRow,
  ServiceTile,
  SkeletonBlock,
  StatusChip,
} from "../components/ServiceHubUI";
import { useRecommendationPrefs } from "../hooks/useRecommendationPrefs";
import { useServiceHubData } from "../hooks/useServiceHubData";
import { useServiceHubNavigation } from "../hooks/useServiceHubNavigation";

const SPECIALIST_PREVIEW = 4;

function byId(id: string): ServiceFeature {
  const feature = SERVICE_HUB_FEATURES.find((item) => item.id === id);
  if (!feature) throw new Error(`SERVICE_HUB_FEATURE_MISSING:${id}`);
  return feature;
}
const ALL_SERVICES_PREVIEW = 10;

const pharmacistImage = require("../../../../assets/images/support-pharmacist.png");
const doctorImage = require("../../../../assets/images/support-doctor.png");

function groupTitle(feature: ServiceFeature): string {
  const category = SERVICE_HUB_CATEGORIES.find(
    (item) => item.id === feature.category,
  );
  if (category) return category.title;
  const labels: Record<string, string> = {
    header: "سربرگ",
    quick: "عملیات سریع",
    recommendations: "پیشنهادها",
    specialist: "خدمات تخصصی",
    pro: "یارا پرو",
    all: "همهٔ خدمات",
    activity: "فعالیت من",
    store: "فروشگاه سلامت",
    care: "خانواده و مراقبت",
    future: "خدمات آینده",
  };
  return labels[feature.group] ?? "سایر خدمات";
}

export function ServiceHubScreen() {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const { isConnected } = useNetInfo();
  const data = useServiceHubData();
  const { scrollRef, onSectionLayout, scrollTo, open } =
    useServiceHubNavigation(data);
  const recs = useRecommendationPrefs();

  const [allExpanded, setAllExpanded] = useState(false);
  const [recommendationsExpanded, setRecommendationsExpanded] = useState(false);
  const [specialistExpanded, setSpecialistExpanded] = useState(false);
  const [storeExpanded, setStoreExpanded] = useState(false);
  const [careExpanded, setCareExpanded] = useState(false);
  const [futureExpanded, setFutureExpanded] = useState(false);

  const boostActive = useMemo(() => {
    return {
      refill: data.refill.eligible > 0,
      pending_cases: (data.pendingCases ?? 0) > 0,
      pro_active:
        data.subscription?.subscription?.status === "active" ||
        (data.entitlements?.pro_quota ?? 0) > 0,
      unread: (data.unreadCount ?? 0) > 0,
      tickets: (data.ticketCount ?? 0) > 0,
    };
  }, [data]);

  const topQuick = useMemo(() => {
    const items = featuresByGroup("quick")
      .filter((feature) => isActionable(feature.status))
      .slice()
      .sort((a, b) => {
        const score = (feature: ServiceFeature): number =>
          (feature.priority ?? 50) -
          (feature.boost && boostActive[feature.boost] ? 40 : 0);
        return score(a) - score(b);
      });
    return items.slice(0, 6);
  }, [boostActive]);

  const allItems = useMemo(
    () =>
      SERVICE_HUB_FEATURES.slice().sort((a, b) => {
        const ga = groupTitle(a);
        const gb = groupTitle(b);
        return ga.localeCompare(gb, "fa");
      }),
    [],
  );
  const visibleAllItems = allExpanded
    ? allItems
    : allItems.slice(0, ALL_SERVICES_PREVIEW);

  const subscription = data.subscription?.subscription ?? null;
  const proQuota = data.entitlements?.pro_quota ?? null;
  const prominentActive =
    subscription?.status === "active" || (proQuota ?? 0) > 0;
  const prominentExpired =
    subscription?.status === "grace" ||
    subscription?.status === "expired" ||
    subscription?.status === "cancelled";
  const endDate = formatJalaliDayFa(subscription?.ends_at ?? null);
  const quotaUsed = subscription?.quota_used ?? null;
  const quotaTotal = subscription?.quota_total ?? null;
  const quotaRemaining = subscription?.quota_remaining ?? proQuota ?? null;

  const proFeatures = featuresByGroup("pro");
  const specialistPharmacist = featuresByGroup("specialist").filter(
    (feature) => feature.specialist === "pharmacist",
  );
  const specialistDoctor = featuresByGroup("specialist").filter(
    (feature) => feature.specialist === "doctor",
  );
  const specialistOther = featuresByGroup("specialist").filter(
    (feature) => feature.specialist === "other",
  );
  const recommendations = featuresByGroup("recommendations");
  const activityRows = featuresByGroup("activity").filter(
    (feature) => !isActionable(feature.status),
  );
  const storeRows = featuresByGroup("store");
  const careRows = featuresByGroup("care");
  const futureRows = featuresByGroup("future");

  const featured = (feature: ServiceFeature) => open(feature);

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── 2.1 Header ─────────────────────────────────────────────── */}
        <View style={styles.header} testID="service-hub-header">
          <View style={styles.headerTop}>
            <View style={styles.headerActions}>
              <AppIcon
                name="Bell"
                size={theme.icons.md}
                color={theme.colors.text.primary}
                onPress={() => featured(byId("header_notifications"))}
                accessibilityLabel="اعلانهای خدمات"
              />
              {data.unreadCount !== null && data.unreadCount > 0 ? (
                <View style={styles.badge}>
                  <AppText variant="captionSm" color="inverse" weight="bold">
                    {data.unreadCount}
                  </AppText>
                </View>
              ) : null}
            </View>
            <View style={styles.headerTitleWrap}>
              <AppText
                variant="headingLg"
                weight="bold"
                align="center"
                testID="service-hub-title"
              >
                خدمات و مراقبت
              </AppText>
              <AppText
                variant="captionMd"
                color="secondary"
                align="center"
                numberOfLines={2}
              >
                مرکز خدمات سلامت یارا؛ انجام کارهای مهم، ارتباط با متخصصان و مدیریت خدمات از یک نقطه.
              </AppText>
            </View>
            <View style={styles.headerActions}>
              <AppIcon
                name="ClipboardList"
                size={theme.icons.md}
                color={theme.colors.text.primary}
                onPress={() => featured(byId("header_pending"))}
                accessibilityLabel="درخواستهای نیازمند پیگیری"
              />
            </View>
          </View>
          <View style={styles.headerStatusRow}>
            <Chip
              label={prominentActive ? "Pro فعال" : "Pro"}
              variant={prominentActive ? "success" : "neutral"}
              size="sm"
            />
            <AppText variant="captionSm" color="secondary" align="right">
              {data.isPatient
                ? "وضعیت حساب از سرور خوانده میشود"
                : "این بخش با حساب بیمار در دسترس است"}
            </AppText>
          </View>
        </View>

        {isConnected === false ? (
          <View style={styles.offlineBanner}>
            <AppText variant="captionMd" color="secondary" align="center">
              آفلاین هستید؛ بخشهای آنلاین پس از اتصال در دسترساند.
            </AppText>
          </View>
        ) : null}

        {/* ── 2.2 Quick Actions ────────────────────────────────────────── */}
        <View
          style={styles.section}
          testID="service-hub-quick"
          onLayout={onSectionLayout("quick")}
        >
          <HubSectionTitle
            title="عملیات سریع"
            caption="مهمترین کارها، بر اساس وضعیت واقعی حساب شما"
          />
          {data.isLoading ? (
            <SkeletonBlock label="در حال دریافت عملیات سریع" />
          ) : (
            <View style={styles.tilesRow}>
              {topQuick.map((feature, index) => (
                <ServiceTile
                  key={feature.id}
                  feature={feature}
                  onPress={() => featured(feature)}
                  priority={index < 2}
                />
              ))}
            </View>
          )}
          <Button
            title="همهٔ خدمات"
            variant="outline"
            size="sm"
            leftIcon="LayoutGrid"
            onPress={() => scrollTo("all")}
            testID="service-hub-all-services-link"
          />
        </View>

        {/* ── 2.3 Recommendations ───────────────────────────────────────── */}
        {recs.visible ? (
          <View
            style={styles.section}
            testID="service-hub-recommendations"
            onLayout={onSectionLayout("recommendations")}
          >
            <HubSectionTitle
              title="پیشنهادهای شخصی"
              caption="مبتنی بر دادههای واقعی؛ بدون تشخیص پزشکی خودکار"
            />
            <Card variant="flat" padding="md" style={styles.recoCard}>
              <View style={styles.recoInlineHead}>
                <AppIcon
                  name="Sparkles"
                  size={theme.icons.md}
                  color={theme.colors.action.primary}
                />
                <StatusChip status="NOT_READY" />
              </View>
              <AppText variant="bodyMd" weight="semibold" align="right">
                موتور پیشنهاددهی هنوز فعال نشده است
              </AppText>
              <AppText variant="bodySm" color="secondary" align="right">
                تا زمان راهاندازی موتور، هیچ پیشنهاد درمانی، تبلیغاتی یا تکراری نمایش
                داده نمیشود. این بخش هیچ درخواستی به سرور ارسال نمیکند.
              </AppText>
              <View style={styles.rowButtons}>
                <Button
                  title="دیگر نمایش نده"
                  variant="ghost"
                  size="sm"
                  onPress={recs.dismiss}
                  testID="recommendations-dismiss"
                />
                <Button
                  title="بعداً"
                  variant="ghost"
                  size="sm"
                  onPress={recs.postpone}
                  testID="recommendations-postpone"
                />
              </View>
              <Button
                title={
                  recommendationsExpanded
                    ? "بستن ساختار پیشنهادها"
                    : "ساختار پیشنهادها"
                }
                variant="outline"
                size="sm"
                onPress={() => setRecommendationsExpanded((current) => !current)}
                testID="recommendations-structure-toggle"
              />
              {recommendationsExpanded
                ? recommendations.map((feature) => (
                    <ServiceRow
                      key={feature.id}
                      feature={feature}
                      testID={`reco-${feature.id}`}
                    />
                  ))
                : null}
            </Card>
          </View>
        ) : null}

        {/* ── 2.4 Specialist Services ────────────────────────────────────── */}
        <View
          style={styles.section}
          testID="service-hub-specialist"
          onLayout={onSectionLayout("specialist")}
        >
          <HubSectionTitle
            title="خدمات تخصصی"
            caption="پزشک و داروساز مستقل، با یک الگوی مشترک جستوجو/درخواست/پیگیری"
          />
          <View style={styles.specialistGrid}>
            <SpecialistCard
              title="داروساز"
              image={pharmacistImage}
              icon="Pill"
              status="READY"
              features={specialistPharmacist}
              onPress={featured}
              expanded={specialistExpanded}
              onToggle={() => setSpecialistExpanded((current) => !current)}
            />
            <SpecialistCard
              title="پزشک"
              image={doctorImage}
              icon="Stethoscope"
              status="BLOCKED"
              features={specialistDoctor}
              onPress={featured}
              expanded={specialistExpanded}
              onToggle={() => setSpecialistExpanded((current) => !current)}
            />
          </View>
          {specialistOther.length ? (
            <View style={styles.groupBlock}>
              {specialistOther.map((feature) => (
                <ServiceRow
                  key={feature.id}
                  feature={feature}
                  onPress={() => featured(feature)}
                  testID={`specialist-other-${feature.id}`}
                />
              ))}
            </View>
          ) : null}
        </View>

        {/* ── 2.5 YARA Pro ───────────────────────────────────────────────── */}
        <View
          style={styles.section}
          testID="service-hub-pro"
          onLayout={onSectionLayout("pro")}
        >
          <HubSectionTitle
            title="یارا پرو"
            caption="ارزش اشتراک فعلی، بدون خرید غیرواقعی"
          />
          {data.isLoading ? (
            <SkeletonBlock label="در حال دریافت وضعیت Pro" />
          ) : data.isError ? (
            <ErrorBlock
              message="دریافت وضعیت اشتراک ناموفق بود"
              onRetry={data.refetchAll}
            />
          ) : (
            <Card variant="flat" padding="md" style={styles.proCard}>
              <View style={styles.proHead}>
                <AppText variant="labelLg" weight="bold" align="right">
                  {prominentActive
                    ? "اشتراک Pro فعال است"
                    : prominentExpired
                      ? "اشتراک نیازمند بررسی است"
                      : "اشتراک Pro فعالی اعلام نشده است"}
                </AppText>
                <StatusChip
                  status={prominentActive ? "READY" : "PARTIALLY_READY"}
                />
              </View>
              <AppText variant="bodySm" color="secondary" align="right">
                {prominentActive
                  ? "بهجای پیشنهاد خرید مجدد، وضعیت و سهمیهٔ واقعی شما نمایش داده میشود."
                  : "قیمت و مدت پلنها هنوز تعیین نشدهاند؛ هیچ پرداختی انجام نمیشود."}
              </AppText>
              <View style={styles.proRows}>
                <AppText variant="captionMd" color="secondary" align="right">
                  {`طرح: ${subscription?.plan_key ?? "اعلام نشده"}`}
                </AppText>
                <AppText variant="captionMd" color="secondary" align="right">
                  {`پایان دوره: ${endDate ?? "اعلام نشده"}`}
                </AppText>
                <QuotaBar
                  label="سهمیهٔ استفادهشده"
                  used={quotaUsed}
                  total={quotaTotal}
                />
                <AppText variant="captionMd" color="secondary" align="right">
                  {`سهمیهٔ باقیمانده: ${quotaRemaining ?? "اعلام نشده"}`}
                </AppText>
              </View>
              <Button
                title={prominentActive ? "مدیریت اشتراک" : "مشاهدهٔ پلنها و وضعیت"}
                variant="outline"
                size="sm"
                fullWidth
                onPress={() => featured(byId("pro_manage"))}
                testID="service-hub-pro-cta"
              />
              <View style={styles.groupBlock}>
                {proFeatures
                  .filter((feature) =>
                    ["pro_purchase_cta", "pro_renew_cta", "pro_manage"].includes(
                      feature.id,
                    ),
                  )
                  .map((feature) => (
                    <ServiceRow
                      key={feature.id}
                      feature={feature}
                      onPress={() => featured(feature)}
                      testID={`pro-${feature.id}`}
                    />
                  ))}
              </View>
            </Card>
          )}
        </View>

        {/* ── 2.7 My Activity ───────────────────────────────────────────── */}
        <View
          style={styles.section}
          testID="service-hub-activity"
          onLayout={onSectionLayout("activity")}
        >
          <HubSectionTitle
            title="فعالیت من"
            caption="درخواستها، گفتگوها و موارد ذخیرهشدهٔ واقعی"
          />
          {data.isLoading ? (
            <SkeletonBlock label="در حال دریافت فعالیتها" />
          ) : data.isError ? (
            <ErrorBlock
              message="دریافت فعالیتها ناموفق بود"
              onRetry={data.refetchAll}
            />
          ) : (
            <>
              <View style={styles.metricsRow}>
                <MetricPill label="در انتظار" value={data.pendingCases} />
                <MetricPill label="تکمیلشده" value={data.completedCases} />
                <MetricPill label="لغوشده" value={data.cancelledCases} />
                <MetricPill label="تیکتها" value={data.ticketCount} />
                <MetricPill label="ذخیرهشده" value={data.savedCount} />
              </View>
              {(data.pendingCases ?? 0) === 0 &&
              (data.ticketCount ?? 0) === 0 &&
              (data.savedCount ?? 0) === 0 ? (
                <EmptyBlock
                  icon="Inbox"
                  title="هنوز گفتگو، درخواست یا مورد ذخیرهشدهٔ فعالی ندارید"
                  message="با ثبت یک پرسش مشاوره شروع کنید؛ وضعیتها پس از پاسخ سرور نمایش داده میشوند."
                  actionLabel="درخواست مشاوره"
                  onAction={() => featured(byId("quick_pharmacist_consultation"))}
                />
              ) : (
                <Button
                  title="مشاهدهٔ پروندهها"
                  variant="outline"
                  size="sm"
                  onPress={() => featured(byId("quick_track_requests"))}
                  testID="activity-open-cases"
                />
              )}
            </>
          )}
          <View style={styles.groupBlock}>
            {activityRows.map((feature) => (
              <ServiceRow
                key={feature.id}
                feature={feature}
                onPress={() => featured(feature)}
                testID={`activity-${feature.id}`}
              />
            ))}
          </View>
        </View>

        {/* ── 2.6 All Services ───────────────────────────────────────────── */}
        <View
          style={styles.section}
          testID="service-hub-all"
          onLayout={onSectionLayout("all")}
        >
          <HubSectionTitle
            title="همهٔ خدمات"
            caption="هیچ قابلیتی از ساختار صفحه حذف نشده است؛ نمایش تدریجی"
          />
          <SearchField
            value=""
            onChangeText={() => undefined}
            editable={false}
            placeholder="جستوجوی هوشمند خدمات (غیرفعال)"
            containerStyle={styles.searchDisabled}
            accessibilityLabel="جستوجوی هوشمند خدمات، غیرفعال"
          />
          <AppText variant="captionSm" color="tertiary" align="right">
            جستوجو پس از راهاندازی موتور Search و فهرست متخصصان فعال میشود.
          </AppText>
          <View style={styles.groupBlock}>
            {visibleAllItems.map((feature) => (
              <ServiceRow
                key={feature.id}
                feature={feature}
                onPress={() => featured(feature)}
                testID={`all-${feature.id}`}
              />
            ))}
          </View>
          <Button
            title={allExpanded ? "نمایش کمتر" : "نمایش همهٔ خدمات"}
            variant="outline"
            size="sm"
            onPress={() => setAllExpanded((current) => !current)}
            testID="service-hub-all-services-toggle"
          />
        </View>

        {/* ── 2.8 Health Store ───────────────────────────────────────────── */}
        <View
          style={styles.section}
          testID="service-hub-store"
          onLayout={onSectionLayout("store")}
        >
          <HubSectionTitle
            title="فروشگاه سلامت"
            caption="مسیر قابل توسعه؛ وضعیت واقعی «به زودی»"
          />
          <EmptyBlock
            icon="ShoppingBag"
            title="فروشگاه هنوز راهاندازی نشده است"
            message="دستهبندیها، محصولات، سبد خرید و پیگیری سفارش پس از پیادهسازی واقعی در همین بخش فعال میشوند."
          />
          <Button
            title={storeExpanded ? "بستن ساختار فروشگاه" : "ساختار فروشگاه"}
            variant="outline"
            size="sm"
            onPress={() => setStoreExpanded((current) => !current)}
            testID="store-structure-toggle"
          />
          {storeExpanded ? (
            <View style={styles.groupBlock}>
              {storeRows.map((feature) => (
                <ServiceRow
                  key={feature.id}
                  feature={feature}
                  onPress={() => featured(feature)}
                  testID={`store-${feature.id}`}
                />
              ))}
            </View>
          ) : null}
        </View>

        {/* ── 2.9 Care Circle ───────────────────────────────────────────── */}
        <View
          style={styles.section}
          testID="service-hub-care"
          onLayout={onSectionLayout("care")}
        >
          <HubSectionTitle
            title="خانواده و مراقبت"
            caption="حریم خصوصی، رضایت و سطح دسترسی اعضا رعایت میشود"
          />
          <View style={styles.groupBlock}>
            {careRows.slice(0, careExpanded ? careRows.length : 3).map(
              (feature) => (
                <ServiceRow
                  key={feature.id}
                  feature={feature}
                  onPress={() => featured(feature)}
                  testID={`care-${feature.id}`}
                />
              ),
            )}
          </View>
          <Button
            title={careExpanded ? "نمایش کمتر" : "همهٔ خدمات مراقبتی"}
            variant="outline"
            size="sm"
            onPress={() => setCareExpanded((current) => !current)}
            testID="care-toggle"
          />
        </View>

        {/* ── Phase 3 — future-ready ────────────────────────────────────── */}
        <View
          style={styles.section}
          testID="service-hub-future"
          onLayout={onSectionLayout("future")}
        >
          <HubSectionTitle
            title="قابلیتهای تکمیلی و آینده"
            caption="همگی معماری دارند؛ آمادهنبودن دلیل حذف نشدن نیست"
          />
          <View style={styles.groupBlock}>
            {futureRows
              .slice(0, futureExpanded ? futureRows.length : 5)
              .map((feature) => (
                <ServiceRow
                  key={feature.id}
                  feature={feature}
                  onPress={() => featured(feature)}
                  testID={`future-${feature.id}`}
                />
              ))}
          </View>
          <Button
            title={futureExpanded ? "نمایش کمتر" : "نمایش همهٔ قابلیتهای آینده"}
            variant="outline"
            size="sm"
            onPress={() => setFutureExpanded((current) => !current)}
            testID="future-toggle"
          />
          <AppText
            variant="captionSm"
            color="tertiary"
            align="right"
            style={styles.footerNote}
          >
            {`مجموع ${SERVICE_HUB_FEATURES.length} قابلیت در رجیستری؛ ${READINESS_LABELS.NOT_READY} / ${READINESS_LABELS.BLOCKED} / ${READINESS_LABELS.COMING_SOON} غیرقابلیکلیکاند.`}
          </AppText>
        </View>
      </ScrollView>
    </Screen>
  );
}

/** Shared specialist UX pattern: search / profile / request / follow-up. */
function SpecialistCard({
  title,
  image,
  icon,
  status,
  features,
  onPress,
  expanded,
  onToggle,
}: {
  title: string;
  image: ImageSourcePropType;
  icon: "Pill" | "Stethoscope";
  status: "READY" | "BLOCKED";
  features: readonly ServiceFeature[];
  onPress: (feature: ServiceFeature) => void;
  expanded: boolean;
  onToggle: () => void;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const shown = expanded ? features : features.slice(0, SPECIALIST_PREVIEW);
  return (
    <Card variant="flat" padding="md" style={styles.specialistCard}>
      <Image
        source={image}
        resizeMode="cover"
        style={styles.specialistImage}
        accessibilityIgnoresInvertColors
      />
      <View style={styles.specialistHead}>
        <AppIcon
          name={icon}
          size={theme.icons.lg}
          color={theme.colors.action.primary}
        />
        <AppText variant="labelLg" weight="bold" align="right">
          {title}
        </AppText>
        <StatusChip status={status} />
      </View>
      {shown.map((feature) => (
        <ServiceRow
          key={feature.id}
          feature={feature}
          onPress={() => onPress(feature)}
          testID={`specialist-${feature.id}`}
        />
      ))}
      <Button
        title={expanded ? "نمایش کمتر" : "همهٔ خدمات"}
        variant="ghost"
        size="sm"
        onPress={onToggle}
        testID={`specialist-toggle-${title}`}
      />
    </Card>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    content: {
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing["6xl"] + theme.spacing.lg,
      gap: theme.spacing.xl,
    },
    header: {
      gap: theme.spacing.sm,
      paddingBottom: theme.spacing.sm,
    },
    headerTop: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.sm,
    },
    headerActions: {
      width: theme.accessibility.touchTarget,
      alignItems: "center",
      justifyContent: "center",
    },
    headerTitleWrap: {
      flex: 1,
      gap: theme.spacing.xxs,
    },
    headerStatusRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.sm,
    },
    badge: {
      position: "absolute",
      top: 0,
      right: 0,
      minWidth: theme.spacing.lg,
      height: theme.spacing.lg,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.status.error,
      alignItems: "center",
      justifyContent: "center",
    },
    offlineBanner: {
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.lg,
      backgroundColor: theme.colors.status.warningSoft,
    },
    section: {
      gap: theme.spacing.sm,
    },
    tilesRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      justifyContent: "space-between",
      gap: theme.spacing.md,
    },
    recoCard: {
      gap: theme.spacing.sm,
    },
    recoInlineHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    rowButtons: {
      flexDirection: "row-reverse",
      gap: theme.spacing.sm,
    },
    specialistGrid: {
      gap: theme.spacing.md,
    },
    specialistCard: {
      gap: theme.spacing.sm,
      overflow: "hidden",
    },
    specialistImage: {
      width: "100%",
      height: theme.spacing["6xl"] + theme.spacing.xxxl,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background.tinted,
    },
    specialistHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.sm,
    },
    proCard: {
      gap: theme.spacing.sm,
    },
    proHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.sm,
    },
    proRows: {
      gap: theme.spacing.xs,
    },
    metricsRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: theme.spacing.sm,
    },
    groupBlock: {
      gap: theme.spacing.xs,
    },
    searchDisabled: {
      opacity: theme.motion.pressed.opacity,
    },
    footerNote: {
      marginTop: theme.spacing.sm,
    },
  });
}
