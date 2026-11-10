import React, { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Chip } from "@/src/components/ui/Chip";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { professionalMediaUri } from "../api";
import type { PublicProfessional, ResumeEntry } from "../types";
import { ProfessionalAvatar } from "./ProfessionalAvatar";

function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon: IconName;
  children: React.ReactNode;
}) {
  const theme = useAppTheme();
  return (
    <Card variant="outlined" padding="lg" style={{ gap: theme.spacing.md }}>
      <View
        style={{
          flexDirection: "row-reverse",
          alignItems: "center",
          gap: theme.spacing.sm,
        }}
      >
        <AppIcon
          name={icon}
          size={theme.icons.md}
          color={theme.colors.health.primary}
        />
        <AppText
          accessibilityRole="header"
          variant="headingSm"
          align="right"
          style={{ flex: 1 }}
        >
          {title}
        </AppText>
      </View>
      {children}
    </Card>
  );
}
function ResumeSection({
  title,
  icon,
  entries,
}: {
  title: string;
  icon: IconName;
  entries: ResumeEntry[];
}) {
  const theme = useAppTheme();
  if (!entries.length) return null;
  return (
    <Section title={title} icon={icon}>
      {entries.map((entry, i) => (
        <View
          key={`${entry.title}-${i}`}
          style={{
            gap: theme.spacing.xs,
            ...(i > 0
              ? {
                  paddingTop: theme.spacing.md,
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: theme.colors.border.secondary,
                }
              : {}),
          }}
        >
          <AppText variant="bodyMd" weight="semibold" align="right">
            {entry.title}
          </AppText>
          {entry.organization ? (
            <AppText variant="bodySm" align="right">
              {entry.organization}
            </AppText>
          ) : null}
          {entry.period ? (
            <AppText variant="captionMd" color="secondary" align="right">
              {entry.period}
            </AppText>
          ) : null}
          {entry.description ? (
            <AppText variant="bodySm" color="secondary" align="right">
              {entry.description}
            </AppText>
          ) : null}
        </View>
      ))}
    </Section>
  );
}

