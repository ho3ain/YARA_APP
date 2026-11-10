/** Services tab: action first, seven deliberate sections, no fabricated services. */
import React, { useId, useMemo, useState } from "react";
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

import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { ServicesHeader } from "../components/ServicesHeader";

import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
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
  isConnected: boolean | null;
};

/** Pure screen surface: production hooks stay in ServiceHubScreen. */
export function ServiceHubView({ data, navigation, isConnected }: Props) {
  const theme = useAppTheme();
  const resumeGradientId = `services-resume-${useId().replace(/:/g, "")}`;
  const resumeInk = theme.colors.header.secondary.foreground;
  const proInk = theme.colors.accent.onSurface;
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
    <Screen
      contentPadding={0}
      edges={["top", "left", "right"]}
      topInsetColor={theme.colors.header.secondary.from}
      statusBarStyle="light-content"
    >
      <ServicesHeader
        unreadCount={data.unreadCount}
        onProfile={() => openFeature("header_profile")}
        onWallet={() => openFeature("quick_wallet")}
        onNotifications={() => openFeature("header_notifications")}
      />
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
            <Pressable
              style={({ pressed }) => [
                styles.resumeCard,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`${resume?.title ?? "از اینجا شروع کنیم"}. ادامه`}
              accessibilityHint={
                resume?.caption ?? "شروع یک مشاورهٔ جدید با داروساز"
              }
              onPress={() =>
                resume
                  ? open(resume.feature)
                  : openFeature("pharmacist_new_request")
              }
              testID="service-hub-resume-cta"
            >
              <Svg
                style={StyleSheet.absoluteFill}
                width="100%"
                height="100%"
                pointerEvents="none"
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              >
                <Defs>
                  <LinearGradient
                    id={resumeGradientId}
                    x1="1"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <Stop
                      offset="0"
                      stopColor={theme.colors.header.secondary.from}
                    />
                    <Stop
                      offset="1"
                      stopColor={theme.colors.header.secondary.to}
                    />
                  </LinearGradient>
                </Defs>
                <Rect
                  width="100%"
                  height="100%"
                  fill={`url(#${resumeGradientId})`}
                />
              </Svg>
              <View
                style={styles.resumeGlyph}
                testID="service-hub-resume-icon"
                accessible={false}
              >
                <AppIcon
                  name={resume ? "MessagesSquare" : "HeartHandshake"}
                  size={theme.icons.lg}
                  color={resumeInk}
                />
              </View>
              <View style={styles.flex}>
                <AppText
                  variant="bodyMd"
                  weight="bold"
                  align="right"
                  style={{ color: resumeInk }}
                >
                  {resume?.title ?? "از اینجا شروع کنیم"}
                </AppText>
                <AppText
                  variant="captionMd"
                  align="right"
                  style={{ color: resumeInk }}
                >
                  {resume?.caption ??
                    "پرسش دارویی دارید؟ با داروساز مطرح کنید."}
                </AppText>
              </View>
              <View style={styles.resumeLink} accessible={false}>
                <AppText variant="labelSm" style={{ color: resumeInk }}>
                  ادامه
                </AppText>
                <AppIcon
                  name="ChevronLeft"
                  size={theme.icons.sm}
                  color={resumeInk}
                />
              </View>
            </Pressable>
          )}
        </View>

        {/* 2 — Six compact, stable-position actions: icon + label only. */}
        <View
          style={styles.section}
          testID="service-hub-quick"
          onLayout={onSectionLayout("quick")}
        >
          <HubSectionTitle title="دسترسی سریع" />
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
          <Pressable
            testID="service-hub-all-services-link"
            accessibilityRole="button"
            accessibilityLabel="همهٔ خدمات"
            style={({ pressed }) => [
              styles.allServicesLink,
              pressed && styles.pressed,
            ]}
            onPress={() => {
              setAllExpanded(true);
              scrollTo("activity");
            }}
          >
            <AppText variant="labelSm" color="secondary">
              همهٔ خدمات
            </AppText>
            <AppIcon
              name="ChevronLeft"
              size={theme.icons.sm}
              color={theme.colors.text.secondary}
            />
          </Pressable>
        </View>

        {/* 3 — Equal-width specialist doors, not two long feature inventories. */}
        <View
          style={styles.section}
          testID="service-hub-specialist"
          onLayout={onSectionLayout("specialist")}
        >
          <HubSectionTitle title="ارتباط با متخصص" />
          <View style={styles.specialists}>
            <Pressable
              style={({ pressed }) => [
                styles.specialistCard,
                pressed && styles.pressed,
              ]}
              testID="service-hub-doctor"
              accessibilityRole="button"
              accessibilityLabel="مشاهدهٔ پزشکان و پروفایل حرفه‌ای"
              onPress={() => openFeature("doctor_directory")}
            >
              <Image
                source={doctorImage}
                style={styles.portrait}
                resizeMode="contain"
                accessible={false}
              />
              <AppText variant="bodyMd" weight="bold" align="right">
                پزشکان یارا
              </AppText>
              <AppText variant="captionMd" color="secondary" align="right">
                معرفی و سوابق حرفه‌ای
              </AppText>
              <View style={styles.inlineLink}>
                <AppText
                  variant="labelSm"
                  style={{ color: theme.colors.health.primary }}
                >
                  مشاهدهٔ پزشکان
                </AppText>
                <AppIcon
                  name="ChevronLeft"
                  size={theme.icons.sm}
                  color={theme.colors.health.primary}
                />
              </View>
            </Pressable>
            <Pressable
              testID="service-hub-pharmacist"
              accessibilityRole="button"
              accessibilityLabel="مشاهدهٔ داروسازان و پروفایل حرفه‌ای"
              style={({ pressed }) => [
                styles.specialistCard,
                pressed && styles.pressed,
              ]}
              onPress={() => openFeature("pharmacist_directory")}
            >
              <Image
                source={pharmacistImage}
                style={styles.portrait}
                resizeMode="contain"
                accessible={false}
              />
              <AppText variant="bodyMd" weight="bold" align="right">
                داروسازان یارا
              </AppText>
              <AppText variant="captionMd" color="secondary" align="right">
                معرفی و حوزه‌های فعالیت
              </AppText>
              <View style={styles.inlineLink}>
                <AppText
                  variant="labelSm"
                  style={{ color: theme.colors.health.primary }}
                >
                  مشاهدهٔ داروسازان
                </AppText>
                <AppIcon
                  name="ChevronLeft"
                  size={theme.icons.sm}
                  color={theme.colors.health.primary}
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
          <HubSectionTitle title="پیشنهاد ویژه" />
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
                <View style={styles.suggestionBody}>
                  <AppText variant="headingSm" weight="bold" align="right">
                    {item.title}
                  </AppText>
                  <AppText variant="bodySm" color="secondary" align="right">
                    {item.caption}
                  </AppText>
                  <View style={styles.inlineLink}>
                    <AppText
                      variant="labelSm"
                      style={{ color: theme.colors.health.primary }}
                    >
                      بیشتر ببینید
                    </AppText>
                    <AppIcon
                      name="ChevronLeft"
                      size={theme.icons.sm}
                      color={theme.colors.health.primary}
                    />
                  </View>
                </View>
              </Pressable>
            )}
          />
        </View>

        {/* 5 — A dedicated membership surface, separate from advertisements. */}
        <View
          style={styles.proCard}
          testID="service-hub-pro"
          onLayout={onSectionLayout("pro")}
        >
          <View style={styles.row}>
            <AppIcon
              name="Crown"
              size={theme.icons.lg}
              color={theme.colors.accent.onSurfaceMuted}
            />
            <View style={styles.flex}>
              <AppText
                variant="headingMd"
                weight="bold"
                align="right"
                style={{ color: proInk }}
              >
                یارا پرو
              </AppText>
            </View>
            {active ? (
              <View style={styles.proBadge}>
                <AppText variant="captionSm" style={{ color: proInk }}>
                  عضویت فعال
                </AppText>
              </View>
            ) : null}
          </View>
          <AppText
            variant="headingSm"
            weight="semibold"
            align="right"
            style={{ color: proInk }}
          >
            {active
              ? "از همراهی پرو بیشتر استفاده کنید"
              : "یک قدم فراتر در مراقبت"}
          </AppText>
          {data.isLoading ? (
            <View style={styles.proState}>
              <SkeletonBlock label="در حال دریافت وضعیت اشتراک" />
            </View>
          ) : data.isError ? (
            <View style={styles.proState}>
              <ErrorBlock
                message="وضعیت اشتراک کامل دریافت نشد."
                onRetry={data.refetchAll}
              />
            </View>
          ) : active ? (
            <>
              <QuotaBar
                label="سهمیهٔ استفاده‌شده"
                used={subscription?.quota_used ?? null}
                total={subscription?.quota_total ?? null}
                tone="accent"
              />
              <AppText
                variant="captionMd"
                align="right"
                style={{ color: proInk }}
              >{`سهمیهٔ باقی‌مانده: ${subscription?.quota_remaining ?? data.entitlements?.pro_quota ?? "—"}`}</AppText>
              {endDate ? (
                <AppText
                  variant="captionMd"
                  align="right"
                  style={{ color: proInk }}
                >{`پایان اشتراک: ${endDate}`}</AppText>
              ) : null}
            </>
          ) : (
            <AppText variant="bodySm" align="right" style={{ color: proInk }}>
              با امکانات و شرایط عضویت آشنا شوید و ببینید یارا پرو چه همراهی‌ای
              برایتان دارد.
            </AppText>
          )}
          <Pressable
            testID="service-hub-pro-cta"
            accessibilityRole="button"
            accessibilityLabel={
              active ? "مدیریت مزایای من" : "کشف امکانات یارا پرو"
            }
            onPress={() => openFeature(active ? "pro_manage" : "pro_benefits")}
            style={({ pressed }) => [styles.proCta, pressed && styles.pressed]}
          >
            <AppText
              variant="labelMd"
              weight="bold"
              style={{ color: theme.colors.accent.surface }}
            >
              {active ? "مدیریت مزایای من" : "کشف امکانات یارا پرو"}
            </AppText>
            <AppIcon
              name="ChevronLeft"
              size={theme.icons.md}
              color={theme.colors.accent.surface}
            />
          </Pressable>
          {!active && !data.isLoading && !data.isError ? (
            <AppText
              variant="captionSm"
              align="center"
              style={{ color: proInk }}
            >
              خرید و تمدید پرداختی هنوز فعال نیست.
            </AppText>
          ) : null}
        </View>

        {/* 6 — Reserved ad inventory, not a pretend live campaign. */}
        <View
          style={styles.adCard}
          testID="service-hub-advertisement"
          accessibilityLabel="جایگاه تبلیغات؛ در حال حاضر تبلیغی برای نمایش وجود ندارد"
        >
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
          {allExpanded ? (
            <Button
              title="بستن فهرست خدمات"
              variant="ghost"
              size="sm"
              testID="service-hub-all-services-toggle"
              onPress={() => setAllExpanded(false)}
            />
          ) : null}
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
        <Pressable
          testID="service-hub-support-button"
          accessibilityRole="button"
          accessibilityLabel="پشتیبانی"
          accessibilityHint="ورود به مرکز کمک و ارتباط یارا"
          onPress={() => openFeature("quick_help_center")}
          style={({ pressed }) => [
            styles.supportButton,
            pressed && styles.pressed,
          ]}
        >
          <AppIcon
            name="LifeBuoy"
            size={theme.icons.md}
            color={theme.colors.action.primary}
          />
          <AppText variant="labelMd" weight="semibold">
            پشتیبانی
          </AppText>
          <AppIcon
            name="ChevronLeft"
            size={theme.icons.sm}
            color={theme.colors.text.secondary}
          />
        </Pressable>
      </ScrollView>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    content: {
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing.xxxl,
      gap: theme.spacing.xxxl,
    },
    flex: { flex: 1, minWidth: 0, gap: theme.spacing.xs },
    row: {
      flexDirection: "row-reverse",
      direction: "ltr",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    notice: {
      padding: theme.spacing.md,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background.tinted,
    },
    resumeCard: {
      flexDirection: "row-reverse",
      direction: "ltr",
      alignItems: "center",
      padding: theme.spacing.lg,
      gap: theme.spacing.md,
      borderRadius: theme.radius.xl,
      overflow: "hidden",
      backgroundColor: theme.colors.header.secondary.to,
    },
    resumeGlyph: {
      width: theme.spacing.xxxl,
      minWidth: theme.spacing.xxxl,
      height: theme.spacing.xxxl,
      flexShrink: 0,
      alignItems: "center",
      justifyContent: "center",
    },
    resumeLink: {
      flexDirection: "row-reverse",
      alignItems: "flex-end",
      flexShrink: 0,
      alignSelf: "flex-end",
      minHeight: theme.accessibility.touchTarget,
      gap: theme.spacing.xxs,
    },
    section: { gap: theme.spacing.md },
    quickGrid: {
      flexDirection: "row-reverse",
      direction: "ltr",
      flexWrap: "wrap",
      justifyContent: "space-between",
      rowGap: theme.spacing.lg,
    },
    quickTile: {
      width: "31%",
      minHeight: theme.spacing["6xl"] + theme.spacing.xxl,
      padding: theme.spacing.xs,
      gap: theme.spacing.sm,
      alignItems: "center",
      justifyContent: "center",
    },
    quickIcon: {
      width: theme.spacing["5xl"],
      height: theme.spacing["5xl"],
      borderRadius: theme.radius.lg,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.action.primaryFaint,
    },
    allServicesLink: {
      flexDirection: "row-reverse",
      direction: "ltr",
      alignSelf: "center",
      alignItems: "center",
      minHeight: theme.accessibility.touchTarget,
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing.lg,
    },
    specialists: {
      flexDirection: "row-reverse",
      direction: "ltr",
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
    portrait: {
      width: "100%",
      height: theme.spacing["6xl"] + theme.spacing.xxxl,
      alignSelf: "center",
    },
    inlineLink: {
      flexDirection: "row-reverse",
      direction: "ltr",
      alignSelf: "flex-start",
      alignItems: "center",
      gap: theme.spacing.xs,
      minHeight: theme.accessibility.touchTarget,
      marginTop: "auto",
    },
    rail: { paddingVertical: theme.spacing.xs },
    suggestionCard: {
      padding: theme.spacing.xs,
      borderRadius: theme.radius.xl,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
    },
    suggestionArt: {
      height: theme.spacing["6xl"] * 2,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.health.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    suggestionBody: {
      flex: 1,
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    proCard: {
      padding: theme.spacing.xl,
      borderRadius: theme.radius.xl,
      gap: theme.spacing.md,
      backgroundColor: theme.colors.accent.surface,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.accent.surfaceBorder,
    },
    proBadge: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radius.pill,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.accent.onSurfaceMuted,
    },
    proCta: {
      flexDirection: "row-reverse",
      direction: "ltr",
      justifyContent: "space-between",
      alignItems: "center",
      gap: theme.spacing.sm,
      minHeight: theme.accessibility.touchTarget + theme.spacing.xs,
      marginTop: theme.spacing.sm,
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.accent.onSurface,
    },
    proState: {
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background.surface,
      padding: theme.spacing.sm,
    },
    adCard: {
      padding: theme.spacing.xl,
      minHeight: theme.spacing["6xl"] + theme.spacing.xxl,
      justifyContent: "center",
      borderRadius: theme.radius.lg,
      borderWidth: theme.borders.thin,
      borderStyle: "dashed",
      borderColor: theme.colors.border.primary,
      backgroundColor: theme.colors.background.tinted,
    },
    supportButton: {
      flexDirection: "row-reverse",
      direction: "ltr",
      alignSelf: "center",
      alignItems: "center",
      minHeight: theme.accessibility.touchTarget,
      gap: theme.spacing.sm,
      paddingHorizontal: theme.spacing.xxl,
      paddingVertical: theme.spacing.md,
      borderRadius: theme.radius.pill,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.primary,
      backgroundColor: theme.colors.background.surface,
    },
    pressed: { opacity: theme.motion.pressed.opacity },
  });
}
