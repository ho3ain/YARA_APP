import React from "react";
import { StyleSheet, View, Pressable } from "react-native";
import { Sheet } from "@/src/components/ui/Sheet";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { RecommendationItem } from "../types";

export interface RecommendationWhySheetProps {
  visible: boolean;
  item: RecommendationItem | null;
  onClose: () => void;
  onDismiss: (item: RecommendationItem) => void;
  onComplete: (item: RecommendationItem) => void;
  onOpenPreferences: () => void;
}

export function RecommendationWhySheet({
  visible,
  item,
  onClose,
  onDismiss,
  onComplete,
  onOpenPreferences,
}: RecommendationWhySheetProps) {
  const theme = useAppTheme();

  if (!item) return null;

  const sourceLabels: Record<string, string> = {
    explicit_preference: "ترجیحات صریح انتخابی شما در پروفایل",
    workflow_state: "وضعیت واقعی پرونده و گردش‌کار جاری",
    interaction_history: "جست‌وجوها و تعاملات اخیر شما در برنامه",
    authorized_care: "اطلاعات مجاز مراقبتی و پیگیری‌های ثبت‌شده",
    curated_discovery: "پیشنهادهای عمومی و فصلی منتخب یارا",
  };

  const sourceLabel = sourceLabels[item.reason.evidenceSource] || "سامانه هوشمند یارا";

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="شفافیت و دلیل پیشنهاد"
    >
      <View style={styles.container}>
        {/* Item Header */}
        <View
          style={[
            styles.itemPreviewBox,
            {
              backgroundColor: theme.colors.background.subtle,
              borderColor: theme.colors.border.secondary,
            },
          ]}
        >
          <AppText variant="bodyMd" weight="bold" align="right">
            {item.title}
          </AppText>
          <AppText
            variant="captionMd"
            style={{ color: theme.colors.text.secondary, marginTop: 4 }}
            align="right"
          >
            {item.description}
          </AppText>
        </View>

        {/* Reason Explanation */}
        <View style={styles.sectionBlock}>
          <AppText variant="captionMd" weight="bold" color="primary" align="right">
            دلیل نمایش این پیشنهاد:
          </AppText>
          <View
            style={[
              styles.infoCard,
              {
                backgroundColor: theme.colors.action.primarySoft,
                borderColor: theme.colors.action.primary,
              },
            ]}
          >
            <AppIcon
              name="Info"
              size={18}
              color={theme.colors.action.primary}
            />
            <AppText
              variant="bodySm"
              weight="medium"
              style={{ color: theme.colors.action.primary, flex: 1 }}
              align="right"
            >
              {item.reason.humanExplanation}
            </AppText>
          </View>
        </View>

        {/* Data Source Details */}
        <View style={styles.detailsList}>
          <View style={styles.detailRow}>
            <AppText variant="captionSm" style={{ color: theme.colors.text.tertiary }}>
              منبع اطلاعات:
            </AppText>
            <AppText variant="captionSm" weight="medium" style={{ color: theme.colors.text.primary }}>
              {sourceLabel}
            </AppText>
          </View>

          <View style={styles.detailRow}>
            <AppText variant="captionSm" style={{ color: theme.colors.text.tertiary }}>
              کد سیستمی علت:
            </AppText>
            <AppText variant="captionSm" weight="medium" style={{ color: theme.colors.text.secondary }}>
              {item.reason.code}
            </AppText>
          </View>

          <View style={styles.detailRow}>
            <AppText variant="captionSm" style={{ color: theme.colors.text.tertiary }}>
              نسخه قواعد حاکمیت:
            </AppText>
            <AppText variant="captionSm" weight="medium" style={{ color: theme.colors.text.secondary }}>
              {item.reason.rulesVersion || "2026.11-R1"}
            </AppText>
          </View>
        </View>

        {/* User Rights & Non-inference Assurance */}
        <View
          style={[
            styles.ruleAssuranceBox,
            { backgroundColor: theme.colors.background.subtle },
          ]}
        >
          <AppText variant="captionSm" style={{ color: theme.colors.text.secondary, lineHeight: 18 }} align="right">
            🛡️ <AppText variant="captionSm" weight="bold">تعهد حفظ حریم خصوصی یارا:</AppText> هیچ داده رفتاری یا جست‌وجویی به‌عنوان تشخیص پزشکی یا بیماری در پرونده شما ذخیره نمی‌شود و هیچ داده‌ای برای تبلیغات استفاده نمی‌گردد.
          </AppText>
        </View>

        {/* User Action Buttons */}
        <View style={styles.actionsContainer}>
          <Button
            title="این نیاز برطرف شد (عدم نمایش مجدد)"
            variant="outline"
            size="md"
            fullWidth
            onPress={() => {
              onComplete(item);
              onClose();
            }}
          />

          <Button
            title="به این موضوع علاقه‌ای ندارم"
            variant="outline"
            size="md"
            fullWidth
            onPress={() => {
              onDismiss(item);
              onClose();
            }}
          />

          <Button
            title="ویرایش ترجیحات و اهداف من"
            variant="ghost"
            size="md"
            fullWidth
            onPress={() => {
              onClose();
              onOpenPreferences();
            }}
          />
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingBottom: 24,
    gap: 16,
  },
  itemPreviewBox: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  sectionBlock: {
    gap: 6,
  },
  infoCard: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  detailsList: {
    gap: 8,
    paddingHorizontal: 4,
  },
  detailRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
  },
  ruleAssuranceBox: {
    padding: 12,
    borderRadius: 12,
  },
  actionsContainer: {
    gap: 8,
    marginTop: 8,
  },
});
