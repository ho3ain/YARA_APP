import React, { useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
// The floating nav bar must clear the system inset.
// eslint-disable-next-line no-restricted-imports
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import type { ProviderServiceDto } from "@/src/lib/api/endpoints/booking";
import { professionalMediaUri } from "../api";
import { filterBookableServices } from "../bookingProfile";
import type { PublicProfessional } from "../types";
import { ProfessionalAvatar } from "./ProfessionalAvatar";
import { toPersianDigits } from "@/src/utils/digits";

export interface ProfessionalProfileViewProps {
  profile: PublicProfessional;
  activeTab?: "profile" | "community";
  onTabChange?: (tab: "profile" | "community") => void;
  communityContent?: React.ReactNode;
  onConsultTeam?: () => void;
  onBrowseArea: (specialty: string) => void;
  onBack?: () => void;
  /** FEAT-003 B-01: services returned by GET /booking/providers/{id}/services. */
  services?: ProviderServiceDto[];
  /** Real backend error for the services request, when it failed. */
  servicesErrorMessage?: string;
  /** Formatted earliest free slot from the availability endpoint, if any. */
  firstFreeSlotLabel?: string | null;
  /** Opens the booking flow (B-03) for the given returned service type. */
  onBookAppointment?: (serviceTypeKey?: string) => void;
}

function useSafeInsets() {
  try {
    return useSafeAreaInsets();
  } catch {
    return { top: 0, bottom: 0, left: 0, right: 0 };
  }
}

function ProfileTabs({
  activeTab,
  onTabChange,
  theme,
  styles,
}: {
  activeTab: "profile" | "community";
  onTabChange: (tab: "profile" | "community") => void;
  theme: AppTheme;
  styles: ReturnType<typeof makeStyles>;
}) {
  return (
    <View style={styles.tabSwitcherContainer}>
      <View style={styles.tabButtonsRow}>
        <Pressable
          onPress={() => onTabChange("profile")}
          style={styles.tabButtonItem}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === "profile" }}
          accessibilityLabel="تب پروفایل و خدمات"
        >
          <AppText
            variant="labelLg"
            weight={activeTab === "profile" ? "bold" : "medium"}
            color={activeTab === "profile" ? "action" : "secondary"}
          >
            پروفایل و خدمات
          </AppText>
        </Pressable>
        <View style={[styles.tabCenterDivider, { backgroundColor: theme.colors.border.secondary }]} />
        <Pressable
          onPress={() => onTabChange("community")}
          style={styles.tabButtonItem}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === "community" }}
          accessibilityLabel="تب انجمن تخصصی"
        >
          <AppText
            variant="labelLg"
            weight={activeTab === "community" ? "bold" : "medium"}
            color={activeTab === "community" ? "action" : "secondary"}
          >
            انجمن تخصصی
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

/**
 * The public professional surface is deliberately limited to the allowlisted
 * public contract plus, for FEAT-003 B-01, the booking services/availability
 * payloads passed in as props. Reviews and a personal feed are not provided
 * by any contract and are never invented here. Note the public profile's
 * `consultation.direct_booking_enabled` stays false by contract; that flag
 * describes profile discovery, not the separate booking endpoints.
 */