/** Pure shared surface: real responses in production; clearly isolated data in visual QA. */
export function ProfessionalProfileView({
  profile,
  onConsultTeam,
  onBrowseArea,
}: {
  profile: PublicProfessional;
  onConsultTeam?: () => void;
  onBrowseArea: (specialty: string) => void;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const banner = professionalMediaUri(profile.banner_url);
  const [failedBanner, setFailedBanner] = useState<string | undefined>();
  return (
    <View style={styles.content} testID="professional-public-profile">
      <Card variant="outlined" padding="none" style={styles.hero}>
        <View style={styles.banner}>
          {banner && banner !== failedBanner ? (
            <Image
              source={{ uri: banner }}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
              onError={() => setFailedBanner(banner)}
              accessible={false}
            />
          ) : (
            <View style={styles.bannerRing} accessible={false} />
          )}
        </View>
        <View style={styles.identity}>
          <View style={styles.avatarOverlap}>
            <ProfessionalAvatar profile={profile} large />
          </View>
          <View style={styles.nameRow}>
            <AppText
              accessibilityRole="header"
              variant="headingLg"
              align="right"
              style={styles.name}
            >
              {profile.display_name}
            </AppText>
          </View>
          <AppText variant="bodyMd" align="right">
            {profile.headline ||
              (profile.role === "doctor" ? "پزشک" : "داروساز")}
          </AppText>
          <View style={styles.tags}>
            <Chip
              label="هویت حرفه‌ای تأییدشده"
              icon="BadgeCheck"
              size="sm"
              variant="success"
            />
            <Chip
              label={profile.role === "doctor" ? "پزشک" : "داروساز"}
              size="sm"
              variant="neutral"
            />
          </View>
          <View style={styles.meta}>
            <AppIcon
              name="IdCard"
              size={theme.icons.sm}
              color={theme.colors.text.secondary}
            />
            <AppText
              variant="bodySm"
              color="secondary"
              align="right"
              style={styles.metaText}
            >{`شمارهٔ پروانه: \u2068${profile.license_number}\u2069`}</AppText>
          </View>
          {profile.city ? (
            <View style={styles.meta}>
              <AppIcon
                name="MapPin"
                size={theme.icons.sm}
                color={theme.colors.text.secondary}
              />
              <AppText
                variant="bodySm"
                color="secondary"
                align="right"
                style={styles.metaText}
              >
                {profile.city}
              </AppText>
            </View>
          ) : null}
        </View>
      </Card>
      {profile.about ? (
        <Section title="دربارهٔ من" icon="UserRound">
          <AppText variant="bodyMd" color="secondary" align="right">
            {profile.about}
          </AppText>
        </Section>
      ) : null}
      {profile.specialties.length ? (
        <Section title="حوزه‌های فعالیت" icon="Stethoscope">
          <View style={styles.tags}>
            {profile.specialties.map((area) => (
              <Chip
                key={area}
                label={area}
                variant="neutral"
                onPress={() => onBrowseArea(area)}
                accessibilityLabel={`متخصصان حوزهٔ ${area}`}
              />
            ))}
          </View>
        </Section>
      ) : null}
      <ResumeSection
        title="سوابق حرفه‌ای"
        icon="BriefcaseBusiness"
        entries={profile.experience}
      />
      <ResumeSection
        title="تحصیلات"
        icon="GraduationCap"
        entries={profile.education}
      />
      {profile.skills.length ? (
        <Section title="مهارت‌ها" icon="Sparkles">
          <View style={styles.tags}>
            {profile.skills.map((skill) => (
              <Chip key={skill} label={skill} variant="neutral" />
            ))}
          </View>
        </Section>
      ) : null}
      <ResumeSection
        title="افتخارات و عضویت‌ها"
        icon="Award"
        entries={profile.awards}
      />
      {profile.languages.length ? (
        <Section title="زبان‌ها" icon="Languages">
          <View style={styles.tags}>
            {profile.languages.map((language) => (
              <Chip key={language} label={language} variant="neutral" />
            ))}
          </View>
        </Section>
      ) : null}
      {profile.practice_address ? (
        <Section title="نشانی حرفه‌ای" icon="MapPin">
          <AppText variant="bodyMd" color="secondary" align="right">
            {profile.practice_address}
          </AppText>
        </Section>
      ) : null}
      <AppText variant="captionMd" color="secondary" align="right">
        معرفی و سوابق توسط صاحب پروفایل ثبت شده‌اند. تأیید هویت حرفه‌ای به معنی
        تأیید همهٔ ادعاهای رزومه نیست.
      </AppText>
      {profile.role === "pharmacist" && onConsultTeam ? (
        <Card variant="outlined" padding="lg" style={styles.action}>
          <AppText variant="headingSm" align="right">
            پرسش دارویی دارید؟
          </AppText>
          <AppText variant="bodySm" color="secondary" align="right">
            درخواست به تیم داروسازان یارا ارجاع می‌شود؛ انتخاب این فرد در نسخهٔ
            فعلی امکان‌پذیر نیست.
          </AppText>
          <Button
            title="مشاوره با تیم داروسازان"
            onPress={onConsultTeam}
            fullWidth
          />
        </Card>
      ) : profile.role === "doctor" ? (
        <AppText variant="bodySm" color="secondary" align="right">
          این صفحه برای معرفی پزشک است؛ رزرو نوبت و مشاورهٔ پزشک هنوز فعال نیست.
        </AppText>
      ) : null}
    </View>
  );
}
const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    content: {
      width: "100%",
      maxWidth: 840,
      alignSelf: "center",
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing["6xl"],
      gap: theme.spacing.md,
    },
    hero: { overflow: "hidden" },
    banner: {
      aspectRatio: 3,
      backgroundColor: theme.colors.action.primarySoft,
      overflow: "hidden",
    },
    bannerRing: {
      position: "absolute",
      width: 260,
      height: 260,
      borderRadius: 130,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.strong,
      left: -70,
      top: -100,
    },
    identity: {
      padding: theme.spacing.lg,
      paddingTop: 0,
      gap: theme.spacing.sm,
    },
    avatarOverlap: {
      alignSelf: "flex-end",
      marginTop: -44,
      marginBottom: theme.spacing.xs,
    },
    nameRow: { flexDirection: "row-reverse", alignItems: "center" },
    name: { flex: 1 },
    tags: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: theme.spacing.sm,
    },
    meta: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    metaText: { flex: 1 },
    action: { gap: theme.spacing.md },
  });
