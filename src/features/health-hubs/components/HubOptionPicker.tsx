import React, { useState, useMemo } from "react";
import { Pressable, ScrollView, View, StyleSheet } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { SearchField } from "@/src/components/ui/SearchField";
import { Button } from "@/src/components/ui/Button";
import { useAppTheme } from "@/src/theme/useAppTheme";
import {
  useDirectoryOptions,
  useHubIdentity,
  useMedicationCatalog,
} from "../hooks";
import { HubFailure, HubNotice, HubSkeleton, useHubStyles } from "./HubUI";
import {
  POPULAR_CITIES,
  ALL_IRAN_CITIES,
  MASTER_MEDICAL_SPECIALTIES,
  filterCities,
  filterSpecialties,
} from "../data/iranLocationsAndSpecialties";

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
  const theme = useAppTheme();
  const [search, setSearch] = useState("");
  const { canReadCatalog } = useHubIdentity();

  const reference = useDirectoryOptions(
    kind === "specialty" ? "specialty" : "city",
    kind !== "brand",
  );
  const catalog = useMedicationCatalog({}, kind === "brand");
  const query = kind === "brand" ? catalog : reference;

  // Merge remote options with master Iranian dataset for 100% complete coverage
  const options = useMemo(() => {
    if (kind === "city") {
      const serverItems = (reference.data?.pages.flatMap((page) => page.items) ?? []).map(
        (it) => ({ key: it.key, label: it.label, value: it.value, province: "" }),
      );
      const combined = [...serverItems, ...ALL_IRAN_CITIES];
      const unique = [
        ...new Map(combined.map((item) => [item.value, item])).values(),
      ];
      if (!search.trim()) return unique;
      const q = search.trim().toLowerCase();
      return unique.filter(
        (c) =>
          c.label.toLowerCase().includes(q) ||
          c.value.toLowerCase().includes(q) ||
          (c.province && c.province.toLowerCase().includes(q)),
      );
    }

    if (kind === "specialty") {
      const serverItems = (reference.data?.pages.flatMap((page) => page.items) ?? []).map(
        (it) => ({ key: it.key, label: it.label, value: it.value }),
      );
      const combined = [...serverItems, ...MASTER_MEDICAL_SPECIALTIES];
      const unique = [
        ...new Map(combined.map((item) => [item.value, item])).values(),
      ];
      if (!search.trim()) return unique;
      const q = search.trim().toLowerCase();
      return unique.filter(
        (sp) =>
          sp.label.toLowerCase().includes(q) ||
          sp.value.toLowerCase().includes(q),
      );
    }

    // Brand picker
    const brands = [
      ...new Set(
        catalog.data?.pages.flatMap((page) =>
          page.items
            .map((item) => item.brand_name)
            .filter((v): v is string => Boolean(v?.trim())),
        ) ?? [],
      ),
    ].map((brand) => ({ key: brand, label: brand, value: brand }));

    if (!search.trim()) return brands;
    const q = search.trim().toLowerCase();
    return brands.filter((b) => b.label.toLowerCase().includes(q));
  }, [kind, reference.data, catalog.data, search]);

  if (kind === "brand" && !canReadCatalog) {
    return <HubNotice text="فهرست برندها برای این نقش در دسترس نیست." />;
  }

  const isCity = kind === "city";
  const isSpecialty = kind === "specialty";

  return (
    <View
      style={s.stack}
      accessibilityRole="radiogroup"
      accessibilityLabel={`انتخاب ${isCity ? "شهر" : isSpecialty ? "تخصص" : "برند"}`}
    >
      {/* Search Input for Instant Divar-style filtering */}
      <SearchField
        appearance="default"
        inputSize="sm"
        testID={`picker-search-${kind}`}
        accessibilityLabel={`جست‌وجوی ${isCity ? "شهر" : isSpecialty ? "تخصص" : "برند"}`}
        placeholder={
          isCity
            ? "جست‌وجوی نام شهر یا استان..."
            : isSpecialty
              ? "جست‌وجوی نام تخصص یا حوزه..."
              : "جست‌وجوی نام برند..."
        }
        value={search}
        onChangeText={setSearch}
      />

      {/* Popular shortcuts for 1-tap selection (Divar style) */}
      {!search.trim() && isCity ? (
        <View style={localStyles.popularSection}>
          <AppText variant="captionSm" weight="bold" color="secondary" align="right">
            شهرهای پرطرفدار:
          </AppText>
          <View style={localStyles.chipsWrap}>
            {POPULAR_CITIES.slice(0, 10).map((c) => {
              const isSelected = value === c.value;
              return (
                <Pressable
                  key={`pop-${c.key}`}
                  onPress={() => onSelect(c.value)}
                  style={[
                    localStyles.popularChip,
                    isSelected && {
                      backgroundColor: theme.colors.interactive.primarySubtle,
                      borderColor: theme.colors.action.primary,
                    },
                  ]}
                >
                  <AppText
                    variant="captionSm"
                    weight={isSelected ? "bold" : "medium"}
                    color={isSelected ? "primary" : "secondary"}
                  >
                    {c.label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {!search.trim() && isSpecialty ? (
        <View style={localStyles.popularSection}>
          <AppText variant="captionSm" weight="bold" color="secondary" align="right">
            تخصص‌های پرمراجعه:
          </AppText>
          <View style={localStyles.chipsWrap}>
            {MASTER_MEDICAL_SPECIALTIES.filter((s) => s.popular)
              .slice(0, 8)
              .map((sp) => {
                const isSelected = value === sp.value;
                return (
                  <Pressable
                    key={`pop-${sp.key}`}
                    onPress={() => onSelect(sp.value)}
                    style={[
                      localStyles.popularChip,
                      isSelected && {
                        backgroundColor: theme.colors.interactive.primarySubtle,
                        borderColor: theme.colors.action.primary,
                      },
                    ]}
                  >
                    <AppText
                      variant="captionSm"
                      weight={isSelected ? "bold" : "medium"}
                      color={isSelected ? "primary" : "secondary"}
                    >
                      {sp.label}
                    </AppText>
                  </Pressable>
                );
              })}
          </View>
        </View>
      ) : null}

      {/* Options List */}
      <View style={s.stack}>
        {!options.length ? (
          <HubNotice
            text={
              isCity
                ? "شهری با این عنوان پیدا نشد."
                : isSpecialty
                  ? "تخصصی با این عنوان پیدا نشد."
                  : "موردی پیدا نشد."
            }
          />
        ) : (
          options.map((option) => {
            const isSelected = value === option.value;
            return (
              <Pressable
                key={option.key}
                testID={`reference-option-${option.key}`}
                accessibilityRole="radio"
                accessibilityState={{ checked: isSelected }}
                aria-checked={isSelected}
                accessibilityLabel={option.label}
                onPress={() => onSelect(option.value)}
                style={[
                  s.medicalRow,
                  isSelected && {
                    backgroundColor: theme.colors.interactive.primarySubtle,
                    borderColor: theme.colors.action.primary,
                  },
                ]}
              >
                <View style={s.flex}>
                  <AppText
                    variant="bodySm"
                    weight={isSelected ? "bold" : "normal"}
                    align="right"
                  >
                    {option.label}
                  </AppText>
                  {"province" in option && option.province ? (
                    <AppText variant="captionSm" color="tertiary" align="right">
                      {option.province}
                    </AppText>
                  ) : null}
                </View>
                {isSelected ? (
                  <AppIcon
                    name="Check"
                    size={18}
                    color={theme.colors.action.primary}
                  />
                ) : null}
              </Pressable>
            );
          })
        )}
      </View>
    </View>
  );
}

const localStyles = StyleSheet.create({
  popularSection: {
    gap: 8,
    marginVertical: 4,
  },
  chipsWrap: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 6,
  },
  popularChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    backgroundColor: "#F8FAFC",
  },
});