export function ProfessionalProfileView({
  profile,
  activeTab = "profile",
  onTabChange,
  communityContent,
  onConsultTeam,
  onBrowseArea,
  onBack,
  services,
  servicesErrorMessage,
  firstFreeSlotLabel,
  onBookAppointment,
}: ProfessionalProfileViewProps) {
  const theme = useAppTheme();
  const insets = useSafeInsets();
  const styles = makeStyles(theme);
  const [aboutExpanded, setAboutExpanded] = useState(false);
  const [failedBanner, setFailedBanner] = useState<string | undefined>();

  const bannerUri = professionalMediaUri(profile.banner_url);
  const isDoctor = profile.role === "doctor";
  const specialties = profile.specialties ?? [];
  const experiences = profile.experience ?? [];
  const education = profile.education ?? [];
  const skills = profile.skills ?? [];
  const aboutText = profile.about ?? "";
  const hasCredentials = experiences.length > 0 || education.length > 0;
  const hasSkills = specialties.length > 0 || skills.length > 0;
  const bookableServices = filterBookableServices(services);
  const hasServicesSection =
    bookableServices.length > 0 || Boolean(servicesErrorMessage);

  return (
    <View style={styles.container} testID="professional-public-profile">
      <View style={styles.bannerContainer}>
        {bannerUri && bannerUri !== failedBanner ? (
          <Image
            source={{ uri: bannerUri }}
            style={styles.bannerImage}
            resizeMode="cover"
            onError={() => setFailedBanner(bannerUri)}
          />
        ) : (
          <View style={[styles.defaultBanner, { backgroundColor: theme.colors.action.primaryDark }]}>
            <View style={styles.ambientCircle1} />
            <View style={styles.ambientCircle2} />
          </View>
        )}
        <View style={[styles.floatingNavBar, { paddingTop: Math.max(insets.top, 14) }]}>
          <Pressable
            onPress={onBack}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="بازگشت"
            style={({ pressed }) => [styles.floatingBackBtn, pressed && { opacity: 0.75 }]}
          >
            <AppIcon name="ChevronLeft" size={24} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>

      <View style={styles.identitySection}>
        <View style={styles.avatarWrap}>
          <ProfessionalAvatar profile={profile} size={98} />
          {profile.identity_verified ? (
            <View style={styles.verifiedFloatingBadge}>
              <AppIcon name="BadgeCheck" size={22} color={theme.colors.action.primary} />
            </View>
          ) : null}
        </View>
        <View style={styles.nameHeaderWrap}>
          <AppText variant="headingMd" weight="bold" align="right" color="primary">
            {profile.display_name}
          </AppText>
        </View>
        <View style={styles.identityRowItem}>
          <AppIcon name="Stethoscope" size={16} color={theme.colors.action.primary} />
          <AppText variant="bodyMd" weight="bold" color="primary" align="right" style={{ flex: 1 }}>
            {profile.headline || specialties[0] || "متخصص سلامت"}
          </AppText>
        </View>
        <View style={styles.identityRowItem}>
          <AppIcon name="Award" size={16} color={theme.colors.text.secondary} />
          <AppText variant="bodySm" weight="medium" color="secondary" align="right">
            شماره پروانه: {toPersianDigits(profile.license_number)}
          </AppText>
        </View>
      </View>

      {onTabChange ? (
        <ProfileTabs activeTab={activeTab} onTabChange={onTabChange} theme={theme} styles={styles} />
      ) : null}

      <View style={styles.contentDivider} />

      {activeTab === "community" ? (
        <View style={styles.communityEmptyState}>
          {communityContent ?? (
            <AppText variant="bodyMd" color="secondary" align="center">
              مطالب این متخصص در دسترس نیست.
            </AppText>
          )}
        </View>
      ) : (
        <View>
          {aboutText ? (
            <View style={styles.sectionWrap}>
              <View style={styles.sectionHeaderRow}>
                <AppText variant="headingSm" weight="bold" align="right" color="primary">
                  دربارهٔ من
                </AppText>
              </View>
              <AppText
                variant="bodySm"
                color="secondary"
                align="right"
                numberOfLines={aboutExpanded ? undefined : 3}
                style={styles.aboutText}
              >
                {aboutText}
              </AppText>
              {aboutText.length > 120 ? (
                <Pressable onPress={() => setAboutExpanded((value) => !value)} hitSlop={8} style={styles.expandTextLink}>
                  <AppText variant="captionMd" weight="bold" color="action">
                    {aboutExpanded ? "نمایش کمتر" : "ادامه مطلب..."}
                  </AppText>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {!isDoctor ? (
            <View style={styles.sectionWrap}>
              <View
                style={[
                  styles.pharmacistTeamBox,
                  {
                    backgroundColor: theme.colors.action.primaryFaint,
                    borderColor: theme.colors.action.primarySoft,
                  },
                ]}
              >
                <View style={styles.pharmacistTeamRow}>
                  <View style={[styles.teamIconBox, { backgroundColor: theme.colors.action.primary }]}>
                    <AppIcon name="Building2" size={22} color="#FFFFFF" />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText variant="bodyMd" weight="bold" color="primary" align="right">
                      پرسش دارویی دارید؟
                    </AppText>
                    <AppText variant="captionSm" color="secondary" align="right">
                      درخواست به تیم داروسازان یارا ارجاع می‌شود؛ انتخاب این فرد در نسخهٔ فعلی امکان‌پذیر نیست.
                    </AppText>
                  </View>
                </View>
                <Button
                  title="مشاوره با تیم داروسازان"
                  variant="primary"
                  size="md"
                  leftIcon="MessagesSquare"
                  onPress={onConsultTeam}
                />
              </View>
            </View>
          ) : null}

          {hasServicesSection ? (
            <View style={styles.sectionWrap}>
              <View style={styles.sectionHeaderRow}>
                <AppText variant="headingSm" weight="bold" align="right" color="primary">
                  خدمات و مشاوره‌های تخصصی
                </AppText>
              </View>
              {servicesErrorMessage ? (
                <AppText
                  variant="bodySm"
                  color="error"
                  align="right"
                  testID="professional-services-error"
                >
                  {servicesErrorMessage}
                </AppText>
              ) : null}
              {firstFreeSlotLabel ? (
                <View
                  style={[
                    styles.firstFreeSlotRow,
                    {
                      backgroundColor: theme.colors.background.surface,
                      borderColor: theme.colors.border.secondary,
                      ...theme.shadows.xs,
                    },
                  ]}
                  testID="professional-first-free-slot"
                >
                  <AppIcon name="CalendarClock" size={18} color="#0284C7" />
                  <AppText variant="bodySm" weight="bold" color="primary" align="right">
                    اولین نوبت آزاد
                  </AppText>
                  <AppText variant="bodySm" color="secondary" align="right">
                    {firstFreeSlotLabel}
                  </AppText>
                </View>
              ) : null}
              {bookableServices.map((service) => (
                <Pressable
                  key={service.service_type_key}
                  testID={`professional-service-${service.service_type_key}`}
                  accessibilityRole="button"
                  accessibilityLabel={`دریافت نوبت ${service.title}`}
                  disabled={!onBookAppointment}
                  onPress={() => onBookAppointment?.(service.service_type_key)}
                  style={({ pressed }) => [
                    styles.serviceCard,
                    {
                      backgroundColor: theme.colors.background.surface,
                      borderColor: theme.colors.border.secondary,
                      ...theme.shadows.xs,
                    },
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <View style={styles.serviceIconWrap}>
                    <AppIcon name="CalendarClock" size={20} color={theme.colors.action.primary} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText variant="bodyMd" weight="bold" color="primary" align="right">
                      {service.title}
                    </AppText>
                    {service.duration_minutes != null &&
                    Number.isFinite(service.duration_minutes) &&
                    service.duration_minutes > 0 ? (
                      <AppText variant="captionSm" color="secondary" align="right">
                        مدت ویزیت: {toPersianDigits(service.duration_minutes)} دقیقه
                      </AppText>
                    ) : null}
                  </View>
                  <AppIcon name="ChevronLeft" size={18} color={theme.colors.text.secondary} />
                </Pressable>
              ))}
            </View>
          ) : null}

          {hasCredentials ? (
            <View style={styles.sectionWrap}>
              <View style={styles.sectionHeaderRow}>
                <AppText variant="headingSm" weight="bold" align="right" color="primary">
                  سوابق و تحصیلات
                </AppText>
              </View>
              {experiences.length > 0 ? (
                <View style={styles.subSectionBlock}>
                  <AppText variant="labelSm" color="tertiary" align="right" style={styles.subSectionTitle}>
                    سوابق حرفه‌ای
                  </AppText>
                  <View style={styles.credentialsStack}>
                    {experiences.map((entry, index) => (
                      <View
                        key={`experience-${index}`}
                        style={[
                          styles.credentialCard,
                          {
                            backgroundColor: theme.colors.background.surface,
                            borderColor: theme.colors.border.secondary,
                            ...theme.shadows.xs,
                          },
                        ]}
                      >
                        <AppIcon name="Briefcase" size={22} color={theme.colors.action.primary} />
                        <View style={styles.credentialBody}>
                          <AppText variant="bodyMd" weight="bold" color="primary" align="right">
                            {entry.title}
                          </AppText>
                          <AppText variant="captionMd" color="secondary" align="right">
                            {entry.organization}
                          </AppText>
                          <AppText variant="captionSm" color="tertiary" align="right">
                            {entry.period}
                          </AppText>
                          {entry.description ? (
                            <AppText variant="captionSm" color="secondary" align="right">
                              {entry.description}
                            </AppText>
                          ) : null}
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}
              {education.length > 0 ? (
                <View style={[styles.subSectionBlock, { marginTop: theme.spacing[16] }]}>
                  <AppText variant="labelSm" color="tertiary" align="right" style={styles.subSectionTitle}>
                    تحصیلات
                  </AppText>
                  <View style={styles.credentialsStack}>
                    {education.map((entry, index) => (
                      <View
                        key={`education-${index}`}
                        style={[
                          styles.credentialCard,
                          {
                            backgroundColor: theme.colors.background.surface,
                            borderColor: theme.colors.border.secondary,
                            ...theme.shadows.xs,
                          },
                        ]}
                      >
                        <AppIcon name="GraduationCap" size={22} color={theme.colors.action.primary} />
                        <View style={styles.credentialBody}>
                          <AppText variant="bodyMd" weight="bold" color="primary" align="right">
                            {entry.title}
                          </AppText>
                          <AppText variant="captionMd" color="secondary" align="right">
                            {entry.organization}
                          </AppText>
                          <AppText variant="captionSm" color="tertiary" align="right">
                            {entry.period}
                          </AppText>
                          {entry.description ? (
                            <AppText variant="captionSm" color="secondary" align="right">
                              {entry.description}
                            </AppText>
                          ) : null}
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}
            </View>
          ) : null}

          {hasSkills ? (
            <View style={styles.sectionWrap}>
              <View style={styles.sectionHeaderRow}>
                <AppText variant="headingSm" weight="bold" align="right" color="primary">
                  حوزه‌های فعالیت و مهارت‌ها
                </AppText>
              </View>
              {specialties.length > 0 ? (
                <View style={styles.subSectionBlock}>
                  <AppText variant="labelSm" color="tertiary" align="right" style={styles.subSectionTitle}>
                    حوزه‌های فعالیت
                  </AppText>
                  <View style={styles.chipsRow}>
                    {specialties.map((specialty) => (
                      <Pressable
                        key={specialty}
                        accessibilityRole="button"
                        accessibilityLabel={`متخصصان حوزهٔ ${specialty}`}
                        onPress={() => onBrowseArea(specialty)}
                        style={[
                          styles.tagChip,
                          {
                            backgroundColor: theme.colors.action.primaryFaint,
                            borderColor: theme.colors.action.primary,
                          },
                        ]}
                      >
                        <AppText variant="captionMd" color="action">
                          {specialty}
                        </AppText>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}
              {skills.length > 0 ? (
                <View style={[styles.subSectionBlock, { marginTop: theme.spacing[16] }]}>
                  <AppText variant="labelSm" color="tertiary" align="right" style={styles.subSectionTitle}>
                    مهارت‌ها
                  </AppText>
                  <View style={styles.chipsRow}>
                    {skills.map((skill) => (
                      <View
                        key={skill}
                        style={[
                          styles.tagChip,
                          {
                            backgroundColor: theme.colors.background.surface,
                            borderColor: theme.colors.border.secondary,
                          },
                        ]}
                      >
                        <AppText variant="captionMd" color="primary">
                          {skill}
                        </AppText>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}
            </View>
          ) : null}

          {profile.practice_address ? (
            <View style={styles.sectionWrap}>
              <View style={styles.sectionHeaderRow}>
                <AppText variant="headingSm" weight="bold" align="right" color="primary">
                  نشانی حرفه‌ای
                </AppText>
              </View>
              <View
                style={[
                  styles.clinicCard,
                  {
                    backgroundColor: theme.colors.background.surface,
                    borderColor: theme.colors.border.secondary,
                  },
                ]}
              >
                <AppIcon name="MapPin" size={22} color={theme.colors.action.primary} />
                <View style={{ flex: 1 }}>
                  <AppText variant="bodySm" weight="bold" color="primary" align="right">
                    مطب و مرکز ارائه خدمات
                  </AppText>
                  <AppText variant="captionMd" color="secondary" align="right">
                    {profile.practice_address}
                  </AppText>
                </View>
              </View>
            </View>
          ) : null}
        </View>
      )}
      <View style={{ height: 110 }} />
    </View>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.background.surface },
    bannerContainer: { height: 190, width: "100%", position: "relative" },
    bannerImage: { width: "100%", height: "100%" },
    defaultBanner: { width: "100%", height: "100%", overflow: "hidden", position: "relative" },
    ambientCircle1: {
      position: "absolute",
      width: 220,
      height: 220,
      borderRadius: 110,
      backgroundColor: "rgba(255,255,255,0.08)",
      top: -80,
      left: -50,
    },
    ambientCircle2: {
      position: "absolute",
      width: 150,
      height: 150,
      borderRadius: 75,
      backgroundColor: "rgba(255,255,255,0.06)",
      bottom: -60,
      right: -30,
    },
    floatingNavBar: { position: "absolute", top: 0, left: 16, right: 16, flexDirection: "row" },
    floatingBackBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(0,0,0,0.28)",
    },
    identitySection: {
      marginTop: -48,
      marginHorizontal: theme.spacing.lg,
      padding: theme.spacing.lg,
      borderRadius: theme.radius.xl,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      gap: theme.spacing.sm,
      ...theme.shadows.sm,
    },
    avatarWrap: { alignSelf: "center", marginTop: -76 },
    verifiedFloatingBadge: {
      position: "absolute",
      bottom: 4,
      left: 4,
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.background.surface,
    },
    nameHeaderWrap: { alignItems: "flex-end" },
    identityRowItem: { flexDirection: "row-reverse", alignItems: "center", gap: 8 },
    tabSwitcherContainer: { marginHorizontal: theme.spacing.lg, marginTop: theme.spacing.lg },
    tabButtonsRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      backgroundColor: theme.colors.background.tinted,
      borderRadius: theme.radius.lg,
      padding: 4,
    },
    tabButtonItem: { flex: 1, alignItems: "center", paddingVertical: theme.spacing.sm },
    tabCenterDivider: { width: 1, height: 24 },
    contentDivider: { height: 1, backgroundColor: theme.colors.border.secondary, marginVertical: theme.spacing.lg },
    sectionWrap: { marginHorizontal: theme.spacing.lg, marginBottom: theme.spacing.lg, gap: theme.spacing.sm },
    sectionHeaderRow: { alignItems: "flex-end" },
    subSectionBlock: { gap: theme.spacing.sm },
    subSectionTitle: { marginBottom: theme.spacing.xs },
    aboutText: { lineHeight: 22 },
    expandTextLink: { alignSelf: "flex-end", paddingVertical: theme.spacing.xs },
    pharmacistTeamBox: { padding: theme.spacing.lg, borderRadius: theme.radius.lg, borderWidth: 1, gap: theme.spacing.md },
    pharmacistTeamRow: { flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.md },
    teamIconBox: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
    credentialsStack: { gap: theme.spacing.sm },
    credentialCard: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: theme.spacing.md,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
    },
    credentialBody: { flex: 1, gap: 3 },
    chipsRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: theme.spacing.sm },
    tagChip: { paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.xs, borderRadius: theme.radius.full, borderWidth: 1 },
    clinicCard: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
      padding: theme.spacing.lg,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
    },
    firstFreeSlotRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
    },
    serviceCard: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
    },
    serviceIconWrap: {
      width: 42,
      height: 42,
      borderRadius: 21,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.action.primaryFaint,
    },
    communityEmptyState: { margin: theme.spacing.lg, padding: theme.spacing.xl, alignItems: "center" },
  });
