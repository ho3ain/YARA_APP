/** Services tab: action first, natural search, 9 core care families, seven deliberate sections. */
import React, { useId, useMemo } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";

import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { ServicesHeader } from "../components/ServicesHeader";
import { SmartNaturalSearch } from "../components/SmartNaturalSearch";
import { CoreCareCategories } from "../components/CoreCareCategories";

import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { ProfileEntryRow } from "@/src/features/account/components/ProfileEntryRow";
import { ProfileGroup } from "@/src/features/account/components/ProfileGroup";
import { formatJalaliDayFa } from "@/src/shared/calendar/jalaliDate";
import { useAppTheme } from "@/src/theme/useAppTheme";

import {
  ErrorBlock,
  HubSectionTitle,
  QuotaBar,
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
import {
  DoctorSpecialistSvg,
  PharmacistSpecialistSvg,
} from "@/src/components/illustrations";

type Props = {
  data: ServiceHubData;
  navigation: ReturnType<typeof useServiceHubNavigation>;
  isConnected: boolean | null;
};

/** Pure screen surface: production hooks stay in ServiceHubScreen. */
export function ServiceHubView({ data, navigation, isConnected }: Props) {
  const theme = useAppTheme();
  const resumeGradientId = `services-resume-${useId().replace(/:/g, "")}`;
  const proInk = theme.colors.accent.onSurface;
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const { width } = useWindowDimensions();
  const suggestionWidth = Math.min(width, theme.layout.contentMaxWidth) * 0.7;
  const { scrollRef, onSectionLayout, scrollTo, open } = navigation;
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
      topInsetColor={theme.colors.action.primary}
    >
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={styles.scrollView}
        refreshControl={
          <RefreshControl
            refreshing={data.isRefreshing}
            onRefresh={data.refetchAll}
            tintColor="#FFFFFF"
            colors={[theme.colors.action.primary]}
          />
        }
      >
        {/* Unified Top Hero Header (Brand background with Greeting, Profile, H1 Question, and Natural Search) */}
        <View style={styles.topHeroContainer}>
          <ServicesHeader
            userName={data.userName}
            unreadCount={data.unreadCount}
            onProfile={() => openFeature("header_profile")}
            onWallet={() => openFeature("quick_wallet")}
            onNotifications={() => openFeature("header_notifications")}
          />
          <View style={styles.heroSearchWrap}>
            <SmartNaturalSearch />
          </View>
        </View>

        <View style={styles.bodyContainer}>
          {/* 1 — One next step (Continue / Resume active case with smooth soft gradient & white text). */}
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
                        offset="0%"
                        stopColor="#14B8A6"
                      />
                      <Stop
                        offset="100%"
                        stopColor="#0F766E"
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
                    color="#FFFFFF"
                  />
                </View>
                <View style={styles.flex}>
                  <AppText
                    variant="bodyMd"
                    weight="bold"
                    align="right"
                    style={styles.resumeWhiteTitle}
                  >
                    {resume?.title ?? "از اینجا شروع کنیم"}
                  </AppText>
                  <AppText
                    variant="captionMd"
                    align="right"
                    style={styles.resumeWhiteCaption}
                  >
                    {resume?.caption ??
                      "پرسش دارویی دارید؟ با داروساز مطرح کنید."}
                  </AppText>
                </View>
                <View style={styles.resumeLink} accessible={false}>
                  <AppText variant="labelSm" weight="bold" style={styles.resumeWhiteLink}>
                    ادامه
                  </AppText>
                  <AppIcon
                    name="ChevronLeft"
                    size={theme.icons.sm}
                    color="#FFFFFF"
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
                openFeature("pharmacy_hub");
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

          {/* 3 — Specialist doors and 9 Core Care Service Families */}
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
                accessibilityLabel="ورود به خدمات پزشک"
                onPress={() => openFeature("doctor_hub")}
              >
                <View style={styles.portraitWrap}>
                  <DoctorSpecialistSvg size={96} />
                </View>
                <AppText variant="bodyMd" weight="bold" align="right">
                  خدمات پزشک
                </AppText>
                <AppText variant="captionMd" color="secondary" align="right">
                  کشف پزشک و مسیرهای مراقبت
                </AppText>
                <View style={styles.inlineLink}>
                  <AppText
                    variant="labelSm"
                    style={{ color: theme.colors.health.primary }}
                  >
                    ورود به هاب پزشک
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
                accessibilityLabel="ورود به هاب داروساز"
                style={({ pressed }) => [
                  styles.specialistCard,
                  pressed && styles.pressed,
                ]}
                onPress={() => openFeature("pharmacy_hub")}
              >
                <View style={styles.portraitWrap}>
                  <PharmacistSpecialistSvg size={96} />
                </View>
                <AppText variant="bodyMd" weight="bold" align="right">
                  خدمات داروساز
                </AppText>
                <AppText variant="captionMd" color="secondary" align="right">
                  مشاوره دارویی، تمدید و داروها
                </AppText>
                <View style={styles.inlineLink}>
                  <AppText
                    variant="labelSm"
                    style={{ color: theme.colors.health.primary }}
                  >
                    ورود به هاب داروساز
                  </AppText>
                  <AppIcon
                    name="ChevronLeft"
                    size={theme.icons.sm}
                    color={theme.colors.health.primary}
                  />
                </View>
              </Pressable>
            </View>

            <View style={{ height: 18 }} />
            <HubSectionTitle
              title="دسته‌بندی خدمات سلامت"
              caption="انتخاب مستقیم از میان ۹ خانواده خدمت اصلی یارا"
            />
            <CoreCareCategories />
          </View>

          {/* 4 — Discovery & recommendation rail. */}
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
                        مشاهده و شروع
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

          {/* 5 — Pro value card: real status, real quota, zero imaginary checkout. */}
          <View
            style={styles.proCard}
            testID="service-hub-pro"
            onLayout={onSectionLayout("pro")}
          >
            <View style={styles.row}>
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
                icon="FileText"
                title="سوابق و پرونده سلامت"
                onPress={() => openFeature("activity_consultation_history")}
              />
              <ProfileEntryRow
                compact
                icon="Wallet"
                title="تراکنش‌ها و کیف پول"
                onPress={() => openFeature("quick_wallet")}
              />
              <ProfileEntryRow
                compact
                icon="Heart"
                title="علاقه‌مندی‌ها"
                onPress={() => openFeature("activity_favorites")}
              />
            </ProfileGroup>

            <View style={styles.supportButtonWrap}>
              <Button
                title="مرکز پشتیبانی و راهنما"
                leftIcon="HelpCircle"
                variant="outline"
                size="md"
                fullWidth
                onPress={() => openFeature("quick_help_center")}
                testID="service-hub-support-button"
              />
            </View>
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    scrollView: {
      flex: 1,
    },
    content: {
      paddingBottom: theme.spacing.xxxl,
      gap: theme.spacing.lg,
    },
    topHeroContainer: {
      backgroundColor: theme.colors.action.primary,
      borderBottomLeftRadius: 28,
      borderBottomRightRadius: 28,
      paddingBottom: theme.spacing.xl,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.12,
      shadowRadius: 10,
      elevation: 5,
    },
    heroSearchWrap: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.xs,
    },
    bodyContainer: {
      paddingHorizontal: theme.spacing.lg,
      gap: theme.spacing.xl,
    },
    section: {
      gap: theme.spacing.md,
    },
    resumeCard: {
      borderRadius: theme.radius.lg,
      padding: theme.spacing.lg,
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
      overflow: "hidden",
      ...theme.shadows.sm,
    },
    resumeGlyph: {
      width: 44,
      height: 44,
      borderRadius: theme.radius.md,
      backgroundColor: "rgba(255, 255, 255, 0.22)",
      alignItems: "center",
      justifyContent: "center",
    },
    resumeWhiteTitle: {
      color: "#FFFFFF",
    },
    resumeWhiteCaption: {
      color: "rgba(255, 255, 255, 0.92)",
    },
    resumeWhiteLink: {
      color: "#FFFFFF",
    },
    resumeLink: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    quickGrid: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: theme.spacing.sm,
      justifyContent: "space-between",
    },
    quickTile: {
      width: "31%",
      paddingVertical: theme.spacing.md,
      paddingHorizontal: theme.spacing.xs,
      borderRadius: theme.radius.md,
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.xs,
    },
    quickIcon: {
      width: 44,
      height: 44,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 2,
    },
    allServicesLink: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.xs,
      paddingVertical: theme.spacing.xs,
    },
    specialists: {
      flexDirection: "row-reverse",
      gap: theme.spacing.md,
    },
    specialistCard: {
      flex: 1,
      backgroundColor: theme.isDark
        ? theme.colors.background.surface
        : "#FFFFFF",
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
      gap: theme.spacing.xs,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      ...theme.shadows.xs,
    },
    portraitWrap: {
      alignItems: "center",
      justifyContent: "center",
      marginVertical: theme.spacing.xs,
    },
    inlineLink: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
      marginTop: theme.spacing.xs,
    },
    rail: {
      paddingVertical: theme.spacing.xs,
    },
    suggestionCard: {
      backgroundColor: theme.isDark
        ? theme.colors.background.surface
        : "#FFFFFF",
      borderRadius: theme.radius.lg,
      padding: theme.spacing.lg,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      gap: theme.spacing.md,
      ...theme.shadows.xs,
    },
    suggestionArt: {
      width: 48,
      height: 48,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    suggestionBody: {
      gap: theme.spacing.xs,
    },
    proCard: {
      borderRadius: theme.radius.xl,
      padding: theme.spacing.xl,
      backgroundColor: theme.colors.accent.surface,
      gap: theme.spacing.md,
      ...theme.shadows.sm,
    },
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    proBadge: {
      backgroundColor: "rgba(255, 255, 255, 0.2)",
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 4,
      borderRadius: theme.radius.pill,
    },
    proState: {
      marginVertical: theme.spacing.xs,
    },
    proCta: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.accent.onSurface,
      borderRadius: theme.radius.md,
      paddingVertical: theme.spacing.md,
      paddingHorizontal: theme.spacing.lg,
      gap: theme.spacing.xs,
    },
    adCard: {
      borderRadius: theme.radius.lg,
      padding: theme.spacing.xl,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      borderStyle: "dashed",
      alignItems: "center",
      justifyContent: "center",
      minHeight: 80,
    },
    supportButtonWrap: {
      marginTop: theme.spacing.md,
    },
    pressed: {
      opacity: 0.88,
      transform: [{ scale: 0.99 }],
    },
    flex: {
      flex: 1,
    },
  });
}
