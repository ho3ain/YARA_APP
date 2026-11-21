import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { HubOptionPicker, type PickerKind } from "./HubOptionPicker";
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
  modality?: string;
  gender?: string;
};

export const filterCount = (value: AppliedHubFilters) =>
  Object.values(value).filter((v) => Boolean(v?.trim())).length;

const labelFor: Record<string, string> = {
  specialty: "تخصص",
  city: "شهر",
  brand: "برند",
  modality: "نوع خدمت",
  gender: "جنسیت",
};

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

  // Quick filter definition with direct access to modal picker
  const quickFilters: {
    id: string;
    title: string;
    key: keyof AppliedHubFilters | null;
    pickerKind?: PickerKind;
    activeValue?: string;
  }[] = doctor
    ? [
        {
          id: "specialty",
          title: "تخصص",
          key: "specialty",
          pickerKind: "specialty",
          activeValue: value.specialty,
        },
        {
          id: "city",
          title: "شهر",
          key: "city",
          pickerKind: "city",
          activeValue: value.city,
        },
        {
          id: "modality",
          title: "نوع مشاوره",
          key: "modality",
          activeValue: value.modality,
        },
        {
          id: "gender",
          title: "جنسیت",
          key: "gender",
          activeValue: value.gender,
        },
      ]
    : [
        {
          id: "brand",
          title: "برند",
          key: "brand",
          pickerKind: "brand",
          activeValue: value.brand,
        },
        {
          id: "category",
          title: "دسته‌بندی",
          key: null,
          activeValue: undefined,
        },
        {
          id: "discount",
          title: "تخفیف‌دارها",
          key: null,
          activeValue: undefined,
        },
        {
          id: "in_stock",
          title: "موجود",
          key: null,
          activeValue: undefined,
        },
      ];

  const remove = (key: keyof AppliedHubFilters) => {
    const next = { ...value };
    delete next[key];
    onChange(next);
    setDraft(next);
  };

  const setSingleFilter = (key: keyof AppliedHubFilters, val: string | undefined) => {
    const next = { ...value };
    if (val && val.trim()) {
      next[key] = val.trim();
    } else {
      delete next[key];
    }
    onChange(next);
    setDraft(next);
  };

  const totalCount = filterCount(value);

  return (
    <View style={s.stack}>
      {/* Top Filter Buttons Row with Badges and Active Styling */}
      <View style={styles.filterRowContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScrollContent}
        >
          {quickFilters.map((filter) => {
            const isActive = Boolean(filter.activeValue);
            return (
              <Pressable
                key={filter.id}
                testID={`quick-filter-${filter.id}`}
                accessibilityRole="button"
                accessibilityLabel={`${filter.title}${isActive ? `، انتخاب شده: ${filter.activeValue}` : ""}`}
                onPress={() => {
                  if (filter.pickerKind) {
                    setPicker(filter.pickerKind);
                    onOpen();
                  } else {
                    onOpen();
                  }
                }}
                style={({ pressed }) => [
                  styles.filterBox,
                  {
                    backgroundColor: isActive
                      ? theme.colors.interactive.primarySubtle
                      : theme.colors.background.surface,
                    borderColor: isActive
                      ? theme.colors.action.primary
                      : theme.colors.border.neutral,
                  },
                  pressed && { opacity: 0.8 },
                ]}
              >
                {/* Badge Counter at Top-Left if selected */}
                {isActive ? (
                  <View
                    style={[
                      styles.topLeftBadge,
                      { backgroundColor: theme.colors.action.primary },
                    ]}
                  >
                    <AppText
                      variant="captionSm"
                      weight="bold"
                      style={{ color: "#FFFFFF", fontSize: 10, lineHeight: 12 }}
                    >
                      1
                    </AppText>
                  </View>
                ) : null}

                <View style={styles.filterBoxInner}>
                  <AppText
                    variant="captionSm"
                    weight={isActive ? "bold" : "medium"}
                    color={isActive ? "primary" : "secondary"}
                    numberOfLines={1}
                  >
                    {isActive ? `${filter.title}: ${filter.activeValue}` : filter.title}
                  </AppText>
                  <AppIcon
                    name={isActive ? "Check" : "ChevronDown"}
                    size={13}
                    color={
                      isActive
                        ? theme.colors.action.primary
                        : theme.colors.text.secondary
                    }
                  />
                </View>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Master Filter Button with Total Active Count */}
        <View style={styles.masterFilterWrapper}>
          <IconButton
            testID="hub-all-filters"
            icon="SlidersHorizontal"
            variant="solid"
            color={theme.colors.header.primary.foreground}
            style={{
              ...theme.shadows.sm,
              backgroundColor: theme.colors.action.primary,
              width: 38,
              height: 38,
              borderRadius: 12,
            }}
            accessibilityLabel={`همهٔ فیلترها، ${totalCount} فیلتر فعال`}
            onPress={() => {
              setPicker(null);
              onOpen();
            }}
          />
          {totalCount > 0 ? (
            <View
              style={[
                styles.totalBadge,
                { backgroundColor: theme.colors.status.accent },
              ]}
            >
              <AppText
                variant="captionSm"
                weight="bold"
                style={{ color: "#FFFFFF", fontSize: 11 }}
              >
                {new Intl.NumberFormat("fa-IR").format(totalCount)}
              </AppText>
            </View>
          ) : null}
        </View>
      </View>

      {/* Active Filter Tags */}
      {totalCount > 0 ? (
        <View style={styles.activeTagsRow}>
          {Object.entries(value)
            .filter(([, v]) => Boolean(v?.trim()))
            .map(([key, v]) => (
              <Pressable
                key={key}
                testID={`remove-filter-${key}`}
                accessibilityRole="button"
                accessibilityLabel={`حذف فیلتر ${labelFor[key] || key} ${v}`}
                onPress={() => remove(key as keyof AppliedHubFilters)}
                style={[
                  styles.activeTagChip,
                  {
                    backgroundColor: theme.colors.interactive.primarySubtle,
                    borderColor: theme.colors.action.primary,
                  },
                ]}
              >
                <AppText
                  variant="captionSm"
                  weight="medium"
                  style={{ color: theme.colors.action.primary }}
                >
                  {`${labelFor[key] || key}: ${v}`}
                </AppText>
                <AppIcon
                  name="X"
                  size={13}
                  color={theme.colors.action.primary}
                />
              </Pressable>
            ))}

          <Button
            title="پاک کردن همه"
            variant="ghost"
            size="sm"
            onPress={() => {
              setDraft({});
              onChange({});
            }}
          />
        </View>
      ) : null}

      {/* Main Filter Bottom Sheet */}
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
            ? `انتخاب ${labelFor[picker] || picker}`
            : doctor
              ? "فیلتر پیشرفته پزشکان"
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
                  onChange(draft);
                  onClose();
                }}
              />
              <Button
                testID="clear-hub-filters"
                title="پاک کردن همه"
                variant="ghost"
                onPress={() => {
                  setDraft({});
                  onChange({});
                }}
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
              const updated = { ...draft, [picker]: selected };
              setDraft(updated);
              onChange(updated);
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
                  title="شهر فعالیت"
                  value={draft.city}
                  onPress={() => setPicker("city")}
                />

                <AppText variant="labelMd" weight="bold" align="right">
                  نوع مشاوره و خدمت
                </AppText>
                <View style={styles.choiceGroup}>
                  {[
                    { label: "همه روش‌ها", val: undefined },
                    { label: "مشاوره آنلاین متنی", val: "آنلاین متنی" },
                    { label: "مشاوره تلفنی", val: "تلفنی" },
                    { label: "مشاوره تصویری", val: "تصویری" },
                    { label: "نوبت حضوری مطب", val: "حضوری" },
                  ].map((item) => {
                    const isSelected = draft.modality === item.val;
                    return (
                      <Pressable
                        key={item.label}
                        onPress={() => {
                          setDraft((d) => ({ ...d, modality: item.val }));
                        }}
                        style={[
                          styles.modalityPill,
                          isSelected && {
                            backgroundColor: theme.colors.action.primary,
                            borderColor: theme.colors.action.primary,
                          },
                        ]}
                      >
                        <AppText
                          variant="captionSm"
                          weight={isSelected ? "bold" : "medium"}
                          style={{ color: isSelected ? "#FFFFFF" : theme.colors.text.primary }}
                        >
                          {item.label}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>

                <AppText variant="labelMd" weight="bold" align="right">
                  جنسیت پزشک
                </AppText>
                <View style={styles.choiceGroup}>
                  {[
                    { label: "همه", val: undefined },
                    { label: "خانم", val: "خانم" },
                    { label: "آقا", val: "آقا" },
                  ].map((item) => {
                    const isSelected = draft.gender === item.val;
                    return (
                      <Pressable
                        key={item.label}
                        onPress={() => {
                          setDraft((d) => ({ ...d, gender: item.val }));
                        }}
                        style={[
                          styles.modalityPill,
                          isSelected && {
                            backgroundColor: theme.colors.action.primary,
                            borderColor: theme.colors.action.primary,
                          },
                        ]}
                      >
                        <AppText
                          variant="captionSm"
                          weight={isSelected ? "bold" : "medium"}
                          style={{ color: isSelected ? "#FFFFFF" : theme.colors.text.primary }}
                        >
                          {item.label}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            ) : (
              <>
                <FilterChoice
                  testID="filter-brand"
                  title="برند"
                  value={draft.brand}
                  onPress={() => setPicker("brand")}
                />
              </>
            )}
          </View>
        )}
      </Sheet>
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
  const theme = useAppTheme();
  return (
    <View style={s.stack}>
      <AppText variant="labelMd" weight="bold" align="right">
        {title}
      </AppText>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={title}
        onPress={onPress}
        style={[s.medicalRow, value ? { borderColor: theme.colors.action.primary } : null]}
      >
        <View style={s.flex}>
          <AppText
            variant="bodySm"
            weight={value ? "bold" : "normal"}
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

const styles = StyleSheet.create({
  filterRowContainer: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    marginVertical: 4,
  },
  filterScrollContent: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    paddingLeft: 4,
  },
  filterBox: {
    position: "relative",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1.2,
    minHeight: 38,
    justifyContent: "center",
  },
  filterBoxInner: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  topLeftBadge: {
    position: "absolute",
    top: -5,
    left: -5,
    width: 17,
    height: 17,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  },
  masterFilterWrapper: {
    position: "relative",
  },
  totalBadge: {
    position: "absolute",
    top: -4,
    left: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 3,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  },
  activeTagsRow: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
    marginTop: 2,
  },
  activeTagChip: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
    borderWidth: 1,
  },
  choiceGroup: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 8,
    marginVertical: 4,
  },
  modalityPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    backgroundColor: "#F8FAFC",
  },
});
