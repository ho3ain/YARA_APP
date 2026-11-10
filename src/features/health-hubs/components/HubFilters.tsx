import { useAppTheme } from "@/src/theme/useAppTheme";
import { HubOptionPicker, type PickerKind } from "./HubOptionPicker";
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
  const theme = useAppTheme();
  const [picker, setPicker] = useState<PickerKind | null>(null);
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
              <Pressable
                testID={`quick-filter-${i}`}
                accessibilityRole="button"
                accessibilityLabel={chip.title}
                accessibilityState={{ disabled: !chip.key }}
                disabled={!chip.key}
                onPress={() => {
                  setPicker(chip.key);
                  onOpen();
                }}
                style={{
                  minHeight: theme.accessibility.touchTarget,
                  justifyContent: "center",
                }}
              >
                <View
                  style={[
                    s.compactPill,
                    {
                      backgroundColor: theme.colors.background.surface,
                      flexDirection: "row-reverse",
                      alignItems: "center",
                      gap: theme.spacing.xs,
                    },
                  ]}
                >
                  <AppText
                    variant="captionSm"
                    color={chip.key ? "primary" : "disabled"}
                  >
                    {chip.title}
                  </AppText>
                  <AppIcon
                    name={chip.key ? "ChevronDown" : "LockKeyhole"}
                    size={14}
                    color={
                      chip.key
                        ? theme.colors.text.primary
                        : theme.colors.text.disabled
                    }
                  />
                </View>
              </Pressable>
            )}
          />
        </View>
        <View style={s.emptyRow}>
          <IconButton
            testID="hub-all-filters"
            icon="SlidersHorizontal"
            variant="solid"
            color={theme.colors.header.primary.foreground}
            style={{
              ...theme.shadows.sm,
              backgroundColor: theme.colors.header.primary.to,
            }}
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
        onClose={() => {
          setPicker(null);
          onClose();
        }}
        showCloseButton={false}
        titleAlign="center"
        onBack={picker ? () => setPicker(null) : undefined}
        title={
          picker
            ? `انتخاب ${labelFor[picker]}`
            : doctor
              ? "فیلتر پزشکان"
              : "فیلتر محصولات"
        }
        scrollable
        maxHeight="expanded"
        footer={
          picker ? undefined : (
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
          )
        }
      >
        {picker ? (
          <HubOptionPicker
            kind={picker}
            value={draft[picker]}
            onSelect={(selected) => {
              setDraft((v) => ({ ...v, [picker]: selected }));
              setPicker(null);
            }}
          />
        ) : (
          <View style={s.stack}>
            {doctor ? (
              <>
                <FilterChoice
                  testID="filter-specialty"
                  title="تخصص پزشک"
                  value={draft.specialty}
                  onPress={() => setPicker("specialty")}
                />
                <FilterChoice
                  testID="filter-city"
                  title="شهر"
                  value={draft.city}
                  onPress={() => setPicker("city")}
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
                <FilterChoice
                  testID="filter-brand"
                  title="برند"
                  value={draft.brand}
                  onPress={() => setPicker("brand")}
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
        )}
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
        inputContainerStyle={{ borderWidth: 0 }}
        focusable={false}
        tabIndex={-1}
      />
    </View>
  );
}

function FilterChoice({
  title,
  value,
  testID,
  onPress,
}: {
  title: string;
  value?: string;
  testID: string;
  onPress: () => void;
}) {
  const s = useHubStyles();
  return (
    <View style={s.stack}>
      <AppText variant="labelMd" align="right">
        {title}
      </AppText>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={title}
        onPress={onPress}
        style={s.medicalRow}
      >
        <View style={s.flex}>
          <AppText
            variant="bodySm"
            color={value ? "primary" : "secondary"}
            align="right"
          >
            {value || `انتخاب ${title}`}
          </AppText>
        </View>
        <AppIcon name="ChevronDown" size={16} />
      </Pressable>
    </View>
  );
}
