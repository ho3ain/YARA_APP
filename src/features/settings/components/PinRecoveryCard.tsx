import React, { useState } from "react";
import { View } from "react-native";

import { useAppTheme } from "@/src/theme/useAppTheme";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Input } from "@/src/components/ui/Input";
import { SettingsNote } from "@/src/components/ui/SettingsControls";
import { usePinStore } from "@/src/app/state/pinStore";
import { toLatinDigits } from "@/src/utils/digits";

/**
 * PIN recovery — the emailed-challenge flow (request → verify → reset), as one
 * reusable card driven entirely by the canonical `usePinStore` actions.
 *
 * Extracted verbatim from SecuritySettingsScreen (Phase 6): the same flow must
 * be reachable from the lock gate (PinScreen) — a person who forgot the PIN is
 * locked OUT of the settings screen the flow used to live in. One
 * implementation, two mounts; the copy and the store calls are identical.
 *
 * The recovery *destroys* the envelope (`finishRecovery` spends the verifier);
 * afterwards the account is protected-but-unenrolled (`secretMissing`), so the
 * host screen MUST route the user into PIN (re-)enrolment via `onReset`.
 */
export function PinRecoveryCard({
  onReset,
  onCancel,
}: {
  /** Called after the reset attempt; `true` = old PIN destroyed, enroll a new one now. */
  onReset: (ok: boolean) => void;
  /** When provided, a ghost cancel button is shown (back to PIN entry). */
  onCancel?: () => void;
}) {
  const theme = useAppTheme();
  const pin = usePinStore();

  const [recoveryStage, setRecoveryStage] = useState<
    "request" | "verify" | "reset"
  >("request");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <Card variant="default" padding="md" style={{ marginBottom: theme.spacing[24] }}>
      <AppText variant="headingSm" align="right">
        بازنشانی پین
      </AppText>
      <AppText
        variant="captionMd"
        color="tertiary"
        style={{ marginTop: theme.spacing.xs }}
        align="right"
      >
        پین بازیابی نمی‌شود — فقط حذف و جایگزین می‌شود. کد شش‌رقمی به ایمیل
        حساب ارسال می‌شود و یک‌بار مصرف است.
      </AppText>

      {recoveryStage === "request" ? (
        <Button
          title="ارسال کد به ایمیل"
          variant="primary"
          style={{ marginTop: theme.spacing[12] }}
          onPress={async () => {
            const result = await pin.startRecovery();
            if (!result) {
              setNotice("ارسال کد ممکن نشد (اتصال یا ایمیل حساب در دسترس نیست).");
              return;
            }
            setNotice(
              result.delivered
                ? `کد به ${result.masked_to} ارسال شد.`
                : `کد به ${result.masked_to} فرستاده شد اما تحویل داده نشد (سرویس ایمیل این محیط: ${result.transport}).`,
            );
            setRecoveryStage("verify");
          }}
        />
      ) : null}

      {recoveryStage === "verify" ? (
        <View style={{ marginTop: theme.spacing[12], gap: theme.spacing[12] }}>
          <Input
            label="کد ۶ رقمی"
            value={recoveryCode}
            onChangeText={(text) =>
              setRecoveryCode(toLatinDigits(text).replace(/\D/g, "").slice(0, 6))
            }
            keyboardType="number-pad"
          />
          <Button
            title="تأیید کد"
            variant="primary"
            disabled={recoveryCode.length < 6}
            onPress={async () => {
              const ok = await pin.verifyRecovery(recoveryCode);
              setRecoveryCode("");
              if (ok) {
                setRecoveryStage("reset");
                setNotice("کد تأیید شد. با مرحلهٔ بعد پین فعلی حذف می‌شود.");
              } else {
                setNotice("کد معتبر نبود (یا منقضی شده بود).");
              }
            }}
          />
        </View>
      ) : null}

      {recoveryStage === "reset" ? (
        <Button
          title="حذف پین و انتخاب پین جدید"
          variant="destructive"
          style={{ marginTop: theme.spacing[12] }}
          onPress={async () => {
            const ok = await pin.finishRecovery();
            setNotice(
              ok
                ? "پین قبلی حذف شد. برای فعال ماندن قفل، پین جدید را وارد کنید."
                : "حذف پین انجام نشد؛ دوباره تلاش کنید.",
            );
            if (ok) {
              setRecoveryStage("request");
              onReset(true);
            }
          }}
        />
      ) : null}

      {notice ? (
        <View style={{ marginTop: theme.spacing[12] }}>
          <SettingsNote tone="info">{notice}</SettingsNote>
        </View>
      ) : null}

      {onCancel ? (
        <Button
          title="انصراف"
          variant="ghost"
          onPress={onCancel}
          style={{ marginTop: theme.spacing[4] }}
        />
      ) : null}
    </Card>
  );
}
