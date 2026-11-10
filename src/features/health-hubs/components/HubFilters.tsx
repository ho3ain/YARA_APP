import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { IconButton } from "@/src/components/ui/IconButton";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { Sheet } from "@/src/components/ui/Sheet";
import type { HubKind } from "../catalog";
import { HubRail, useHubStyles } from "./HubUI";
export type AppliedHubFilters = {
  specialty?: string;
  city?: string;
  brand?: string;
};
export const filterCount = (value: AppliedHubFilters) =>
  Object.values(value).filter((v) => v?.trim()).length;
const labelFor = { specialty: "تخصص", city: "شهر", brand: "برند" } as const;
export function HubFilters({
  kind,
  value,
  onChange,
  open,
  onOpen,
  onClose,
}: {
  kind: HubKind;
  value: AppliedHubFilters;
  onChange: (value: AppliedHubFilters) => void;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
}) {
  const s = useHubStyles();
  const [draft, setDraft] = useState(value);
  const doctor = kind === "doctor";
  const quick: { title: string; key: keyof AppliedHubFilters | null }[] = doctor
    ? [
        { title: "تخصص", key: "specialty" },
        { title: "شهر", key: "city" },
        { title: "نوبت خالی", key: null },
        { title: "نوع خدمت", key: null },
      ]
    : [
        { title: "دسته‌بندی", key: null },
        { title: "برند", key: "brand" },
        { title: "تخفیف‌دارها", key: null },
        { title: "موجود", key: null },
      ];
  const remove = (key: keyof AppliedHubFilters) => {
    const next = { ...value };
    delete next[key];
    onChange(next);
    setDraft(next);
  };
  const normalized = () =>
    Object.fromEntries(
      Object.entries(draft)
        .map(([key, v]) => [key, v?.trim()])
        .filter(([, v]) => v),
    );
  return (
    <View style={s.stack}>
      <View style={s.emptyRow}>
        <View style={s.flex}>
          <HubRail
            items={quick}
            itemKey={(chip) => chip.title}
            renderItem={(chip, i) => (
              <Button
                testID={`quick-filter-${i}`}
                title={chip.title}
                variant="outline"
                size="sm"
                leftIcon={chip.key ? "ChevronDown" : "LockKeyhole"}
                disabled={!chip.key}
                onPress={onOpen}
              />
            )}
          />
        </View>
        <View style={s.emptyRow}>
          <IconButton
            testID="hub-all-filters"
            icon="SlidersHorizontal"
            variant="outline"
            accessibilityLabel={`همهٔ فیلترها، ${filterCount(value)} فیلتر فعال`}
            onPress={onOpen}
          />
          {filterCount(value) ? (
            <AppText variant="captionMd" weight="bold">
              {new Intl.NumberFormat("fa-IR").format(filterCount(value))}
            </AppText>
          ) : null}
        </View>
      </View>
      {filterCount(value) ? (
        <View style={s.wrap}>
          {Object.entries(value)
            .filter(([, v]) => v)
            .map(([key, v]) => (
              <Pressable
                key={key}
                testID={`remove-filter-${key}`}
                accessibilityRole="button"
                accessibilityLabel={`حذف فیلتر ${labelFor[key as keyof AppliedHubFilters]} ${v}`}
                onPress={() => remove(key as keyof AppliedHubFilters)}
                style={[s.tab, { maxWidth: "100%" }]}
              >
                <View style={s.emptyRow}>
                  <AppText
                    variant="captionMd"
                    style={s.flex}
                  >{`${labelFor[key as keyof AppliedHubFilters]}: ${v}`}</AppText>
                  <AppIcon name="X" size={14} />
                </View>
              </Pressable>
            ))}
          <Button
            title="حذف همهٔ فیلترها"
            variant="ghost"
            size="sm"
            onPress={() => {
              setDraft({});
              onChange({});
            }}
          />
        </View>
      ) : null}
      <Sheet
        visible={open}
        onClose={onClose}
        title={doctor ? "فیلتر پزشکان" : "فیلتر محصولات"}
        description="انتخاب‌ها تا زمان اعمال حفظ می‌شوند. فیلترهای قفل‌شده هنوز پشتیبانی نمی‌شوند."
        scrollable
        maxHeight="expanded"
        footer={
          <View style={s.stack}>
            <Button
              testID="apply-hub-filters"
              title={`اعمال فیلترها (${new Intl.NumberFormat("fa-IR").format(filterCount(draft))})`}
              onPress={() => {
                onChange(normalized());
                onClose();
              }}
            />
            <Button
              testID="clear-hub-filters"
              title="پاک کردن همه"
              variant="ghost"
              onPress={() => setDraft({})}
            />
          </View>
        }
      >
        <View style={s.stack}>
          {doctor ? (
            <>
              <Input
                testID="filter-specialty"
                accessibilityLabel="تخصص پزشک"
                label="تخصص پزشک"
                hint="نام دقیق حوزهٔ ثبت‌شده؛ مثلاً مطابق پروفایل متخصص"
                value={draft.specialty ?? ""}
                onChangeText={(specialty) =>
                  setDraft((v) => ({ ...v, specialty }))
                }
                maxLength={80}
              />
              <Input
                testID="filter-city"
                accessibilityLabel="شهر"
                label="شهر"
                value={draft.city ?? ""}
                onChangeText={(city) => setDraft((v) => ({ ...v, city }))}
                maxLength={100}
              />
              <AppText variant="bodySm" weight="semibold" align="right">
                نوع خدمت
              </AppText>
              <View style={s.wrap}>
                {["مشاوره آنلاین", "نوبت حضوری", "ویزیت در منزل"].map(
                  (label) => (
                    <Button
                      key={label}
                      title={label}
                      disabled
                      variant="outline"
                      leftIcon="LockKeyhole"
                      size="sm"
                    />
                  ),
                )}
              </View>
              <FutureFilter label="نوبت خالی" value="در دسترس نیست" />
              <FutureFilter
                label="تاریخ یا بازهٔ زمانی"
                value="پس از اتصال نوبت‌های واقعی"
              />
            </>
          ) : (
            <>
              <FutureFilter
                label="دسته محصول"
                value="کاتالوگ تجاری هنوز متصل نیست"
              />
              <Input
                testID="filter-brand"
                accessibilityLabel="برند"
                label="برند"
                value={draft.brand ?? ""}
                onChangeText={(brand) => setDraft((v) => ({ ...v, brand }))}
                maxLength={100}
              />
              {[
                "بازه قیمت",
                "تخفیف‌دارها",
                "وضعیت موجودی",
                "زمان تحویل",
                "نوع محصول",
              ].map((label) => (
                <FutureFilter key={label} label={label} />
              ))}
            </>
          )}
        </View>
      </Sheet>
    </View>
  );
}

/** Disabled capability is announced but never takes keyboard focus or accepts taps. */
function FutureFilter({
  label,
  value = "هنوز در دسترس نیست",
}: {
  label: string;
  value?: string;
}) {
  return (
    <View pointerEvents="none">
      <Input
        label={label}
        value={value}
        editable={false}
        focusable={false}
        tabIndex={-1}
      />
    </View>
  );
}
