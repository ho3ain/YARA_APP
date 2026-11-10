import { AnimatedStateSurface } from "@/src/components/motion/AnimatedStateSurface";
import { softSurfaceShadow } from "@/src/theme/surfaceShadow";
import React, { useMemo, useState } from "react";
import { FlatList, Image, Pressable, StyleSheet, View } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Chip } from "@/src/components/ui/Chip";
import {
  Skeleton as SkeletonBlock,
  SkeletonText,
} from "@/src/components/feedback/skeleton";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { ProfessionalAvatar } from "@/src/features/professionals/components/ProfessionalAvatar";
import type { PublicProfessional } from "@/src/features/professionals/types";
import type { MedicationReference } from "../api";
import {
  canUseFeature,
  type HubAction,
  type HubFeature,
  type HubSection,
} from "../catalog";

export const useHubStyles = () => {
  const theme = useAppTheme();
  return useMemo(() => stylesFor(theme), [theme]);
};
export function HubSectionView({
  section,
  children,
  action,
  actionLabel = "مشاهده همه",
  actionDisabled = false,
}: {
  section: HubSection;
  children: React.ReactNode;
  action?: () => void;
  actionLabel?: string;
  actionDisabled?: boolean;
}) {
  const s = useHubStyles();
  return (
    <View testID={`hub-section-${section.id}`} style={s.section}>
      {!["search", "quickActions", "services"].includes(section.id) ? (
        <View style={s.sectionHeading}>
          <View style={s.titleRow}>
            <AppText
              variant="bodyMd"
              weight="semibold"
              align="right"
              accessibilityRole="header"
              style={s.flex}
            >
              {section.title}
            </AppText>
          </View>
          {action || actionDisabled ? (
            <Button
              title={actionLabel}
              variant="ghost"
              size="sm"
              disabled={actionDisabled}
              onPress={action}
            />
          ) : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}
export function HubEmpty({
  icon = "Inbox",
  title,
  message,
  label,
  onPress,
  disabled = false,
}: {
  icon?: IconName;
  title: string;
  message?: string;
  label?: string;
  onPress?: () => void;
  disabled?: boolean;
}) {
  const s = useHubStyles();
  return (
    <Card variant="elevated" style={s.empty}>
      <View style={s.emptyRow}>
        <View style={s.iconWell}>
          <AppIcon name={icon} size={22} />
        </View>
        <View style={s.flex}>
          <AppText variant="bodySm" weight="semibold" align="right">
            {title}
          </AppText>
          {message ? (
            <AppText
              variant="captionMd"
              color="secondary"
              align="right"
              style={s.smallGap}
            >
              {message}
            </AppText>
          ) : null}
        </View>
      </View>
      {label ? (
        <Button
          title={label}
          variant="ghost"
          onPress={onPress}
          disabled={disabled}
          style={s.leftAction}
        />
      ) : null}
    </Card>
  );
}
export function HubSkeleton({ count = 2 }: { count?: number }) {
  const s = useHubStyles();
  return (
    <View
      style={s.stack}
      accessibilityLabel="در حال دریافت اطلاعات"
      accessibilityState={{ busy: true }}
    >
      {Array.from({ length: count }, (_, i) => (
        <Card key={i} variant="elevated" style={s.emptyRow}>
          <SkeletonBlock width={48} height={48} round />
          <View style={s.flex}>
            <SkeletonText lines={2} />
          </View>
        </Card>
      ))}
    </View>
  );
}
export function HubFailure({
  retry,
  message = "دریافت اطلاعات انجام نشد.",
}: {
  retry: () => void;
  message?: string;
}) {
  return (
    <View accessibilityLiveRegion="polite">
      <HubEmpty
        icon="CloudOff"
        title={message}
        message="اطلاعات قبلی ممکن است به‌روز نباشند. دوباره تلاش کنید."
        label="تلاش مجدد"
        onPress={retry}
      />
    </View>
  );
}
/** Canonical inverted rail: first item starts at the Persian reading edge on native and web. */
export function HubRail<T>({
  items,
  itemKey,
  renderItem,
  testID,
  tablist = false,
}: {
  items: readonly T[];
  itemKey: (item: T) => string;
  renderItem: (item: T, index: number) => React.ReactElement;
  testID?: string;
  tablist?: boolean;
}) {
  const s = useHubStyles();
  const theme = useAppTheme();
  return (
    <FlatList
      horizontal
      inverted
      nestedScrollEnabled
      testID={testID}
      tabIndex={0}
      accessibilityRole={tablist ? "tablist" : undefined}
      accessibilityLabel={tablist ? "گزینه‌های نمایش" : undefined}
      data={items}
      keyExtractor={itemKey}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={s.tabs}
      keyboardShouldPersistTaps="handled"
      ItemSeparatorComponent={() => (
        <View style={{ width: theme.spacing.sm }} />
      )}
      renderItem={({ item, index }) => renderItem(item, index)}
    />
  );
}
export function HubTabs({
  labels,
  value,
  onChange,
  prefix,
}: {
  labels: readonly string[];
  value: string;
  onChange: (value: string) => void;
  prefix: string;
}) {
  return (
    <HubRail
      items={labels}
      tablist
      itemKey={(label) => label}
      renderItem={(label, index) => (
        <HubTab
          label={label}
          selected={value === label}
          onPress={() => onChange(label)}
          testID={`${prefix}-${index}`}
        />
      )}
    />
  );
}
function HubTab({
  label,
  selected,
  onPress,
  testID,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  testID: string;
}) {
  const theme = useAppTheme();
  const s = useHubStyles();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      aria-selected={selected}
      onPress={onPress}
      style={{
        minHeight: theme.accessibility.touchTarget,
        justifyContent: "center",
      }}
    >
      <AnimatedStateSurface
        active={selected}
        inactiveColor={theme.colors.background.surface}
        activeColor={theme.colors.action.primarySoft}
        style={s.compactPill}
      >
        <AppText
          variant="captionSm"
          weight={selected ? "semibold" : "regular"}
          style={{
            color: selected
              ? theme.colors.action.primary
              : theme.colors.text.secondary,
          }}
        >
          {label}
        </AppText>
      </AnimatedStateSurface>
    </Pressable>
  );
}
export function HubNotice({
  text = "هنوز چیزی برای نمایش وجود ندارد.",
}: {
  text?: string;
}) {
  const s = useHubStyles();
  return (
    <View style={s.notice}>
      <AppText variant="bodySm" color="secondary" align="center">
        {text}
      </AppText>
    </View>
  );
}
export function QuickActionGrid({
  items,
  onAction,
}: {
  items: readonly HubFeature[];
  onAction: (action: HubAction) => void;
}) {
  const s = useHubStyles();
  const theme = useAppTheme();
  return (
    <View style={s.quickGrid}>
      {items.map((item) => {
        const enabled = canUseFeature(item);
        return (
          <Pressable
            key={item.id}
            testID={`hub-action-${item.id}`}
            disabled={!enabled}
            accessibilityRole="button"
            accessibilityLabel={item.title}
            accessibilityHint={item.reason ?? item.description}
            accessibilityState={{ disabled: !enabled }}
            onPress={() => {
              if (enabled && item.action) onAction(item.action);
            }}
            style={({ pressed }) => [
              s.quick,
              !enabled && s.unavailableQuick,
              pressed && s.pressed,
            ]}
          >
            <View style={s.quickIcon}>
              <AppIcon
                name={item.icon}
                size={24}
                color={
                  enabled
                    ? theme.colors.action.primary
                    : theme.colors.text.secondary
                }
              />
            </View>
            <AppText variant="bodySm" weight="semibold" align="center">
              {item.title}
            </AppText>
            <View style={s.quickStatus}>
              <AppIcon
                name={enabled ? "ArrowUpLeft" : "LockKeyhole"}
                size={12}
                color={theme.colors.text.secondary}
              />
              <AppText variant="captionSm" color="secondary">
                {enabled
                  ? item.status === "PARTIALLY_READY"
                    ? "بخشی فعال"
                    : "مشاهده"
                  : item.status === "COMING_SOON"
                    ? "به‌زودی"
                    : "فعلاً غیرفعال"}
              </AppText>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
export function ProfessionalPreviewCard({
  profile,
  onPress,
  metrics,
}: {
  profile: PublicProfessional;
  onPress: () => void;
  metrics?: {
    ratingLabel?: string;
    reviewCountLabel?: string;
    availabilityLabel?: string;
    services?: string[];
  };
}) {
  const s = useHubStyles();
  const theme = useAppTheme();
  return (
    <Card
      variant="elevated"
      style={softSurfaceShadow(theme)}
      interactive
      onPress={onPress}
      accessibilityLabel={`مشاهده پروفایل ${profile.display_name}`}
      testID={`hub-professional-${profile.id}`}
    >
      <View style={s.emptyRow}>
        <ProfessionalAvatar profile={profile} />
        <View style={s.flex}>
          <AppText variant="bodyMd" weight="semibold" align="right">
            {profile.display_name}
          </AppText>
          <AppText variant="captionMd" color="secondary" align="right">
            {profile.headline ||
              profile.specialties.join("، ") ||
              (profile.role === "doctor" ? "پزشک" : "داروساز")}
          </AppText>
          {profile.city ? (
            <AppText variant="captionMd" color="secondary" align="right">
              {profile.city}
            </AppText>
          ) : null}
        </View>
        <AppIcon name="ChevronLeft" size={18} />
      </View>
      <View style={s.wrap}>
        {profile.identity_verified ? (
          <Chip
            label="هویت تأییدشده"
            icon="BadgeCheck"
            variant="success"
            size="sm"
          />
        ) : null}
        {metrics?.ratingLabel ? (
          <Chip
            label={metrics.ratingLabel}
            icon="Star"
            variant="neutral"
            size="sm"
          />
        ) : null}
        {metrics?.reviewCountLabel ? (
          <Chip label={metrics.reviewCountLabel} variant="neutral" size="sm" />
        ) : null}
        {metrics?.availabilityLabel ? (
          <Chip label={metrics.availabilityLabel} variant="neutral" size="sm" />
        ) : null}
        {metrics?.services?.map((service) => (
          <Chip key={service} label={service} variant="neutral" size="sm" />
        ))}
      </View>
    </Card>
  );
}
/** Pure presentation contract, NOT a new API/business rule. Every commercial label is server-supplied. */
export type ProductCommercePresentation = {
  priceLabel: string;
  previousPriceLabel?: string;
  discountLabel?: string;
  stockLabel: string;
  ratingLabel?: string;
  reviewsLabel?: string;
  prescriptionLabel?: string;
  canAddToCart: boolean;
  canFavorite: boolean;
  isFavorite: boolean;
};
export function ProductCard({
  item,
  onDetails,
  commerce,
  onAdd,
  onFavorite,
}: {
  item: MedicationReference;
  onDetails: () => void;
  commerce?: ProductCommercePresentation;
  onAdd?: () => void;
  onFavorite?: () => void;
}) {
  const s = useHubStyles();
  const theme = useAppTheme();
  return (
    <Card
      variant="elevated"
      style={s.product}
      testID={`hub-product-${item.medication_id}`}
    >
      <View style={s.productTop}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${commerce?.isFavorite ? "حذف از" : "افزودن به"} علاقه‌مندی محصول ${item.name}`}
          accessibilityState={{
            disabled: !commerce?.canFavorite || !onFavorite,
            selected: Boolean(commerce?.isFavorite),
          }}
          disabled={!commerce?.canFavorite || !onFavorite}
          onPress={onFavorite}
          style={s.favorite}
        >
          <AppIcon
            name="Heart"
            size={20}
            color={
              commerce?.isFavorite
                ? theme.colors.status.error
                : theme.colors.text.secondary
            }
          />
        </Pressable>
        <Pressable
          onPress={onDetails}
          accessibilityRole="button"
          accessibilityLabel={`جزئیات ${item.name}`}
          style={s.productImage}
        >
          <HubRemoteImage
            uri={item.image_url}
            style={s.image}
            testID={`product-image-${item.medication_id}`}
            resizeMode="contain"
            fallback={
              <AppIcon
                name="Pill"
                size={44}
                color={theme.colors.action.primary}
              />
            }
          />
        </Pressable>
      </View>
      <AppText variant="bodyMd" weight="semibold" align="right">
        {item.name}
      </AppText>
      {item.brand_name ? (
        <AppText variant="captionMd" color="secondary" align="right">
          {item.brand_name}
        </AppText>
      ) : null}
      {item.strength || item.dosage_form ? (
        <AppText variant="captionMd" color="secondary" align="right">
          {[item.strength, item.dosage_form].filter(Boolean).join(" · ")}
        </AppText>
      ) : null}
      {commerce ? (
        <View style={s.stack}>
          <AppText variant="bodyMd" weight="bold" align="right">
            {commerce.priceLabel}
          </AppText>
          {commerce.previousPriceLabel ? (
            <AppText
              variant="captionMd"
              color="secondary"
              align="right"
              style={s.oldPrice}
            >
              {commerce.previousPriceLabel}
            </AppText>
          ) : null}
          <View style={s.wrap}>
            {[
              commerce.discountLabel,
              commerce.stockLabel,
              commerce.ratingLabel,
              commerce.reviewsLabel,
              commerce.prescriptionLabel,
            ]
              .filter(Boolean)
              .map((label) => (
                <Chip key={label} label={label!} size="sm" variant="neutral" />
              ))}
          </View>
          <Button
            title="افزودن به سبد"
            variant="secondary"
            disabled={!commerce.canAddToCart || !onAdd}
            onPress={onAdd}
          />
        </View>
      ) : (
        <AppText variant="captionMd" color="secondary" align="right">
          اطلاعات مرجع · قیمت و موجودی فروش ارائه نشده است.
        </AppText>
      )}
      <Button
        title="مشاهده جزئیات"
        variant="outline"
        size="sm"
        onPress={onDetails}
      />
      {!commerce ? (
        <Button
          title="خرید هنوز فعال نیست"
          leftIcon="LockKeyhole"
          variant="ghost"
          size="sm"
          disabled
        />
      ) : null}
    </Card>
  );
}
export type SectionResource<T> =
  | { state: "loading" }
  | { state: "error"; retry: () => void }
  | { state: "unavailable"; message: string }
  | { state: "empty"; message: string }
  | { state: "ready"; items: readonly T[] };
export function ResourcePanel<T>({
  resource,
  render,
  emptyTitle,
  icon = "Inbox",
  max,
}: {
  resource: SectionResource<T>;
  render: (item: T, index: number) => React.ReactNode;
  emptyTitle: string;
  icon?: IconName;
  max?: number;
}) {
  const s = useHubStyles();
  if (resource.state === "loading") return <HubSkeleton />;
  if (resource.state === "error") return <HubFailure retry={resource.retry} />;
  if (resource.state === "empty" || resource.state === "unavailable")
    return (
      <HubEmpty icon={icon} title={emptyTitle} message={resource.message} />
    );
  if (!resource.items.length)
    return <HubEmpty icon={icon} title={emptyTitle} />;
  return (
    <View style={s.stack}>{resource.items.slice(0, max).map(render)}</View>
  );
}
export type RecommendationPresentation = {
  id: string;
  title: string;
  explanation: string;
  ctaLabel: string;
  onAction?: () => void;
};
export function RecommendationCard({
  item,
}: {
  item: RecommendationPresentation;
}) {
  const s = useHubStyles();
  return (
    <Card variant="elevated" style={s.stack}>
      <AppText variant="bodyMd" weight="semibold" align="right">
        {item.title}
      </AppText>
      <AppText variant="bodySm" color="secondary" align="right">
        {item.explanation}
      </AppText>
      <Button
        title={item.ctaLabel}
        variant="outline"
        disabled={!item.onAction}
        onPress={item.onAction}
      />
    </Card>
  );
}
/** HTTPS only; a failed media request falls back without a broken image or retry loop. */
function HubRemoteImage({
  uri,
  style,
  testID,
  resizeMode = "cover",
  fallback = null,
}: {
  uri?: string | null;
  style: React.ComponentProps<typeof Image>["style"];
  testID: string;
  resizeMode?: "contain" | "cover";
  fallback?: React.ReactNode;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  return uri && /^https:\/\//i.test(uri) && uri !== failed ? (
    <Image
      source={{ uri }}
      style={style}
      testID={testID}
      resizeMode={resizeMode}
      accessible={false}
      onError={() => setFailed(uri)}
    />
  ) : (
    <>{fallback}</>
  );
}
export type CampaignPresentation = {
  title: string;
  description: string;
  terms: string;
  endLabel?: string;
  imageUri?: string;
  ctaLabel: string;
  onAction?: () => void;
  approved: boolean;
};
export function CampaignCard({
  campaign,
  kind,
}: {
  campaign?: CampaignPresentation;
  kind: "doctor" | "pharmacy";
}) {
  const s = useHubStyles();
  const theme = useAppTheme();
  const approvedCampaign =
    campaign?.approved &&
    campaign.title.trim() &&
    campaign.terms.trim() &&
    campaign.ctaLabel.trim() &&
    campaign.onAction
      ? campaign
      : undefined;
  if (!approvedCampaign) return <HubNotice />;
  return (
    <Card variant="elevated" style={s.campaign} testID="hub-campaign">
      <View style={s.sectionHeading}>
        <Chip label="Sponsored · تبلیغات" size="sm" variant="neutral" />
        <AppIcon
          name="Megaphone"
          size={23}
          color={theme.colors.action.primary}
        />
      </View>
      {approvedCampaign?.imageUri ? (
        <HubRemoteImage
          uri={approvedCampaign.imageUri}
          style={s.campaignImage}
          testID="hub-campaign-image"
        />
      ) : null}
      <AppText variant="headingSm" weight="bold" align="right">
        {approvedCampaign
          ? approvedCampaign.title
          : kind === "doctor"
            ? "آشنایی با خدمات و مراکز همکار"
            : "جایگاه کمپین‌های محصولات سلامت"}
      </AppText>
      <AppText variant="bodySm" color="secondary" align="right">
        {approvedCampaign
          ? approvedCampaign.description
          : "در حال حاضر کمپین فعالی برای نمایش نداریم."}
      </AppText>
      {approvedCampaign ? (
        <>
          <AppText variant="captionMd" color="secondary" align="right">
            {approvedCampaign.terms}
          </AppText>
          {approvedCampaign.endLabel ? (
            <AppText variant="captionMd" align="right">
              {approvedCampaign.endLabel}
            </AppText>
          ) : null}
          <Button
            title={approvedCampaign.ctaLabel}
            disabled={!approvedCampaign.onAction}
            onPress={approvedCampaign.onAction}
            variant="outline"
          />
        </>
      ) : (
        <AppText variant="captionSm" color="secondary" align="right">
          تبلیغات از پیشنهادهای شخصی و رتبه‌بندی متخصصان جداست.
        </AppText>
      )}
    </Card>
  );
}
const stylesFor = (t: AppTheme) =>
  StyleSheet.create({
    content: {
      gap: t.spacing.xxxl,
      padding: t.spacing.lg,
      paddingBottom: t.spacing["6xl"],
      width: "100%",
      maxWidth: 840,
      alignSelf: "center",
    },
    section: { gap: t.spacing.md },
    sectionHeading: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: t.spacing.sm,
      flexWrap: "wrap",
    },
    titleRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      flex: 1,
      minWidth: 170,
      gap: t.spacing.sm,
    },
    flex: { flex: 1, minWidth: 0 },
    stack: { gap: t.spacing.md },
    smallGap: { marginTop: t.spacing.xs },
    empty: { gap: t.spacing.sm, ...softSurfaceShadow(t) },
    emptyRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: t.spacing.md,
    },
    iconWell: {
      width: 40,
      height: 40,
      borderRadius: t.radius.md,
      backgroundColor: t.colors.background.tinted,
      alignItems: "center",
      justifyContent: "center",
    },
    leftAction: { alignSelf: "flex-start" },
    wrap: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: t.spacing.xs,
      marginTop: t.spacing.sm,
    },
    tabs: { paddingBottom: t.spacing.xs },
    tabsRow: { flexDirection: "row-reverse", gap: t.spacing.sm },
    tab: {
      minHeight: 44,
      paddingHorizontal: t.spacing.md,
      paddingVertical: t.spacing.sm,
      justifyContent: "center",
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.background.surface,
      borderWidth: 0,
      ...softSurfaceShadow(t),
    },
    selectedTab: {
      backgroundColor: t.colors.action.primarySoft,
      borderColor: t.colors.action.primary,
    },
    quickGrid: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: t.spacing.sm,
    },
    quick: {
      flexGrow: 1,
      flexBasis: "30%",
      minWidth: 84,
      padding: t.spacing.sm,
      alignItems: "center",
      gap: t.spacing.sm,
      borderRadius: t.radius.lg,
      backgroundColor: t.colors.background.surface,
      ...softSurfaceShadow(t),
    },
    unavailableQuick: { backgroundColor: t.colors.action.primarySoft },
    compactPill: {
      minHeight: 32,
      paddingHorizontal: t.spacing.sm,
      paddingVertical: t.spacing.xs,
      borderRadius: t.radius.pill,
      ...softSurfaceShadow(t),
    },
    notice: {
      padding: t.spacing.lg,
      minHeight: 88,
      justifyContent: "center",
      borderRadius: t.radius.lg,
      backgroundColor: t.colors.background.surface,
      ...softSurfaceShadow(t),
    },
    elevatedControl: {
      minHeight: t.accessibility.touchTarget,
      borderWidth: 0,
      backgroundColor: t.colors.background.surface,
      ...softSurfaceShadow(t),
    },
    emptyTable: { borderRadius: t.radius.lg, overflow: "hidden" },
    emptyTableRow: {
      minHeight: 56,
      borderRadius: 0,
      marginBottom: t.spacing.xs,
      shadowOpacity: 0,
      elevation: 0,
    },
    medicalRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: t.spacing.md,
      minHeight: 64,
      paddingHorizontal: t.spacing.lg,
      paddingVertical: t.spacing.md,
      borderRadius: t.radius.lg,
      backgroundColor: t.colors.background.surface,
      ...softSurfaceShadow(t),
    },
    quickIcon: {
      height: 48,
      width: 48,
      borderRadius: t.radius.lg,
      alignItems: "center",
      justifyContent: "center",
    },
    disabledWell: { backgroundColor: t.colors.background.tinted },
    quickStatus: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      flexWrap: "wrap",
      gap: t.spacing.xs,
      marginTop: "auto",
      paddingTop: t.spacing.xs,
    },
    pressed: { opacity: t.motion.pressed.opacity },
    product: { gap: t.spacing.sm, ...softSurfaceShadow(t) },
    productTop: {
      flexDirection: "row",
      alignItems: "flex-start",
      backgroundColor: t.colors.background.tinted,
      borderRadius: t.radius.md,
      minHeight: 124,
    },
    productImage: {
      minHeight: 124,
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: t.spacing.sm,
    },
    image: { width: "100%", height: 112 },
    campaignImage: { width: "100%", height: 144, borderRadius: t.radius.lg },
    favorite: {
      minWidth: 44,
      minHeight: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    oldPrice: { textDecorationLine: "line-through" },
    campaign: {
      gap: t.spacing.md,
      backgroundColor: t.colors.action.primarySoft,
    },
  });
