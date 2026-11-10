/** Render-only slots for the explicitly deferred epics; no selectors, rules or requests. */
import React, { useState } from "react";
import { View } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Chip } from "@/src/components/ui/Chip";
import type { PublicProfessional } from "@/src/features/professionals/types";
import {
  DOCTOR_RANK_TABS,
  PHARMACY_RANK_TABS,
  SHOWCASE_TABS,
  type HubKind,
} from "../catalog";
import type { MedicationReference } from "../api";
import {
  HubNotice,
  HubRail,
  HubTabs,
  ProfessionalPreviewCard,
  ProductCard,
  ResourcePanel,
  RecommendationCard,
  useHubStyles,
  type RecommendationPresentation,
  type SectionResource,
  type ProductCommercePresentation,
} from "./HubUI";
export function PersonalizedSection({
  resource = {
    state: "unavailable",
    message:
      "پیشنهادهای شخصی هنوز فعال نشده‌اند. هیچ سابقهٔ سلامت یا خریدی برای این بخش تحلیل نمی‌شود.",
  },
}: {
  resource?: SectionResource<RecommendationPresentation>;
}) {
  if (resource.state === "unavailable" || resource.state === "empty")
    return <HubNotice />;
  return (
    <ResourcePanel
      resource={resource}
      icon="Compass"
      emptyTitle="فضایی برای پیشنهادهای متناسب با شما"
      render={(item) => <RecommendationCard key={item.id} item={item} />}
    />
  );
}
export function RankingSection({
  kind,
  resources,
  onTabChange,
  onProfile,
}: {
  kind: HubKind;
  resources?: Partial<Record<string, SectionResource<PublicProfessional>>>;
  onTabChange?: (tab: string) => void;
  onProfile: (id: string) => void;
}) {
  const labels = kind === "doctor" ? DOCTOR_RANK_TABS : PHARMACY_RANK_TABS;
  const [tab, setTab] = useState<string>(labels[0]);
  const s = useHubStyles();
  const resource = resources?.[tab];
  return (
    <View style={s.stack}>
      <HubTabs
        labels={labels}
        value={tab}
        onChange={(value) => {
          setTab(value);
          onTabChange?.(value);
        }}
        prefix="ranking-tab"
      />
      {!resource ||
      resource.state === "unavailable" ||
      resource.state === "empty" ||
      (resource.state === "ready" && !resource.items.length) ? (
        <View
          role="table"
          testID="ranking-empty-table"
          accessibilityLabel={`جدول ${tab}؛ هنوز داده‌ای برای نمایش وجود ندارد`}
          style={s.emptyTable}
        >
          {[0, 1, 2].map((index) => (
            <View
              key={index}
              role="row"
              testID={`ranking-empty-row-${index}`}
              style={[s.notice, s.emptyTableRow]}
            >
              <View role="cell">
                <AppText variant="captionMd" color="tertiary" align="center">
                  —
                </AppText>
              </View>
            </View>
          ))}
        </View>
      ) : (
        <ResourcePanel
          resource={resource}
          max={5}
          icon="Trophy"
          emptyTitle={`هنوز فهرستی برای «${tab}» نداریم`}
          render={(item) => (
            <ProfessionalPreviewCard
              key={item.id}
              profile={item}
              onPress={() => onProfile(item.id)}
            />
          )}
        />
      )}
    </View>
  );
}
export type ShowcaseItem = {
  item: MedicationReference;
  commerce: ProductCommercePresentation;
  onDetails: () => void;
  onAdd?: () => void;
  onFavorite?: () => void;
};
export function ProductShowcase({
  resources,
  onTabChange,
}: {
  resources?: Partial<Record<string, SectionResource<ShowcaseItem>>>;
  onTabChange?: (tab: string) => void;
}) {
  const [tab, setTab] = useState<string>(SHOWCASE_TABS[0]);
  const s = useHubStyles();
  const resource = resources?.[tab];
  return (
    <View style={s.stack}>
      <HubTabs
        labels={SHOWCASE_TABS}
        value={tab}
        onChange={(value) => {
          setTab(value);
          onTabChange?.(value);
        }}
        prefix="showcase-tab"
      />
      {resource?.state === "ready" && resource.items.length ? (
        <HubRail
          items={resource.items}
          itemKey={(p) => p.item.medication_id}
          renderItem={(p) => (
            <View style={{ width: 248 }}>
              <ProductCard {...p} />
            </View>
          )}
        />
      ) : (
        <ResourcePanel
          resource={
            resource ?? {
              state: "unavailable",
              message:
                "پس از اتصال کاتالوگ تجاری، محصولات واقعی همراه قیمت و موجودی اینجا نمایش داده می‌شوند.",
            }
          }
          icon="ShoppingBag"
          emptyTitle={`ویترین «${tab}» هنوز فعال نیست`}
          render={(p) => <ProductCard key={p.item.medication_id} {...p} />}
        />
      )}
    </View>
  );
}
export type AppointmentPresentation = {
  id: string;
  doctorName: string;
  dateLabel: string;
  timeLabel: string;
  serviceLabel: string;
  statusLabel: string;
  onDetails?: () => void;
  operations?: { label: string; onPress: () => void }[];
};
export function AppointmentCard({ item }: { item: AppointmentPresentation }) {
  const s = useHubStyles();
  return (
    <Card variant="outlined" style={s.stack}>
      <AppText variant="bodyMd" weight="bold" align="right">
        {item.doctorName}
      </AppText>
      <AppText variant="bodySm" align="right">
        {[item.dateLabel, item.timeLabel, item.serviceLabel].join(" · ")}
      </AppText>
      <Chip label={item.statusLabel} size="sm" variant="neutral" />
      <Button
        title="جزئیات نوبت"
        variant="outline"
        disabled={!item.onDetails}
        onPress={item.onDetails}
      />
      {item.operations?.map((op) => (
        <Button
          key={op.label}
          title={op.label}
          onPress={op.onPress}
          variant="ghost"
        />
      ))}
    </Card>
  );
}
export type OrderPresentation = {
  id: string;
  title: string;
  placedAtLabel: string;
  statusLabel: string;
  shippingLabel?: string;
  deliveryLabel?: string;
  onDetails?: () => void;
};
export function OrderTrackingCard({ item }: { item: OrderPresentation }) {
  const s = useHubStyles();
  return (
    <Card variant="outlined" style={s.stack}>
      <AppText variant="bodyMd" weight="semibold" align="right">
        {item.title}
      </AppText>
      <AppText variant="captionMd" align="right">
        {item.placedAtLabel}
      </AppText>
      <Chip label={item.statusLabel} size="sm" />
      {[item.shippingLabel, item.deliveryLabel].filter(Boolean).map((label) => (
        <AppText key={label} variant="bodySm" align="right">
          {label}
        </AppText>
      ))}
      <Button
        title="جزئیات سفارش"
        variant="outline"
        onPress={item.onDetails}
        disabled={!item.onDetails}
      />
    </Card>
  );
}
export function ReviewStoryCard({
  item,
}: {
  item: {
    id: string;
    publicationApproved: boolean;
    publicAuthorLabel: string;
    text: string;
    ratingLabel?: string;
  };
}) {
  const s = useHubStyles();
  if (!item.publicationApproved) return null;
  return (
    <Card variant="outlined" style={s.stack}>
      <AppText variant="bodySm" weight="semibold" align="right">
        {item.publicAuthorLabel}
      </AppText>
      <AppText variant="bodySm" align="right">
        {item.text}
      </AppText>
      {item.ratingLabel ? (
        <Chip
          label={item.ratingLabel}
          icon="Star"
          size="sm"
          variant="neutral"
        />
      ) : null}
    </Card>
  );
}
