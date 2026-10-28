import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Share, StyleSheet, Switch, TextInput, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Chip } from "@/src/components/ui/Chip";
import {
  progressErrorMessage,
  type GeneratedShareCode,
  type ProgressTab,
  type ShareCodeView,
} from "@/src/lib/api/endpoints/progress";
import { Routes } from "@/src/navigation";
import type { ProgressStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { toPersianDigits } from "@/src/utils/digits";

import { FlowPersonPicker } from "../components/FlowPersonPicker";
import {
  useCreateProgressShareCode,
  useProgressPersons,
  useProgressShareCodes,
  useProgressSubject,
  useRedeemProgressShareCode,
  useRevokeProgressShareCode,
} from "../hooks/useProgress";
import { useProgressStore } from "../state/progressStore";
import { PROGRESS_TAB_LABELS_FA } from "../components/progressTabLabels";
import { formatCountdownFa } from "../utils/progressFormat";
import { isProgressCodeFormat, sanitizeCodeInput } from "../utils/progressValidation";

type Nav = NativeStackNavigationProp<ProgressStackParamList, "Progress.OnlineView">;

const EXPIRY_CHOICES = [15, 60, 240, 1440] as const;
const ALL_TABS: ProgressTab[] = ["medications", "measurements", "activities", "symptoms"];

/**
 * View online — issue (or enter) a 6-digit code.
 *
 * The code itself is generated, hashed, rate-limited and expired by the backend
 * (`ConnectionCodeService` + `ProgressShareCodeService`); the app only displays
 * what came back, in the exact shape the response carried. Security numbers —
 * expiry, single use, remaining uses — are shown because a 10^6 keyspace is
 * only safe while those limits are visible and revocable.
 */
export function ProgressOnlineViewScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const navigation = useNavigation<Nav>();

  const persons = useProgressPersons();
  const storedPatientId = useProgressStore((state) => state.patientId);
  const { patientId } = useProgressSubject(persons.data, storedPatientId);
  const selectedPerson = useMemo(
    () => persons.data?.find((person) => person.patient_id === patientId) ?? persons.data?.[0] ?? null,
    [patientId, persons.data],
  );

  const [scopes, setScopes] = useState<ProgressTab[]>(ALL_TABS);
  const [expiresInMinutes, setExpiresInMinutes] = useState<number>(15);
  const [singleUse, setSingleUse] = useState(true);
  const [recipientLabel, setRecipientLabel] = useState("");
  const [issued, setIssued] = useState<GeneratedShareCode | null>(null);
  const [redeemCode, setRedeemCode] = useState("");

  const permitted = selectedPerson?.permitted_tabs ?? [];

  useEffect(() => {
    // Never offer a tab the person's record does not allow: the server filters
    // this again, but a selectable-but-denied chip would be a false promise.
    if (!permitted.length) {
      setScopes([]);
      return;
    }
    setScopes((prev) => (prev.length ? prev.filter((tab) => permitted.includes(tab)) : permitted));
  }, [permitted.join("|")]);

  const create = useCreateProgressShareCode(patientId);
  const list = useProgressShareCodes(patientId, Boolean(selectedPerson));
  const revoke = useRevokeProgressShareCode(patientId);
  const redeem = useRedeemProgressShareCode();

  const generate = useCallback(() => {
    setIssued(null);
    create.mutate(
      {
        scopes: scopes.length ? scopes : undefined,
        expires_in_minutes: expiresInMinutes,
        single_use: singleUse,
        recipient_label: recipientLabel.trim() ? recipientLabel.trim() : undefined,
      },
      { onSuccess: (response) => setIssued(response) },
    );
  }, [create, expiresInMinutes, recipientLabel, scopes, singleUse]);

  const share = useCallback(async () => {
    if (!issued) return;
    try {
      await Share.share({
        message: `کد مشاهدهٔ آنلاین پیشرفت سلامت: ${issued.code}`,
      });
    } catch {
      // Share sheet dismissed — nothing to report.
    }
  }, [issued]);

  const redeemNow = useCallback(() => {
    const code = redeemCode.replace(/\D/g, "");
    if (!isProgressCodeFormat(code)) return;
    redeem.mutate(code, {
      // The granted view is opened with the code itself: the backend issues no
      // session token, so every later read re-presents it and revocation bites
      // on the next request.
      onSuccess: () => navigation.navigate(Routes.Progress.GrantedView, { code }),
    });
  }, [navigation, redeem, redeemCode]);

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background.primary }]}>
      <View style={styles.headerRow}>
        <Pressable
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="بازگشت"
          hitSlop={10}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
        >
          <AppIcon name="ArrowRight" size={theme.icons.md} color={theme.colors.text.primary} />
        </Pressable>
        <View style={styles.headerText}>
          <AppText variant="headingMd">مشاهده آنلاین</AppText>
          <AppText variant="captionSm" color="tertiary" numberOfLines={2}>
            کد ۶ رقمی برای کسی بسازید که می‌خواهید پیشرفت شما را ببیند.
          </AppText>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <FlowPersonPicker
          label="پیشرفت چه کسی؟"
          persons={persons.data}
          selected={selectedPerson}
          isLoading={persons.isPending}
          errorMessage={persons.error ? progressErrorMessage(persons.error, "لیست افراد دریافت نشد.") : null}
          onRetry={() => void persons.refetch()}
          onSelect={(person) => {
            useProgressStore.getState().setPatient(person.patient_id);
            setIssued(null);
          }}
          showTabs
        />

        <Card padding="md" style={styles.block}>
          <AppText variant="labelLg">کدام بخش‌ها دیده شوند؟</AppText>
          <View style={styles.chips}>
            {ALL_TABS.map((tab) => {
              const enabled = permitted.includes(tab);
              const picked = scopes.includes(tab);
              return (
                <Pressable
                  key={tab}
                  disabled={!enabled}
                  onPress={() =>
                    setScopes((prev) => (prev.includes(tab) ? prev.filter((item) => item !== tab) : [...prev, tab]))
                  }
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: picked, disabled: !enabled }}
                  style={({ pressed }) => [styles.chipBox, pressed && styles.pressed, !enabled && styles.disabled]}
                >
                  <Chip
                    label={PROGRESS_TAB_LABELS_FA[tab]}
                    variant={picked ? "info" : "neutral"}
                    icon={picked ? "Check" : enabled ? "Circle" : "Lock"}
                  />
                </Pressable>
              );
            })}
          </View>
          <AppText variant="captionSm" color="tertiary">
            دسترسی فقط‌خواندنی است؛ هیچ داده‌ای با این کد تغییر نمی‌کند.
          </AppText>

          <View style={styles.divider} />

          <AppText variant="labelLg">انقضای کد</AppText>
          <View style={styles.chips}>
            {EXPIRY_CHOICES.map((minutes) => (
              <Pressable
                key={minutes}
                onPress={() => setExpiresInMinutes(minutes)}
                accessibilityRole="radio"
                accessibilityState={{ selected: minutes === expiresInMinutes }}
                style={({ pressed }) => [styles.chipBox, pressed && styles.pressed]}
              >
                <Chip label={expiryLabel(minutes)} variant={minutes === expiresInMinutes ? "info" : "neutral"} />
              </Pressable>
            ))}
          </View>

          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <AppText variant="bodySm">یک‌بارمصرف باشد</AppText>
              <AppText variant="captionSm" color="tertiary">
                بعد از یک بار استفاده باطل می‌شود و باید کد تازه‌ای بسازید.
              </AppText>
            </View>
            <Switch
              value={singleUse}
              onValueChange={setSingleUse}
              accessibilityRole="switch"
              accessibilityLabel="یک‌بارمصرف بودن کد"
            />
          </View>

          <TextInput
            value={recipientLabel}
            onChangeText={setRecipientLabel}
            placeholder="برای چه کسی؟ (اختیاری)"
            placeholderTextColor={theme.colors.text.disabled}
            maxLength={160}
            style={[styles.textInput, { color: theme.colors.text.primary, backgroundColor: theme.colors.background.secondary }]}
            accessibilityLabel="برچسب گیرنده"
          />

          <Button
            title={create.isPending ? "در حال ساخت کد…" : "ساخت کد ۶ رقمی"}
            onPress={generate}
            loading={create.isPending}
            disabled={!selectedPerson || scopes.length === 0}
            leftIcon="KeyRound"
            fullWidth
          />
          {create.isError ? (
            <AppText variant="captionMd" color="error">
              {progressErrorMessage(create.error, "ساخت کد ناموفق بود.")}
            </AppText>
          ) : null}
          {selectedPerson && scopes.length === 0 ? (
            <AppText variant="captionSm" color="warning">
              برای ساخت کد دست‌کم یک بخش را انتخاب کنید.
            </AppText>
          ) : null}
        </Card>

        {issued ? (
          <IssuedCodeCard
            issued={issued}
            onShare={share}
            onDismiss={() => setIssued(null)}
            onRevoke={() =>
              revoke.mutate(issued.view.code_id, {
                onSuccess: () => {
                  setIssued(null);
                  void list.refetch();
                },
              })
            }
            revoking={revoke.isPending}
          />
        ) : null}

        <ActiveCodesCard
          codes={list.data ?? []}
          loading={persons.isPending || (Boolean(selectedPerson) && list.isPending)}
          onRevoke={(id) =>
            revoke.mutate(id, {
              onSuccess: () => void list.refetch(),
            })
          }
          revoking={revoke.isPending}
        />

        <Card padding="md" style={styles.block}>
          <AppText variant="labelLg">کدی که به شما داده‌اند را وارد کنید</AppText>
          <View style={styles.redeemRow}>
            <TextInput
              value={redeemCode}
              onChangeText={(next) => setRedeemCode(sanitizeCodeInput(next))}
              keyboardType="number-pad"
              placeholder="۴۸۰۲۱۳"
              placeholderTextColor={theme.colors.text.disabled}
              maxLength={6}
              style={[
                styles.codeInput,
                {
                  color: theme.colors.text.primary,
                  backgroundColor: theme.colors.background.secondary,
                  borderColor: redeem.isError ? theme.colors.status.error : theme.colors.border.primary,
                },
              ]}
              accessibilityLabel="کد ۶ رقمی"
            />
            <Button
              title="مشاهده"
              onPress={redeemNow}
              loading={redeem.isPending}
              disabled={!isProgressCodeFormat(redeemCode)}
              style={{ minWidth: 110 }}
            />
          </View>
          {redeem.isError ? (
            <AppText variant="captionMd" color="error">
              {progressErrorMessage(redeem.error, "کد معتبر نیست یا مهلت آن تمام شده است.")}
            </AppText>
          ) : (
            <AppText variant="captionSm" color="tertiary">
              تلاش‌های ناموفق محدودیت دارند؛ پس از چند خطای پی‌در‌پی، کد موقتاً قفل می‌شود.
            </AppText>
          )}
        </Card>
      </ScrollView>
    </View>
  );
}

