/** Services tab: action first, seven deliberate sections, no fabricated services. */
import React, { useMemo, useState } from "react";
import {
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";

import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Chip } from "@/src/components/ui/Chip";
import { ProfileEntryRow } from "@/src/features/account/components/ProfileEntryRow";
import { ProfileGroup } from "@/src/features/account/components/ProfileGroup";
import { formatJalaliDayFa } from "@/src/shared/calendar/jalaliDate";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import { SERVICE_HUB_FEATURES } from "../catalog/serviceHubCatalog";
import {
  ErrorBlock,
  HubSectionTitle,
  QuotaBar,
  ServiceRow,
  SkeletonBlock,
} from "../components/ServiceHubUI";
import type { useRecommendationPrefs } from "../hooks/useRecommendationPrefs";
import type { ServiceHubData } from "../hooks/useServiceHubData";
import type { useServiceHubNavigation } from "../hooks/useServiceHubNavigation";
import {
  HUB_QUICK_ACTIONS,
  HUB_SUGGESTIONS,
  hubFeature,
  selectResumeCase,
} from "../utils/serviceHubPresentation";

const doctorImage = require("../../../../assets/images/support-doctor.png");
const pharmacistImage = require("../../../../assets/images/support-pharmacist.png");

type Props = {
  data: ServiceHubData;
  navigation: ReturnType<typeof useServiceHubNavigation>;
  recommendations: ReturnType<typeof useRecommendationPrefs>;
  isConnected: boolean | null;
};

