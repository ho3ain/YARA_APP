import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { SpecialtyIcon, type SpecialtyIconKey } from "@/src/components/ui/SpecialtyIcon";
import type { RecommendationItem } from "../types";

export interface ForYouCardProps {
  item: RecommendationItem;
  onPressAction: (item: RecommendationItem) => void;
  onPressWhy: (item: RecommendationItem) => void;
  onPressDismiss?: (item: RecommendationItem) => void;
  onPressComplete?: (item: RecommendationItem) => void;
  carousel?: boolean;
}

export function ForYouCard({
  item,
  onPressAction,
  onPressWhy,
  onPressDismiss,
  onPressComplete,
  carousel = false,
}: ForYouCardProps) {
  const theme = useAppTheme();

  const isUrgent = item.category === "NEXT_BEST_ACTION";

  return (
    <View
      style={[
        styles.card,
        carousel ? styles.carouselCard : styles.fullWidthCard,
        {
          backgroundColor: theme.colors.background.surface,
          borderColor: isUrgent
            ? theme.colors.action.primary
            : theme.colors.border.secondary,
          borderWidth: isUrgent ? 1.5 : 1,
          ...theme.shadows.xs,
        },
      ]}
    >
      {/* Top Meta Bar: Reason Tag & Info Icon */}
      <View style={styles.topMetaRow}>
        <Pressable
          onPress={() => onPressWhy(item)}
          hitSlop={8}
          style={({ pressed }) => [
            styles.reasonTagWrap,
            {
              backgroundColor: isUrgent
                ? theme.colors.action.primarySoft
                : theme.colors.background.subtle,
            },
            pressed && { opacity: 0.7 },
          ]}
        >
          <AppIcon
            name="Info"
            size={13}
            color={isUrgent ? theme.colors.action.primary : theme.colors.text.tertiary}
          />
          <AppText
            variant="captionSm"
            weight="medium"
            style={{
              color: isUrgent
                ? theme.colors.action.primary
                : theme.colors.text.secondary,
            }}
            numberOfLines={1}
          >
            {item.reason.humanExplanation}
          </AppText>
        </Pressable>

        {/* 3-dot / Info action */}
        <Pressable
          onPress={() => onPressWhy(item)}
          hitSlop={12}
          accessibilityLabel="جزئیات و دلیل پیشنهاد"
          style={({ pressed }) => [
            styles.menuBtn,
            pressed && { opacity: 0.6 },
          ]}
        >
          <AppIcon
            name="MoreHorizontal"
            size={18}
            color={theme.colors.text.tertiary}
          />
        </Pressable>
      </View>

      {/* Main Content Row */}
      <Pressable
        onPress={() => onPressAction(item)}
        style={({ pressed }) => [
          styles.mainContentRow,
          pressed && { opacity: 0.85 },
        ]}
      >
        <View
          style={[
            styles.iconBadge,
            {
              backgroundColor: isUrgent
                ? theme.colors.action.primary
                : theme.colors.action.primarySoft,
            },
          ]}
        >
          {item.specialtyKey ? (
            <SpecialtyIcon
              specialty={item.specialtyKey}
              size={24}
              color={
                isUrgent
                  ? theme.colors.text.inverse
                  : theme.colors.action.primary
              }
            />
          ) : (
            <AppIcon
              name={item.icon}
              size={22}
              color={
                isUrgent
                  ? theme.colors.text.inverse
                  : theme.colors.action.primary
              }
            />
          )}
        </View>

        <View style={styles.textContent}>
          <View style={styles.titleRow}>
            {item.badge && (
              <View
                style={[
                  styles.badgePill,
                  {
                    backgroundColor: isUrgent
                      ? theme.colors.status.warningSoft
                      : theme.colors.background.subtle,
                  },
                ]}
              >
                <AppText
                  variant="captionSm"
                  weight="bold"
                  style={{
                    color: isUrgent
                      ? theme.colors.status.warning
                      : theme.colors.text.secondary,
                  }}
                >
                  {item.badge}
                </AppText>
              </View>
            )}
            <AppText
              variant="bodyMd"
              weight="bold"
              style={{ flex: 1, color: theme.colors.text.primary }}
              align="right"
              numberOfLines={1}
            >
              {item.title}
            </AppText>
          </View>

          {item.subtitle && (
            <AppText
              variant="captionMd"
              weight="medium"
              style={{ color: theme.colors.action.primary, marginTop: 2 }}
              align="right"
              numberOfLines={1}
            >
              {item.subtitle}
            </AppText>
          )}

          <AppText
            variant="captionMd"
            style={{
              color: theme.colors.text.secondary,
              marginTop: 4,
              lineHeight: 18,
            }}
            align="right"
            numberOfLines={carousel ? 2 : 3}
          >
            {item.description}
          </AppText>
        </View>
      </Pressable>

      {/* Action Footer */}
      <View
        style={[
          styles.footerRow,
          { borderTopColor: theme.colors.border.subtle },
        ]}
      >
        <Pressable
          onPress={() => onPressAction(item)}
          style={({ pressed }) => [
            styles.ctaButton,
            {
              backgroundColor: isUrgent
                ? theme.colors.action.primary
                : theme.colors.action.primarySoft,
            },
            pressed && { opacity: 0.8 },
          ]}
        >
          <AppText
            variant="captionMd"
            weight="bold"
            style={{
              color: isUrgent
                ? theme.colors.text.inverse
                : theme.colors.action.primary,
            }}
          >
            {item.action.ctaLabel}
          </AppText>
        </Pressable>

        <View style={styles.secondaryActionsRow}>
          {onPressComplete && (
            <Pressable
              onPress={() => onPressComplete(item)}
              hitSlop={8}
              style={({ pressed }) => [
                styles.ghostActionBtn,
                pressed && { opacity: 0.6 },
              ]}
            >
              <AppIcon
                name="Check"
                size={14}
                color={theme.colors.text.tertiary}
              />
              <AppText
                variant="captionSm"
                style={{ color: theme.colors.text.tertiary }}
              >
                انجام شد
              </AppText>
            </Pressable>
          )}

          {onPressDismiss && (
            <Pressable
              onPress={() => onPressDismiss(item)}
              hitSlop={8}
              style={({ pressed }) => [
                styles.ghostActionBtn,
                pressed && { opacity: 0.6 },
              ]}
            >
              <AppIcon
                name="X"
                size={14}
                color={theme.colors.text.tertiary}
              />
              <AppText
                variant="captionSm"
                style={{ color: theme.colors.text.tertiary }}
              >
                علاقه‌ای ندارم
              </AppText>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    padding: 14,
    marginVertical: 4,
    overflow: "hidden",
    justifyContent: "space-between",
  },
  carouselCard: {
    width: 290,
    minHeight: 180,
  },
  fullWidthCard: {
    width: "100%",
    maxWidth: "100%",
    minWidth: 0,
  },
  topMetaRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
    width: "100%",
    minWidth: 0,
  },
  reasonTagWrap: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    maxWidth: "85%",
    minWidth: 0,
    flexShrink: 1,
  },
  menuBtn: {
    padding: 2,
    flexShrink: 0,
  },
  mainContentRow: {
    flexDirection: "row-reverse",
    alignItems: "flex-start",
    gap: 12,
    width: "100%",
    minWidth: 0,
  },
  iconBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  textContent: {
    flex: 1,
    minWidth: 0,
    flexShrink: 1,
  },
  titleRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    minWidth: 0,
    flexWrap: "wrap",
  },
  badgePill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    flexShrink: 0,
  },
  footerRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    width: "100%",
    minWidth: 0,
  },
  ctaButton: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
    flexShrink: 0,
  },
  secondaryActionsRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    flexShrink: 0,
  },
  ghostActionBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
  },
});