function IssuedCodeCard({
  issued,
  onShare,
  onRevoke,
  onDismiss,
  revoking,
}: {
  issued: GeneratedShareCode;
  onShare: () => void;
  onRevoke: () => void;
  onDismiss: () => void;
  revoking: boolean;
}) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const remaining = formatCountdownFa(issued.view.expires_at, now);
  const expired = remaining === "منقضی شده";

  return (
    <Card padding="lg" style={[styles.block, { borderColor: theme.colors.action.primary }]}>
      <AppText variant="labelLg">کد شما</AppText>
      <AppText variant="captionSm" color="tertiary">
        این کد فقط یک‌بار نمایش داده می‌شود و در سرور به‌صورت هش نگهداری می‌شود.
      </AppText>

      <AppText selectable variant="displayMd" align="center" style={styles.code} accessibilityLabel={`کد ${issued.code.split("").join(" ")}`}>
        {toPersianDigits(issued.code)}
      </AppText>

      <View style={styles.limits}>
        <Limit icon="Clock" label={`اعتبار: ${expired ? "منقضی شده" : remaining}`} tone={expired ? "error" : "info"} />
        <Limit
          icon="Repeat"
          label={issued.view.single_use ? "یک‌بارمصرف" : `چندبارمصرف · ${usesLabel(issued.view.uses_remaining)}`}
          tone="neutral"
        />
        <Limit icon="Lock" label="فقط‌خواندنی" tone="neutral" />
        <Limit icon="Eye" label={scopeLabel(issued.view.scopes)} tone="neutral" />
      </View>

      <AppText variant="captionMd" color="secondary">
        این کد را در اپلیکیشن سلامتِ دستگاه طرف مقابل، در همان بخش «مشاهده آنلاین»، وارد کنند. کد داده‌ای را
        همراه ندارد؛ فقط مجاز می‌کند.
      </AppText>

      <View style={styles.cardActions}>
        <Button title="کپی/ارسال کد" variant="outline" size="sm" leftIcon="Share2" onPress={onShare} style={{ flex: 1 }} />
        <Button
          title={revoking ? "در حال ابطال…" : "ابطال کد"}
          variant="ghost"
          size="sm"
          leftIcon="Trash2"
          onPress={onRevoke}
          disabled={revoking}
        />
      </View>

      <AppText
        variant="labelMd"
        color="tertiary"
        align="center"
        onPress={onDismiss}
        accessibilityRole="button"
        accessibilityLabel="بستن این کارت"
      >
        بستن
      </AppText>
    </Card>
  );
}