/** Pure screen surface: production hooks stay in ServiceHubScreen. */
export function ServiceHubView({
  data,
  navigation,
  recommendations: recs,
  isConnected,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const { width } = useWindowDimensions();
  const suggestionWidth = Math.min(width, theme.layout.contentMaxWidth) * 0.7;
  const { scrollRef, onSectionLayout, scrollTo, open } = navigation;
  const [allExpanded, setAllExpanded] = useState(false);
  const resume = useMemo(() => selectResumeCase(data.cases), [data.cases]);
  const subscription = data.subscription?.subscription;
  const active = subscription
    ? subscription.status === "active"
    : (data.entitlements?.pro_quota ?? 0) > 0;
  const endDate = formatJalaliDayFa(subscription?.ends_at ?? null);
  const openFeature = (id: string) => open(hubFeature(id));

  return (
    <Screen contentPadding={0} edges={["top", "left", "right"]}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={data.isRefreshing}
            onRefresh={data.refetchAll}
            tintColor={theme.colors.action.primary}
            colors={[theme.colors.action.primary]}
          />
        }
      >
        <View style={styles.header} testID="service-hub-header">
          <View style={styles.heading}>
            <AppText
              variant="headingLg"
              weight="bold"
              align="right"
              testID="service-hub-title"
            >
              خدمات
            </AppText>
            <AppText variant="bodySm" color="secondary" align="right">
              برای حال بهتر، کنار شما هستیم
            </AppText>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              data.unreadCount
                ? `اعلان‌های خدمات، ${data.unreadCount} پیام خوانده‌نشده`
                : "اعلان‌های خدمات"
            }
            onPress={() => openFeature("header_notifications")}
            style={({ pressed }) => [
              styles.headerButton,
              pressed && styles.pressed,
            ]}
          >
            <AppIcon
              name="Bell"
              size={theme.icons.md}
              color={theme.colors.text.primary}
            />
            {(data.unreadCount ?? 0) > 0 ? (
              <View style={styles.unreadDot} />
            ) : null}
          </Pressable>
        </View>

        {isConnected === false ? (
          <View style={styles.notice} accessibilityRole="alert">
            <AppText variant="captionMd" color="secondary" align="right">
              آفلاین هستید؛ اطلاعات قبلی نمایش داده می‌شود. ادامهٔ خدمات آنلاین
              به اتصال نیاز دارد.
            </AppText>
          </View>
        ) : null}

        {/* 1 — One next step, before every discovery surface. */}
        <View testID="service-hub-resume" onLayout={onSectionLayout("resume")}>
          {data.isCasesLoading ? (
            <SkeletonBlock label="در حال دریافت کارهای در جریان" />
          ) : data.isCasesError ? (
            <ErrorBlock
              message="دریافت کارهای در جریان ممکن نشد."
              onRetry={data.refetchAll}
            />
          ) : (
            <View style={styles.resumeCard}>
              <View style={styles.row}>
                <View style={styles.resumeIcon}>
                  <AppIcon
                    name={resume ? "MessagesSquare" : "HeartHandshake"}
                    size={theme.icons.lg}
                    color={theme.colors.health.strong}
                  />
                </View>
                <View style={styles.flex}>
                  <AppText variant="captionSm" color="secondary" align="right">
                    {resume ? "در جریان" : "همراه سلامت شما"}
                  </AppText>
                  <AppText variant="headingSm" weight="bold" align="right">
                    {resume?.title ?? "از اینجا شروع کنیم"}
                  </AppText>
                </View>
              </View>
              <AppText variant="bodySm" color="secondary" align="right">
                {resume?.caption ??
                  "درخواست بازی برای ادامه ندارید؛ هر وقت نیاز داشتید، یارا کنار شماست."}
              </AppText>
              <View style={styles.resumeFooter}>
                <Button
                  title={resume?.cta ?? "شروع مشاوره"}
                  size="sm"
                  onPress={() =>
                    resume
                      ? open(resume.feature)
                      : openFeature("pharmacist_new_request")
                  }
                  testID="service-hub-resume-cta"
                />
                {resume && (data.pendingCases ?? 0) > 1 ? (
                  <Button
                    title="همهٔ درخواست‌ها"
                    variant="ghost"
                    size="sm"
                    onPress={() => openFeature("quick_track_requests")}
                  />
                ) : null}
              </View>
            </View>
          )}
        </View>

        {/* 2 — Six compact, stable-position actions: icon + label only. */}
        <View
          style={styles.section}
          testID="service-hub-quick"
          onLayout={onSectionLayout("quick")}
        >
          <View style={styles.sectionHeading}>
            <HubSectionTitle title="دسترسی سریع" />
            <Button
              title="همهٔ خدمات"
              variant="ghost"
              size="sm"
              testID="service-hub-all-services-link"
              onPress={() => {
                setAllExpanded(true);
                scrollTo("activity");
              }}
            />
          </View>
          <View style={styles.quickGrid}>
            {HUB_QUICK_ACTIONS.map(({ id, label }) => {
              const feature = hubFeature(id);
              return (
                <Pressable
                  key={id}
                  testID={`tile-${id}`}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  accessibilityHint={[feature.description, feature.reason]
                    .filter(Boolean)
                    .join(" ")}
                  style={({ pressed }) => [
                    styles.quickTile,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => open(feature)}
                >
                  <View style={styles.quickIcon}>
                    <AppIcon
                      name={feature.icon}
                      size={theme.icons.lg}
                      color={theme.colors.action.primary}
                    />
                  </View>
                  <AppText variant="captionMd" weight="medium" align="center">
                    {label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* 3 — Equal-width specialist doors, not two long feature inventories. */}
        <View
          style={styles.section}
          testID="service-hub-specialist"
          onLayout={onSectionLayout("specialist")}
        >
          <HubSectionTitle
            title="ارتباط با متخصص"
            caption="یک قدم نزدیک‌تر به مراقبت بهتر"
          />
          <View style={styles.specialists}>
            <View
              style={[styles.specialistCard, styles.doctorCard]}
              testID="service-hub-doctor"
              accessibilityLabel="ارتباط با پزشک؛ به‌زودی"
              accessibilityState={{ disabled: true }}
            >
              <Image
                source={doctorImage}
                style={styles.portrait}
                resizeMode="contain"
                accessible={false}
              />
              <AppText variant="bodyMd" weight="bold" align="right">
                ارتباط با پزشک
              </AppText>
              <AppText variant="captionMd" color="secondary" align="right">
                مشاوره و پیگیری درمان
              </AppText>
              <Chip label="به‌زودی" size="sm" variant="neutral" />
            </View>
            <Pressable
              testID="service-hub-pharmacist"
              accessibilityRole="button"
              accessibilityLabel="ارتباط با داروساز، شروع مشاورهٔ دارویی"
              style={({ pressed }) => [
                styles.specialistCard,
                pressed && styles.pressed,
              ]}
              onPress={() => openFeature("pharmacist_new_request")}
            >
              <Image
                source={pharmacistImage}
                style={styles.portrait}
                resizeMode="contain"
                accessible={false}
              />
              <AppText variant="bodyMd" weight="bold" align="right">
                ارتباط با داروساز
              </AppText>
              <AppText variant="captionMd" color="secondary" align="right">
                پرسش و راهنمایی دارویی
              </AppText>
              <View style={styles.row}>
                <AppText
                  variant="labelSm"
                  style={{ color: theme.colors.action.primary }}
                >
                  شروع مشاوره
                </AppText>
                <AppIcon
                  name="ArrowLeft"
                  size={theme.icons.sm}
                  color={theme.colors.action.primary}
                />
              </View>
            </Pressable>
          </View>
        </View>

        {/* 4 — Instagram-like discovery rail. No fabricated discounts or providers. */}
        <View
          style={styles.section}
          testID="service-hub-recommendations"
          onLayout={onSectionLayout("recommendations")}
        >
          <HubSectionTitle
            title="پیشنهاد ویژه"
            caption="منتخب خدمات یارا؛ برای کشف راه‌های مراقبت"
          />
          {recs.visible ? (
            <>
              <FlatList
                testID="service-hub-suggestions-rail"
                horizontal
                inverted
                data={HUB_SUGGESTIONS}
                keyExtractor={(item) => item.id}
                showsHorizontalScrollIndicator={false}
                snapToInterval={suggestionWidth + theme.spacing.md}
                decelerationRate="fast"
                contentContainerStyle={styles.rail}
                ItemSeparatorComponent={() => (
                  <View style={{ width: theme.spacing.md }} />
                )}
                renderItem={({ item }) => (
                  <Pressable
                    testID={`suggestion-${item.id}`}
                    accessibilityRole="button"
                    accessibilityLabel={`${item.title}. ${item.caption}`}
                    onPress={() => openFeature(item.id)}
                    style={({ pressed }) => [
                      styles.suggestionCard,
                      { width: suggestionWidth },
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={styles.suggestionArt}>
                      <AppIcon
                        name={item.icon}
                        size={theme.icons.xl}
                        color={theme.colors.health.strong}
                      />
                    </View>
                    <AppText
                      variant="captionSm"
                      color="secondary"
                      align="right"
                    >
                      {item.tag}
                    </AppText>
                    <AppText variant="headingSm" weight="bold" align="right">
                      {item.title}
                    </AppText>
                    <AppText variant="bodySm" color="secondary" align="right">
                      {item.caption}
                    </AppText>
                    <View style={styles.row}>
                      <AppText
                        variant="labelSm"
                        style={{ color: theme.colors.action.primary }}
                      >
                        بیشتر ببینید
                      </AppText>
                      <AppIcon
                        name="ArrowLeft"
                        size={theme.icons.sm}
                        color={theme.colors.action.primary}
                      />
                    </View>
                  </Pressable>
                )}
              />
              <View style={styles.preferenceRow}>
                <Button
                  title="فعلاً نه"
                  variant="ghost"
                  size="sm"
                  onPress={recs.postpone}
                  testID="recommendations-postpone"
                />
                <Button
                  title="نمایش نده"
                  variant="ghost"
                  size="sm"
                  onPress={recs.dismiss}
                  testID="recommendations-dismiss"
                />
              </View>
            </>
          ) : (
            <AppText variant="captionMd" color="tertiary" align="right">
              پیشنهادها طبق انتخاب شما پنهان شده‌اند.
            </AppText>
          )}
        </View>

        {/* 5 — A dedicated membership surface, separate from advertisements. */}
        <View
          style={styles.proCard}
          testID="service-hub-pro"
          onLayout={onSectionLayout("pro")}
        >
          <View style={styles.row}>
            <View style={styles.quickIcon}>
              <AppIcon
                name="Crown"
                size={theme.icons.lg}
                color={theme.colors.health.strong}
              />
            </View>
            <View style={styles.flex}>
              <AppText variant="headingSm" weight="bold" align="right">
                یارا پرو
              </AppText>
              <AppText variant="captionMd" color="secondary" align="right">
                مراقبت پیوسته، همراهی بیشتر
              </AppText>
            </View>
            {active ? <Chip label="فعال" variant="success" size="sm" /> : null}
          </View>
          {data.isLoading ? (
            <SkeletonBlock label="در حال دریافت وضعیت اشتراک" />
          ) : data.isError ? (
            <ErrorBlock
              message="وضعیت اشتراک کامل دریافت نشد."
              onRetry={data.refetchAll}
            />
          ) : active ? (
            <>
              <QuotaBar
                label="سهمیهٔ استفاده‌شده"
                used={subscription?.quota_used ?? null}
                total={subscription?.quota_total ?? null}
              />
              <AppText
                variant="captionMd"
                color="secondary"
                align="right"
              >{`سهمیهٔ باقی‌مانده: ${subscription?.quota_remaining ?? data.entitlements?.pro_quota ?? "—"}${endDate ? ` · پایان اشتراک: ${endDate}` : ""}`}</AppText>
            </>
          ) : (
            <AppText variant="bodySm" color="secondary" align="right">
              با امکانات و شرایط عضویت یارا پرو آشنا شوید. خرید و تمدید پرداختی
              هنوز فعال نیست.
            </AppText>
          )}
          <Button
            title={active ? "مدیریت اشتراک" : "آشنایی با یارا پرو"}
            variant="outline"
            size="sm"
            onPress={() => openFeature(active ? "pro_manage" : "pro_benefits")}
            testID="service-hub-pro-cta"
          />
        </View>

        {/* 6 — Reserved ad inventory, not a pretend live campaign. */}
        <View
          style={styles.adCard}
          testID="service-hub-advertisement"
          accessibilityLabel="جایگاه تبلیغات؛ در حال حاضر تبلیغی برای نمایش وجود ندارد"
        >
          <View style={styles.adLabel}>
            <AppIcon
              name="Megaphone"
              size={theme.icons.sm}
              color={theme.colors.text.tertiary}
            />
            <AppText variant="captionSm" color="tertiary">
              تبلیغات
            </AppText>
          </View>
          <AppText variant="bodyMd" weight="medium" align="center">
            فضایی برای معرفی همراهان سلامت
          </AppText>
          <AppText variant="captionMd" color="tertiary" align="center">
            در حال حاضر تبلیغی برای نمایش وجود ندارد.
          </AppText>
        </View>

        {/* 7 — The very same group and compact row components as Profile. */}
        <View
          style={styles.section}
          testID="service-hub-activity"
          onLayout={onSectionLayout("activity")}
        >
          <ProfileGroup title="خدمات من" testID="service-hub-personal-group">
            <ProfileEntryRow
              compact
              icon="MessagesSquare"
              title="مشاوره‌ها و گفت‌وگوهای من"
              onPress={() => openFeature("activity_consultation_history")}
            />
            <ProfileEntryRow
              compact
              icon="ClipboardList"
              title="درخواست‌ها و پیگیری‌ها"
              onPress={() => openFeature("activity_submitted")}
            />
            <ProfileEntryRow
              compact
              icon="Bookmark"
              title="علاقه‌مندی‌ها"
              onPress={() => openFeature("activity_favorites")}
              accessibilityHint="مشاهدهٔ مقاله‌های ذخیره‌شده"
            />
            <ProfileEntryRow
              compact
              icon="Wallet"
              title="کیف پول و اعتبارها"
              onPress={() => openFeature("quick_wallet")}
            />
          </ProfileGroup>
          <ProfileGroup title="همراهی و پشتیبانی">
            <ProfileEntryRow
              compact
              icon="HeartHandshake"
              title="شبکهٔ مراقبت"
              onPress={() => openFeature("care_family_access")}
            />
            <ProfileEntryRow
              compact
              icon="LifeBuoy"
              title="مرکز کمک و ارتباط"
              onPress={() => openFeature("quick_help_center")}
            />
          </ProfileGroup>
          <Button
            title={allExpanded ? "بستن فهرست خدمات" : "مشاهدهٔ همهٔ خدمات"}
            variant="ghost"
            size="sm"
            testID="service-hub-all-services-toggle"
            onPress={() => setAllExpanded((value) => !value)}
          />
          {allExpanded ? (
            <View testID="service-hub-all" onLayout={onSectionLayout("all")}>
              <HubSectionTitle
                title="همهٔ خدمات"
                caption="وضعیت دسترسی هر خدمت مشخص شده است."
              />
              {SERVICE_HUB_FEATURES.map((feature) => (
                <ServiceRow
                  key={feature.id}
                  feature={feature}
                  onPress={() => open(feature)}
                  testID={`all-${feature.id}`}
                />
              ))}
            </View>
          ) : null}
        </View>
      </ScrollView>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    content: {
      padding: theme.spacing.lg,
      paddingBottom: theme.layout.tabBar.height + theme.spacing["6xl"],
      gap: theme.spacing.xxl,
    },
    header: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.md,
    },
    heading: { flex: 1, gap: theme.spacing.xs },
    headerButton: {
      width: theme.accessibility.touchTarget,
      height: theme.accessibility.touchTarget,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: theme.radius.pill,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
    },
    unreadDot: {
      position: "absolute",
      top: theme.spacing.sm,
      right: theme.spacing.sm,
      width: theme.spacing.sm,
      height: theme.spacing.sm,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.status.error,
    },
    flex: { flex: 1, gap: theme.spacing.xs },
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    notice: {
      padding: theme.spacing.md,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background.tinted,
    },
    resumeCard: {
      padding: theme.spacing.lg,
      gap: theme.spacing.md,
      borderRadius: theme.radius.xl,
      backgroundColor: theme.colors.health.surface,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.action.primarySoft,
    },
    resumeIcon: {
      width: theme.spacing["5xl"],
      height: theme.spacing["5xl"],
      alignItems: "center",
      justifyContent: "center",
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.background.surface,
    },
    resumeFooter: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    section: { gap: theme.spacing.md },
    sectionHeading: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    quickGrid: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      justifyContent: "space-between",
      rowGap: theme.spacing.md,
    },
    quickTile: {
      width: "31%",
      minHeight: theme.spacing["6xl"] + theme.spacing.xxxl,
      padding: theme.spacing.sm,
      gap: theme.spacing.sm,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: theme.radius.lg,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
    },
    quickIcon: {
      width: theme.spacing["5xl"],
      height: theme.spacing["5xl"],
      borderRadius: theme.radius.lg,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.action.primaryFaint,
    },
    specialists: {
      flexDirection: "row-reverse",
      gap: theme.spacing.md,
      alignItems: "stretch",
    },
    specialistCard: {
      flex: 1,
      minWidth: 0,
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
      alignItems: "flex-end",
      borderRadius: theme.radius.xl,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
    },
    doctorCard: { backgroundColor: theme.colors.background.tinted },
    portrait: {
      width: "100%",
      height: theme.spacing["6xl"] + theme.spacing.xxxl,
      alignSelf: "center",
    },
    rail: { paddingVertical: theme.spacing.xs },
    suggestionCard: {
      padding: theme.spacing.lg,
      gap: theme.spacing.sm,
      borderRadius: theme.radius.xl,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
    },
    suggestionArt: {
      height: theme.spacing["6xl"] + theme.spacing.xxl,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.health.surface,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: theme.spacing.xs,
    },
    preferenceRow: { flexDirection: "row-reverse", justifyContent: "flex-end" },
    proCard: {
      padding: theme.spacing.lg,
      borderRadius: theme.radius.xl,
      gap: theme.spacing.lg,
      backgroundColor: theme.colors.health.surface,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.action.primarySoft,
    },
    adCard: {
      padding: theme.spacing.xl,
      gap: theme.spacing.sm,
      borderRadius: theme.radius.lg,
      borderWidth: theme.borders.thin,
      borderStyle: "dashed",
      borderColor: theme.colors.border.primary,
      backgroundColor: theme.colors.background.tinted,
    },
    adLabel: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.xs,
      marginBottom: theme.spacing.sm,
    },
    pressed: { opacity: theme.motion.pressed.opacity },
  });
}
