/**
 * IntroScreen — Phase 8 first-run experience (Root phase `intro`).
 *
 * Three polished slides, then straight into phone authentication:
 *   1. Calm & organization — what YARA does to everyday health tracking
 *   2. Treatment, reminders & progress — existing, verifiable capabilities
 *   3. Understanding & connection — education + optional care connection
 *
 * Rules honored here:
 *   - Skip is real and guilt-free: «رد کردن» ends the intro immediately
 *     (store-driven phase switch — no manual navigation).
 *   - Back exists on slides 2–3 (RTL-correct affordance: ChevronRight).
 *   - The flag is device-scoped: seen once, never repeated (introStore),
 *     and bootstrap also marks it for any device with a restored session.
 *   - No invented claims: every line maps to a shipped capability
 *     (tracking/treatment+reminders+progress, content, connection).
 *   - Visuals are canonical-DS icon compositions (Phase 3 language):
 *     no bitmaps, no second visual language, restrained motion.
 */

import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { AnimatedView } from "@/src/components/motion/AnimatedView";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { IconButton } from "@/src/components/ui/IconButton";
import { Spacer } from "@/src/components/ui/Spacer";
import { Screen } from "@/src/components/layout/Screen";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/utils/digits";
import { useIntroStore } from "../state/introStore";

type IntroSlide = {
  icon: string;
  title: string;
  body: string;
};

const SLIDES: IntroSlide[] = [
  {
    icon: "MapPin",
    title: "سلامتِ شما، منظم و روشن",
    body: "ثبت داروها، اندازه‌گیری‌ها و علائم روزمره ساده می‌شود؛ همه‌چیز مرتب و در یک نگاه.",
  },
  {
    icon: "BellRing",
    title: "درمان و یادآورها، زیر کنترل",
    body: "یادآورهای دقیق و پیگیری پیشرفت، تا چیزی از قلم نیفتد.",
  },
  {
    icon: "Users",
    title: "دانش و همراهی، هر وقت بخواهید",
    body: "مطالب آموزشی برای درک بهتر سلامت، و در صورت تمایل، اتصال به مسیر درمان عزیزانتان.",
  },
];

function ConcentricRadarHero({ icon }: { icon: string }) {
  const theme = useAppTheme();
  const ringColor = theme.isDark ? "rgba(255, 255, 255, 0.1)" : "rgba(35, 107, 101, 0.12)";
  const centerColor = theme.colors.action.primary;

  return (
    <View style={stylesStatic.radarWrapper}>
      <Svg width={280} height={280} viewBox="0 0 280 280" style={StyleSheet.absoluteFill}>
        <Circle cx="140" cy="140" r="136" stroke={ringColor} strokeWidth="1" fill="none" />
        <Circle cx="140" cy="140" r="102" stroke={ringColor} strokeWidth="1" fill="none" />
        <Circle cx="140" cy="140" r="68" stroke={ringColor} strokeWidth="1.2" fill="none" />
        <Circle cx="140" cy="140" r="38" stroke={ringColor} strokeWidth="1.4" fill="none" />
      </Svg>
      <View style={[stylesStatic.radarCenterBadge, { backgroundColor: centerColor }]}>
        <View style={stylesStatic.radarInnerRing}>
          <AppIcon name={icon as any} size={24} color="#FFFFFF" />
        </View>
      </View>
    </View>
  );
}

export function IntroScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const markSeen = useIntroStore((s) => s.markSeen);
  const [index, setIndex] = useState(0);

  const slide = SLIDES[index];
  const isLast = index === SLIDES.length - 1;

  const finish = () => {
    void markSeen();
  };

  const back = () => setIndex((i) => Math.max(0, i - 1));
  const next = () => (isLast ? finish() : setIndex((i) => i + 1));

  return (
    <Screen>
      <View style={styles.page}>
        <View style={styles.topBar}>
          {index > 0 ? (
            <IconButton
              icon="ChevronRight"
              variant="ghost"
              onPress={back}
              accessibilityRole="button"
              accessibilityLabel="اسلاید قبلی"
            />
          ) : (
            <View style={styles.topBarSpacer} />
          )}
        </View>

        <AnimatedView key={index} enter="fadeUp" style={styles.heroContainer}>
          <ConcentricRadarHero icon={slide.icon} />
          <Spacer size={36} />
          <AppText variant="displayMd" align="center" weight="bold">
            {slide.title}
          </AppText>
          <Spacer size={12} />
          <AppText variant="bodyMd" color="secondary" align="center" style={styles.bodyText}>
            {slide.body}
          </AppText>
        </AnimatedView>

        <View
          style={styles.dotsRow}
          accessibilityRole="progressbar"
          accessibilityLabel={`صفحه ${toPersianDigits(index + 1)} از ${toPersianDigits(SLIDES.length)}`}
        >
          {SLIDES.map((_, i) => (
            <View
              key={i}
              style={[styles.dot, i === index ? styles.dotActive : null]}
            />
          ))}
        </View>

        <Spacer size={28} />

        <View style={styles.actionsRow}>
          <Pressable
            onPress={finish}
            style={({ pressed }) => [
              styles.skipButton,
              pressed && { opacity: 0.7 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="رد کردن"
          >
            <AppText variant="labelLg" weight="semibold" color="secondary">
              رد کردن
            </AppText>
          </Pressable>

          <Button
            title={isLast ? "شروع کنید" : "ادامه"}
            onPress={next}
            size="lg"
            style={styles.nextButton}
          />
        </View>
        <Spacer size={12} />
      </View>
    </Screen>
  );
}

const stylesStatic = StyleSheet.create({
  radarWrapper: {
    width: 280,
    height: 280,
    alignItems: "center",
    justifyContent: "center",
  },
  radarCenterBadge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  radarInnerRing: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
});

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    page: {
      flex: 1,
      paddingHorizontal: theme.spacing.xl,
    },
    topBar: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      minHeight: 44,
    },
    topBarSpacer: {
      width: 44,
      height: 44,
    },
    heroContainer: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: theme.spacing.sm,
    },
    bodyText: {
      lineHeight: 24,
      paddingHorizontal: theme.spacing.md,
    },
    dotsRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.xs,
      minHeight: 16,
    },
    dot: {
      width: 7,
      height: 7,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.border.secondary,
    },
    dotActive: {
      width: 22,
      backgroundColor: theme.colors.action.primary,
    },
    actionsRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
    },
    skipButton: {
      minWidth: 100,
      height: 52,
      borderRadius: theme.radius.pill,
      borderWidth: 1.5,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.isDark ? theme.colors.background.surface : "#FFFFFF",
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: theme.spacing.lg,
    },
    nextButton: {
      flex: 1,
      borderRadius: theme.radius.pill,
      height: 52,
    },
  });