function ActiveCodesCard({
  codes,
  loading,
  onRevoke,
  revoking,
}: {
  codes: ShareCodeView[];
  loading: boolean;
  onRevoke: (id: string) => void;
  revoking: boolean;
}) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const active = codes.filter((code) => (code.status ?? "active") === "active");

  if (loading) {
    return (
      <Card padding="md" style={styles.block}>
        <AppText variant="captionMd" color="tertiary">
          در حال خواندن کدهای فعال…
        </AppText>
      </Card>
    );
  }

  if (!active.length) return null;

  return (
    <Card padding="md" style={styles.block}>
      <AppText variant="labelLg">{`کدهای فعال (${toPersianDigits(active.length)})`}</AppText>
      {active.map((code) => (
        <View key={code.code_id} style={[styles.codeRow, { borderColor: theme.colors.border.secondary }]}>
          <View style={{ flex: 1, gap: theme.spacing.xxs }}>
            <AppText variant="bodySm">{code.subject.display_name}</AppText>
            <AppText variant="captionSm" color="tertiary">
              {`${scopeLabel(code.scopes)} · ${code.single_use ? "یک‌بارمصرف" : "چندبارمصرف"} · اعتبار تا ${formatCountdownFa(code.expires_at)}`}
            </AppText>
          </View>
          <AppText
            variant="labelMd"
            color="error"
            onPress={() => onRevoke(code.code_id)}
            accessibilityRole="button"
            accessibilityLabel={`ابطال کد ${code.code_id.slice(0, 8)}`}
            style={revoking ? { opacity: 0.5 } : undefined}
          >
            ابطال
          </AppText>
        </View>
      ))}
      <AppText variant="captionSm" color="tertiary">
        با ابطال، دسترسی از درخواست بعدی قطع می‌شود (نشست یا توکنی نگهداری نمی‌شود).
      </AppText>
    </Card>
  );
}

