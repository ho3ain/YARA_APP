import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AnimatedView } from "@/src/components/motion/AnimatedView";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { ProgressAvatar } from "@/src/features/progress/components/ProgressAvatar";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import type { ProfileIdentity } from "../hooks/useProfileIdentity";

type Props = {
  identity: ProfileIdentity;
  /**
   * The whole card is one door to the account details page. There is no second
   * "edit" button on it: two controls leading to the same screen is exactly the
   * ambiguity this card is meant to remove.
   */
  onOpen?: () => void;
  onEdit?: () => void;
  onComplete?: () => void;
  onDetails?: () => void;
  /** P6 — opens the canonical avatar picker. `null`/absent → not rendered. */
  onAvatarChange?: (() => void) | null;
  /** No profile record yet (onboarding skipped) — one honest way to create it. */
  onCreate?: (() => void) | null;
  hasAttachedCallout?: boolean;
};

/**
 * The account card — who this account belongs to, and the way into its details.
 *
 * It sits on the *tinted* well (`background.tinted`) rather than a white card:
 * on the mist background a white block reads as one more panel, while a warm
 * well one step under the page reads as the page's own header — the thing you
 * look at first, with everything else stacked beneath it.
 *
 * What it shows is deliberately short: avatar, name, nickname (only when it
 * adds something), the account identifier, and a chevron. No percentage, no
 * badge, no role/member-since table — the completion callout owns progress and
 * the details page owns metadata. Every value comes from the stores the app
 * already hydrated; nothing here is fetched or guessed.
 *
 * A missing name is a real state, not an error: the card says «پروفایلتان
 * کامل نشده» in the name's place and offers the create flow, instead of
 * printing an email where a person's name belongs.
 */
export function ProfileIdentityCard({ identity, onOpen, onDetails, onAvatarChange, onCreate, hasAttachedCallout = false }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const hasName = Boolean(identity.displayName) && identity.displayName !== "کاربر" && identity.displayName !== identity.email;
  const identifier = identity.email.trim();

  return (
    <AnimatedView enter="fadeUp">
      <Pressable
        onPress={onOpen ?? onDetails}
        accessibilityRole="button"
        accessibilityLabel={
          hasName
            ? `حساب کاربری ${identity.displayName}. مشاهدهٔ اطلاعات حساب`
            : "حساب کاربری. مشاهدهٔ اطلاعات حساب"
        }
        testID="account-card"
        style={({ pressed }) => [styles.card, hasAttachedCallout && styles.attached, pressed && styles.pressed]}
      >
        <View style={styles.row}>
          <View style={styles.avatarColumn}>
            {/* B3 (§17) — avatar→profile continuity: the 64dp avatar settles in
                with the canonical `pop` spring, so arriving from the 36dp header
                avatar reads as ONE avatar growing into place. Pure entrance =
                failure-safe; reduced motion → instant. */}
            <AnimatedView enter="pop" duration="normal">
              <ProgressAvatar
                person={identity.avatar}
                size={64}
                accessibilityLabel={hasName ? identity.displayName : "آواتار حساب"}
              />
            </AnimatedView>
            {onAvatarChange ? (
              <AppText
                variant="labelSm"
                color="info"
                align="center"
                accessibilityRole="button"
                accessibilityLabel="تغییر آواتار"
                onPress={onAvatarChange}
              >
                تغییر آواتار
              </AppText>
            ) : null}
          </View>

          <View style={styles.texts}>
            {hasName ? (
              /* Two lines, not one: a long Persian name is a real name, and
                 ellipsising it is the one thing this card must not do. */
              <AppText variant="headingMd" align="right" numberOfLines={2}>
                {identity.displayName}
              </AppText>
            ) : (
              <AppText variant="headingSm" align="right" numberOfLines={2}>
                پروفایل شما هنوز کامل نشده
              </AppText>
            )}

            {identity.nickname ? (
              <AppText variant="bodySm" color="secondary" align="right" numberOfLines={1}>
                {`«${identity.nickname}»`}
              </AppText>
            ) : null}

            {identifier ? (
              /* The account email, when available (not a verification claim).
                 Latin glyphs, so the English family and an explicit end
                 alignment — never a reversed string. */
              <AppText
                variant="captionMd"
                color="tertiary"
                align="right"
                family="english"
                numberOfLines={1}
              >
                {identifier}
              </AppText>
            ) : null}

            {!hasName && onCreate ? (
              <AppText
                variant="labelMd"
                color="info"
                align="right"
                accessibilityRole="button"
                accessibilityLabel="ساخت پروفایل"
                onPress={onCreate}
                style={styles.createAction}
              >
                ساخت پروفایل
              </AppText>
            ) : null}
          </View>

          <AppIcon
            name="ChevronLeft"
            size={theme.icons.md}
            color={theme.colors.text.tertiary}
          />
        </View>
      </Pressable>
    </AnimatedView>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    card: {
      padding: theme.spacing.lg,
      borderRadius: theme.radius.xl,
      // The warm secondary well — visible in BOTH modes, unlike
      // `background.secondary` whose light step equals the page.
      backgroundColor: theme.colors.background.tinted,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
    },
    attached: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
    pressed: { opacity: theme.motion.pressed.opacity },
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
    },
    avatarColumn: {
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    texts: {
      flex: 1,
      minWidth: 0,
      gap: theme.spacing.xxs,
    },
    createAction: { marginTop: theme.spacing.xxs },
  });
}
