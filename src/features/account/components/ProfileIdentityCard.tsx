import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { TextButton } from "@/src/components/ui/TextButton";
import { ProgressAvatar } from "@/src/features/progress/components/ProgressAvatar";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { toPersianDigits } from "@/src/utils/digits";

import type { ProfileIdentity } from "../hooks/useProfileIdentity";

type Props = {
  identity: ProfileIdentity;
  /** `null` → this role has no profile editor (a doctor/pharmacist account). */
  onEdit: (() => void) | null;
  onComplete: () => void;
  onDetails: () => void;
};

/**
 * Section A — who this account belongs to.
 *
 * Avatar on the right, name block on the left (`row-reverse`, the way every RTL
 * row in this app is built), and exactly one call to action: «تکمیل پروفایل»
 * while the profile is unfinished, «ویرایش پروفایل» once it is not. «جزئیات
 * حساب» stays a quiet text link so the card never competes with itself.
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
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const incomplete =
    identity.createTarget !== null ||
    (identity.completion !== null && !identity.completion.isComplete);

  const metaLine = identity.memberSince
    ? `${identity.roleLabel} · عضو از ${identity.memberSince}`
    : identity.roleLabel;

  const notice = identity.completion
    ? `پروفایل شما کامل نیست — ${toPersianDigits(
        identity.completion.percentage,
      )}٪ پر شده است.`
    : "پروفایل شما کامل نیست.";

  return (
    <Card style={styles.card}>
      <View style={styles.topRow}>
        <ProgressAvatar
          person={identity.avatar}
          size={56}
          accessibilityLabel={identity.displayName}
        />

        <View style={styles.names}>
          <AppText variant="headingMd" numberOfLines={1}>
            {identity.displayName}
          </AppText>

          {identity.nickname ? (
            <AppText variant="bodySm" color="secondary" numberOfLines={1}>
              {`«${identity.nickname}»`}
            </AppText>
          ) : null}

          <AppText variant="captionMd" color="tertiary" numberOfLines={1}>
            {metaLine}
          </AppText>
        </View>
      </View>

      {incomplete ? (
        <View style={styles.notice}>
          <View style={styles.noticeRow}>
            <AppIcon
              name="AlertCircle"
              size={theme.icons.sm}
              color={theme.colors.status.warning}
            />
            <AppText variant="bodySm" color="secondary" style={styles.noticeText}>
              {notice}
            </AppText>
          </View>
          <Button
            title="تکمیل پروفایل"
            variant="outline"
            size="sm"
            onPress={onComplete}
          />
        </View>
      ) : null}

      <View style={styles.actions}>
        {onEdit && !incomplete ? (
          <TextButton label="ویرایش پروفایل" onPress={onEdit} />
        ) : null}
        <TextButton
          label="جزئیات حساب"
          variant="secondary"
          onPress={onDetails}
        />
      </View>
    </Card>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    card: { gap: theme.spacing.md },
    topRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
    },
    names: { flex: 1, gap: theme.spacing.xxs },
    notice: { gap: theme.spacing.sm },
    noticeRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    noticeText: { flex: 1 },
    // End-aligned in RTL (the left edge), so the links read as secondary.
    actions: {
      flexDirection: "row-reverse",
      justifyContent: "flex-end",
      alignItems: "center",
      gap: theme.spacing.lg,
    },
  });
}