function Limit({
  icon,
  label,
  tone,
}: {
  icon: "Clock" | "Repeat" | "Lock" | "Eye";
  label: string;
  tone: "neutral" | "info" | "error";
}) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const color =
    tone === "error" ? theme.colors.status.error : tone === "info" ? theme.colors.status.info : theme.colors.text.secondary;
  return (
    <View style={styles.limit}>
      <AppIcon name={icon} size={13} color={color} />
      <AppText variant="captionSm" style={{ color, flex: 1 }}>
        {label}
      </AppText>
    </View>
  );
}

function expiryLabel(minutes: number): string {
  if (minutes < 60) return `${toPersianDigits(minutes)} دقیقه`;
  if (minutes < 1440) return `${toPersianDigits(minutes / 60)} ساعت`;
  return `${toPersianDigits(minutes / 1440)} روز`;
}

function usesLabel(remaining: number | null | undefined): string {
  if (remaining === null || remaining === undefined) return "بدون محدودیت بار";
  return `${toPersianDigits(remaining)} بار دیگر`;
}

function scopeLabel(scopes: ProgressTab[]): string {
  if (!scopes?.length) return "بدون بخش";
  if (scopes.length === ALL_TABS.length) return "همهٔ بخش‌ها";
  return scopes.map((tab) => PROGRESS_TAB_LABELS_FA[tab]).join("، ");
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    screen: { flex: 1 },
    headerRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.lg,
      paddingBottom: theme.spacing.sm,
    },
    headerText: { flex: 1, gap: theme.spacing.xxs },
    backButton: {
      width: 40,
      height: 40,
      borderRadius: theme.radius.full,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    content: { padding: theme.spacing.lg, paddingBottom: theme.spacing["6xl"], gap: theme.spacing.lg },
    block: { gap: theme.spacing.sm },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm },
    chipBox: { borderRadius: theme.radius.pill },
    pressed: { opacity: theme.motion.pressed.opacity },
    disabled: { opacity: 0.4 },
    divider: { height: 1, backgroundColor: theme.colors.border.secondary, marginVertical: theme.spacing.xs },
    switchRow: { flexDirection: "row", alignItems: "center", gap: theme.spacing.md },
    textInput: {
      minHeight: 48,
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing.md,
      fontFamily: theme.typography.fontFamily.persian,
      fontSize: theme.typography.body.md.fontSize,
    },
    code: {
      letterSpacing: 6,
      paddingVertical: theme.spacing.md,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.background.secondary,
      includeFontPadding: false,
    },
    limits: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm },
    limit: { flexDirection: "row", alignItems: "center", gap: theme.spacing.xs, minWidth: "46%", flex: 1 },
    cardActions: { flexDirection: "row", alignItems: "center", gap: theme.spacing.sm },
    redeemRow: { flexDirection: "row", alignItems: "center", gap: theme.spacing.md },
    codeInput: {
      flex: 1,
      minHeight: 52,
      borderWidth: 1,
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing.md,
      fontSize: theme.typography.heading.lg.fontSize,
      letterSpacing: 6,
      textAlign: "center",
      fontFamily: theme.typography.fontFamily.english,
    },
    codeRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
  });
}
