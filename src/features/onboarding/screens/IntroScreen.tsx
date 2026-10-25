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
import { StyleSheet, View } from "react-native";

import { Illustration, type IllustrationName } from "@/src/components/illustration";
import { AnimatedView } from "@/src/components/motion/AnimatedView";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { IconButton } from "@/src/components/ui/IconButton";
import { Spacer } from "@/src/components/ui/Spacer";
import { Screen } from "@/src/components/layout/Screen";
import { TextButton } from "@/src/components/ui/TextButton";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/utils/digits";
import { useIntroStore } from "../state/introStore";

/** One slide's content — the illustration IS the hero; icon stays as fallback. */
type IntroSlide = {
  icon: string;
  illustration: IllustrationName;
  title: string;
  body: string;
};

const SLIDES: IntroSlide[] = [
  {
    icon: "HeartPulse",
    illustration: "welcome" as const,
    title: "سلامتِ شما، منظم و روشن",
    body: "ثبت داروها، اندازه‌گیری‌ها و علائم روزمره ساده می‌شود؛ همه‌چیز مرتب و در یک نگاه.",
  },
  {
    icon: "BellRing",
    illustration: "reminder" as const,
    title: "درمان و یادآورها، زیر کنترل",
    body: "یادآورهای دقیق و پیگیری پیشرفت، تا چیزی از قلم نیفتد.",
  },
  {
    icon: "Users",
    illustration: "connect" as const,
    title: "دانش و همراهی، هر وقت بخواهید",
    body: "مطالب آموزشی برای درک بهتر سلامت، و در صورت تمایل، اتصال به مسیر درمان عزیزانتان.",
  },
];

export function IntroScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const markSeen = useIntroStore((s) => s.markSeen);
  const [index, setIndex] = useState(0);

  const slide = SLIDES[index];
  const isLast = index === SLIDES.length - 1;

  /** Skip and finish are the same truthful exit: the intro is done. */
  const finish = () => {
    void markSeen();
    // No manual navigation: RootNavigator re-keys to the auth phase
    // as soon as `seen` flips, exactly like every other phase switch.
  };

  const back = () => setIndex((i) => Math.max(0, i - 1));
  const next = () => (isLast ? finish() : setIndex((i) => i + 1));

  return (
    <Screen>
      <View style={[styles.page]}>
        <View style={styles.topBar}>
          {/* RTL back: the logical "previous" direction points right. */}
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
          <TextButton label="رد کردن" onPress={finish} variant="secondary" />
        </View>

        {/* Keyed by index: each slide enters with the calm fadeUp preset —
            a transition-category motion that collapses to instant under
            reduced motion (P2 infrastructure). */}
        <AnimatedView key={index} enter="fadeUp" style={styles.heroContainer}>
          <Illustration name={slide.illustration} size="lg" />
          <Spacer size={40} />
          <AppText variant="displayMd" align="center">
            {slide.title}
          </AppText>
          <Spacer size={12} />
          <AppText variant="bodyMd" color="secondary" align="center">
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

        <Spacer size={16} />
        <Button
          title={isLast ? "شروع کنید" : "ادامه"}
          onPress={next}
          fullWidth
          size="lg"
        />
      </View>
    </Screen>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    page: {
      flex: 1,
      paddingHorizontal: theme.spacing.xxl,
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
      paddingHorizontal: theme.spacing.md,
    },
    heroCircle: {
      width: 120,
      height: 120,
      borderRadius: theme.radius.xl,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.action.primaryFaint,
    },
    dotsRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.xs,
      minHeight: 16,
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.border.secondary,
    },
    dotActive: {
      width: 20,
      backgroundColor: theme.colors.action.primary,
    },
  });
