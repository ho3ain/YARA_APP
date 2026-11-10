import React from "react";
import { Pressable, View } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import {
  useDirectoryOptions,
  useHubIdentity,
  useMedicationCatalog,
} from "../hooks";
import { HubFailure, HubNotice, HubSkeleton, useHubStyles } from "./HubUI";
export type PickerKind = "city" | "specialty" | "brand";
export function HubOptionPicker({
  kind,
  value,
  onSelect,
}: {
  kind: PickerKind;
  value?: string;
  onSelect: (value: string) => void;
}) {
  const s = useHubStyles();
  const { canReadCatalog } = useHubIdentity();
  const reference = useDirectoryOptions(
    kind === "specialty" ? "specialty" : "city",
    kind !== "brand",
  );
  const catalog = useMedicationCatalog({}, kind === "brand");
  const query = kind === "brand" ? catalog : reference;
  const options =
    kind === "brand"
      ? [
          ...new Set(
            catalog.data?.pages.flatMap((page) =>
              page.items
                .map((item) => item.brand_name)
                .filter((v): v is string => Boolean(v?.trim())),
            ) ?? [],
          ),
        ].map((brand) => ({ key: brand, label: brand, value: brand }))
      : (reference.data?.pages.flatMap((page) => page.items) ?? []);
  const unique = [
    ...new Map(options.map((option) => [option.key, option])).values(),
  ];
  if (kind === "brand" && !canReadCatalog)
    return <HubNotice text="فهرست برندها برای این نقش در دسترس نیست." />;
  if (query.isPending) return <HubSkeleton />;
  if (query.isError) return <HubFailure retry={() => void query.refetch()} />;
  return (
    <View
      style={s.stack}
      accessibilityRole="radiogroup"
      accessibilityLabel={`انتخاب ${kind === "city" ? "شهر" : kind === "specialty" ? "تخصص" : "برند"}`}
    >
      {kind === "brand" ? (
        <AppText variant="captionMd" color="secondary" align="right">
          برندهای ثبت‌شده در کاتالوگ دریافت‌شده
        </AppText>
      ) : null}
      {!unique.length ? (
        <HubNotice
          text={
            kind === "brand"
              ? "هنوز برندی در این نتایج ثبت نشده است."
              : "هنوز گزینه‌ای برای انتخاب ثبت نشده است."
          }
        />
      ) : (
        unique.map((option) => (
          <Pressable
            key={option.key}
            testID={`reference-option-${option.key}`}
            accessibilityRole="radio"
            accessibilityState={{ checked: value === option.value }}
            aria-checked={value === option.value}
            accessibilityLabel={option.label}
            onPress={() => onSelect(option.value)}
            style={s.medicalRow}
          >
            <View style={s.flex}>
              <AppText variant="bodySm" align="right">
                {option.label}
              </AppText>
            </View>
            {value === option.value ? <AppIcon name="Check" size={18} /> : null}
          </Pressable>
        ))
      )}
      {query.hasNextPage ? (
        <Button
          title="نمایش گزینه‌های بیشتر"
          variant="ghost"
          loading={query.isFetchingNextPage}
          onPress={() => void query.fetchNextPage()}
        />
      ) : null}
    </View>
  );
}
