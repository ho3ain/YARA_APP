import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { ProgressAvatar } from "@/src/features/progress/components/ProgressAvatar";
import { AnimatedView } from "@/src/components/motion/AnimatedView";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { toPersianDigits } from "@/src/utils/digits";

import type { ProfileIdentity } from "../hooks/useProfileIdentity";
import { ProfileCardAction, ProfileCardFooter } from "./ProfileCardParts";

type Props = {
  identity: ProfileIdentity;
  /** `null` → this role has no profile editor, so nothing is offered. */
  onEdit: (() => void) | null;
  onComplete: () => void;
  onDetails: () => void;
  /** P6 — opens the canonical avatar picker (patient role: the record owns
   * `avatar_color`/`avatar_icon`). `null`/absent → the affordance is hidden,
   * never rendered disabled: roles without avatar fields see nothing. */
  onAvatarChange?: (() => void) | null;
};

/**
 * Section A — who this account belongs to.
 *
 * The card is the only one on the screen with a face in it, so it carries the
 * page's weight: avatar first (rightmost in RTL), name at `headingMd`, nickname
 * and role stepping down from there. Nothing else competes — no framed alert for
 * an unfinished profile, just one quiet meter with the server's own percentage
 * and one action that fixes it.
 *
 * The avatar is the app's only avatar component (`ProgressAvatar`): it shows
 * `profile_picture_url` when the backend has one, falls back to the stored
 * `avatar_color` / `avatar_icon`, and to initials after that.
 */
export function ProfileIdentityCard({
  identity,
  onEdit,
  onComplete,
  onDetails,
  onAvatarChange,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const completion = identity.completion;
  const missingRecord = identity.createTarget !== null;
  const incomplete = missingRecord || (completion !== null && !completion.isComplete);

  const metaLine = identity.memberSince
    ? `${identity.roleLabel} · عضو از ${identity.memberSince}`
    : identity.roleLabel;

  const primaryLabel = incomplete ? "تکمیل پروفایل" : "ویرایش پروفایل";
  const onPrimary = incomplete ? onComplete : (onEdit ?? onDetails);

  return (
    <Card style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.avatarColumn}>
          {/* B3 (§17) — avatar→profile continuity, the light implementation:
              the 64dp avatar settles in with the canonical `pop` spring, so
              arriving from the 36dp header avatar reads as ONE avatar growing
              into place — not a new screen. Deliberately NOT a true
              shared-element: that needs cross-screen measurement or a new
              dependency (docs/ui-ux/BUCKET-B.md §B3). Pure entrance = failure-
              safe (navigation never depends on it); reduced motion → instant. */}
          <AnimatedView enter="pop" duration="normal">
            <ProgressAvatar
              person={identity.avatar}
              size={64}
              accessibilityLabel={identity.displayName}
            />
          </AnimatedView>
          {onAvatarChange ? (
            <AppText
              variant="labelSm"
              color="info"
              accessibilityRole="button"
              accessibilityLabel="تغییر آواتار"
              onPress={onAvatarChange}
            >
              تغییر آواتار
            </AppText>
          ) : null}
        </View>

        <View style={styles.names}>
          {/* Every text in the hub states its side: the app is mirrored by hand
              (no `forceRTL`), and a `Text` that is wider than its content follows
              the *device locale* when alignment is left to `auto`. */}
          {/* Two lines, not one: a long Persian name is a real name, and
              ellipsising it is the one thing the card must not do. */}
          <AppText variant="headingMd" align="right" numberOfLines={2}>
            {identity.displayName}
          </AppText>

          {identity.nickname ? (
            <AppText variant="bodySm" color="secondary" align="right" numberOfLines={1}>
              {`«${identity.nickname}»`}
            </AppText>
          ) : null}

          <AppText variant="captionMd" color="tertiary" align="right" numberOfLines={1}>
            {metaLine}
          </AppText>
        </View>
      </View>

      {/* Not an alert box: a state of the record, with the score the backend
          computed and the one action that changes it. The meter is the same
          component in both roles — a thin filled track, no badge, no warning
          colour: an unfinished profile is a to-do, not an error. */}
      {incomplete ? (
        <View style={styles.completion}>
          <AppText variant="bodySm" color="secondary" align="right">
            {completion && !missingRecord
              ? `پروفایل شما ${toPersianDigits(completion.percentage)}٪ کامل شده است`
              : "پروفایل شما هنوز کامل نشده است"}
          </AppText>

          {completion && !missingRecord ? (
            <View style={styles.meterTrack}>
              <View
                style={[
                  styles.meterFill,
                  {
                    width: `${Math.max(4, Math.min(100, completion.percentage))}%`,
                    backgroundColor: theme.colors.action.primary,
                  },
                ]}
              />
            </View>
          ) : null}
        </View>
      ) : null}

      <ProfileCardFooter align="leading">
        {onEdit || incomplete ? (
          <Button
            title={primaryLabel}
            variant="outline"
            size="sm"
            onPress={onPrimary}
          />
        ) : null}
        <ProfileCardAction
          label="جزئیات حساب"
          emphasis="quiet"
          fill={false}
          onPress={onDetails}
        />
      </ProfileCardFooter>
    </Card>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    card: { gap: theme.spacing.md },
    avatarColumn: {
      alignItems: "center",
      gap: theme.spacing.xxs,
    },
    topRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
    },
    names: { flex: 1, gap: theme.spacing.xxs },
    completion: { gap: theme.spacing.sm },
    // A real reading of a real percentage — 6px tall, one color, no decoration.
    meterTrack: {
      flexDirection: "row-reverse",
      // Explicit, so the bar is a bar whatever the parent's cross-axis alignment.
      width: "100%",
      height: 6,
      borderRadius: theme.radius.pill,
      // Not `background.secondary`: in dark mode that is the card's own colour and
      // the empty part of the meter would vanish.
      backgroundColor: theme.colors.border.primary,
      overflow: "hidden",
    },
    meterFill: { height: 6, borderRadius: theme.radius.pill },
  });
}
