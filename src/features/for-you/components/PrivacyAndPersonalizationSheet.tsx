import React from "react";
import { StyleSheet, View, Switch, Pressable, ScrollView } from "react-native";
import { Sheet } from "@/src/components/ui/Sheet";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useForYouStore } from "../store/forYouStore";

export interface PrivacyAndPersonalizationSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function PrivacyAndPersonalizationSheet({
  visible,
  onClose,
}: PrivacyAndPersonalizationSheetProps) {
  const theme = useAppTheme();

  const consent = useForYouStore((state) => state.consent);
  const setConsent = useForYouStore((state) => state.setConsent);
  const clearInteractions = useForYouStore((state) => state.clearInteractionHistory);
  const clearDismissals = useForYouStore((state) => state.clearDismissals);

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="حریم خصوصی و شخصی‌سازی"
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Intro Assurance Card */}
        <View
          style={[
            styles.assuranceBox,
            {
              backgroundColor: theme.colors.action.primarySoft,
              borderColor: theme.colors.action.primary,
            },
          ]}
        >
          <View style={styles.iconHeadingRow}>
            <AppIcon
              name="ShieldCheck"
              size={20}
              color={theme.colors.action.primary}
            />
            <AppText
              variant="bodySm"
              weight="bold"
              style={{ color: theme.colors.action.primary }}
            >
              قواعد حاکمیت داده و حفظ حریم خصوصی یارا
            </AppText>
          </View>
          <AppText
            variant="captionSm"
            style={{ color: theme.colors.text.primary, lineHeight: 18, marginTop: 6 }}
            align="right"
          >
            خاموش‌کردن شخصی‌سازی اختیاری هرگز دسترسی شما به نوبت‌دهی، مشاوره با پزشکان یا خدمات اصلی سامانه را محدود نمی‌کند. هیچ داده سلامتی برای تبلیغات یا فروش استفاده نمی‌شود.
          </AppText>
        </View>

        {/* Consent Switches */}
        <View style={styles.section}>
          <AppText variant="captionMd" weight="bold" color="primary" align="right">
            تنظیمات شخصی‌سازی و منابع داده:
          </AppText>

          {/* Toggle 1: Global Personalization */}
          <View
            style={[
              styles.switchRow,
              {
                backgroundColor: theme.colors.background.surface,
                borderColor: theme.colors.border.secondary,
              },
            ]}
          >
            <Switch
              value={consent.personalization}
              onValueChange={(val) => setConsent("personalization", val)}
              trackColor={{
                false: theme.colors.border.neutral,
                true: theme.colors.action.primary,
              }}
            />
            <View style={styles.switchTextWrap}>
              <AppText variant="bodySm" weight="bold" align="right">
                شخصی‌سازی هوشمند پیشنهادها
              </AppText>
              <AppText
                variant="captionSm"
                style={{ color: theme.colors.text.secondary, marginTop: 2 }}
                align="right"
              >
                نمایش پزشکان، خدمات و برنامه‌های مراقبتی متناسب با نیازهای شما
              </AppText>
            </View>
          </View>

          {/* Toggle 2: Explicit Preferences */}
          <View
            style={[
              styles.switchRow,
              {
                backgroundColor: theme.colors.background.surface,
                borderColor: theme.colors.border.secondary,
                opacity: consent.personalization ? 1 : 0.6,
              },
            ]}
          >
            <Switch
              disabled={!consent.personalization}
              value={consent.useExplicitPreferences}
              onValueChange={(val) => setConsent("useExplicitPreferences", val)}
              trackColor={{
                false: theme.colors.border.neutral,
                true: theme.colors.action.primary,
              }}
            />
            <View style={styles.switchTextWrap}>
              <AppText variant="bodySm" weight="bold" align="right">
                استفاده از ترجیحات انتخابی من
              </AppText>
              <AppText
                variant="captionSm"
                style={{ color: theme.colors.text.secondary, marginTop: 2 }}
                align="right"
              >
                تخصص‌های مورد علاقه، زبان پزشک و روش مشاوره ترجیحی
              </AppText>
            </View>
          </View>

          {/* Toggle 3: Interactions */}
          <View
            style={[
              styles.switchRow,
              {
                backgroundColor: theme.colors.background.surface,
                borderColor: theme.colors.border.secondary,
                opacity: consent.personalization ? 1 : 0.6,
              },
            ]}
          >
            <Switch
              disabled={!consent.personalization}
              value={consent.useInteractions}
              onValueChange={(val) => setConsent("useInteractions", val)}
              trackColor={{
                false: theme.colors.border.neutral,
                true: theme.colors.action.primary,
              }}
            />
            <View style={styles.switchTextWrap}>
              <AppText variant="bodySm" weight="bold" align="right">
                استفاده از تعاملات و جست‌وجوها
              </AppText>
              <AppText
                variant="captionSm"
                style={{ color: theme.colors.text.secondary, marginTop: 2 }}
                align="right"
              >
                جست‌وجوهای اخیر و پروفایل‌های بررسی‌شده (بدون استنباط بیماری)
              </AppText>
            </View>
          </View>

          {/* Toggle 4: Authorized Care Context */}
          <View
            style={[
              styles.switchRow,
              {
                backgroundColor: theme.colors.background.surface,
                borderColor: theme.colors.border.secondary,
                opacity: consent.personalization ? 1 : 0.6,
              },
            ]}
          >
            <Switch
              disabled={!consent.personalization}
              value={consent.useAuthorizedCareContext}
              onValueChange={(val) => setConsent("useAuthorizedCareContext", val)}
              trackColor={{
                false: theme.colors.border.neutral,
                true: theme.colors.action.primary,
              }}
            />
            <View style={styles.switchTextWrap}>
              <AppText variant="bodySm" weight="bold" align="right">
                استفاده از اطلاعات مراقبتی مجاز
              </AppText>
              <AppText
                variant="captionSm"
                style={{ color: theme.colors.text.secondary, marginTop: 2 }}
                align="right"
              >
                یادآوری پیگیری درمان و نوبت‌های ثبت‌شده با مجوز مستقیم
              </AppText>
            </View>
          </View>
        </View>

        {/* Data Clearing Controls */}
        <View style={styles.section}>
          <AppText variant="captionMd" weight="bold" color="primary" align="right">
            مدیریت داده‌ها و سوابق:
          </AppText>

          <Button
            title="پاک کردن سابقه جست‌وجوها و تعاملات"
            variant="outline"
            size="md"
            fullWidth
            onPress={clearInteractions}
          />

          <Button
            title="نمایش مجدد پیشنهادهای ردشده"
            variant="outline"
            size="md"
            fullWidth
            onPress={clearDismissals}
          />
        </View>

        {/* Final Confirm */}
        <Button
          title="تأیید و ذخیره تنظیمات"
          variant="primary"
          size="lg"
          fullWidth
          onPress={onClose}
          style={{ marginTop: 12 }}
        />
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 28,
    gap: 16,
  },
  assuranceBox: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  iconHeadingRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
  },
  section: {
    gap: 10,
  },
  switchRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 12,
  },
  switchTextWrap: {
    flex: 1,
  },
});
