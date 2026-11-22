import React, { useState, useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { SearchField } from "@/src/components/ui/SearchField";
import { Sheet } from "@/src/components/ui/Sheet";
import { SpecialtyIcon, type SpecialtyIconKey } from "@/src/components/ui/SpecialtyIcon";
import type { HubKind } from "../catalog";
import { useHubStyles } from "./HubUI";
import {
  POPULAR_CITIES,
  ALL_IRAN_CITIES,
  MASTER_MEDICAL_SPECIALTIES,
} from "../data/iranLocationsAndSpecialties";

export type AppliedHubFilters = {
  specialty?: string;
  city?: string;
  brand?: string;
  modality?: string;
  gender?: string;
};

export const filterCount = (value: AppliedHubFilters) =>
  Object.values(value).filter((v) => Boolean(v?.trim())).length;

const DOCTOR_SPECIALTIES_SLIDER: {
  id: string;
  title: string;
  iconKey: SpecialtyIconKey;
}[] = [
  { id: "all", title: "همه", iconKey: "general" },
  { id: "قلب و عروق", title: "قلب و عروق", iconKey: "cardiology" },
  { id: "مغز و اعصاب", title: "مغز و اعصاب", iconKey: "neurology" },
  { id: "پوست و مو", title: "پوست و مو", iconKey: "dermatology" },
  { id: "کودکان و نوزادان", title: "کودکان", iconKey: "pediatric" },
  { id: "زنان و زایمان", title: "زنان و زایمان", iconKey: "gynecology" },
  { id: "بیماری‌های داخلی", title: "داخلی", iconKey: "internal" },
  { id: "چشم‌پزشکی", title: "چشم‌پزشکی", iconKey: "ophthalmology" },
  { id: "ارتوپدی", title: "ارتوپدی", iconKey: "orthopedics" },
  { id: "گوش، حلق و بینی", title: "گوش و حلق", iconKey: "ent" },
  { id: "دندان‌پزشکی", title: "دندان‌پزشکی", iconKey: "dentistry" },
  { id: "غدد و متابولیسم", title: "غدد و دیابت", iconKey: "endocrinology" },
  { id: "کلیه و مجاری ادراری", title: "کلیه و مجاری", iconKey: "nephrology" },
  { id: "جراحی عمومی", title: "جراحی عمومی", iconKey: "general_surgery" },
  { id: "تغذیه و رژیم‌درمانی", title: "تغذیه", iconKey: "nutrition" },
  { id: "ناباروری و نازایی", title: "ناباروری", iconKey: "infertility" },
  { id: "اورولوژی", title: "اورولوژی", iconKey: "urology" },
  { id: "انکولوژی", title: "انکولوژی", iconKey: "oncology" },
  { id: "ریه و دستگاه تنفسی", title: "ریه و تنفس", iconKey: "respiratory" },
  { id: "کبد و گوارش", title: "کبد و گوارش", iconKey: "hepatology" },
  { id: "جراحی مغز و اعصاب", title: "جراحی اعصاب", iconKey: "neurosurgery" },
  { id: "جراحی چاقی و لاپاراسکوپی", title: "جراحی چاقی", iconKey: "obesity" },
  { id: "جراحی زیبایی و پلاستیک", title: "جراحی زیبایی", iconKey: "plastic_surgery" },
  { id: "شنوایی‌سنجی", title: "شنوایی‌سنجی", iconKey: "audiology" },
  { id: "اورولوژی و سلامت مردان", title: "سلامت مردان", iconKey: "andrology" },
];

const MODALITY_OPTIONS = [
  {
    val: undefined,
    label: "همه روش‌های مشاوره",
    icon: "Stethoscope" as const,
    description: "نمایش همه پزشکان با هر شیوه ارتباطی",
  },
  {
    val: "آنلاین متنی",
    label: "مشاوره آنلاین متنی",
    icon: "MessagesSquare" as const,
    description: "گفت‌وگو با پزشک از طریق ارسال پیام و پرونده",
  },
  {
    val: "تلفنی",
    label: "مشاوره تلفنی",
    icon: "Phone" as const,
    description: "ارتباط صوتی مستقیم و اختصاصی با پزشک",
  },
  {
    val: "تصویری",
    label: "مشاوره تصویری",
    icon: "Video" as const,
    description: "ویزیت ویدیویی زنده با پزشک متخصص",
  },
  {
    val: "حضوری",
    label: "ویزیت حضوری مطب",
    icon: "MapPin" as const,
    description: "رزرو نوبت و مراجعه حضوری به مطب یا کلینیک",
  },
];

const GENDER_OPTIONS = [
  {
    val: undefined,
    label: "همه پزشکان (بدون ترجیح)",
    icon: "Users" as const,
  },
  {
    val: "خانم",
    label: "پزشک خانم",
    icon: "UserCheck" as const,
  },
  {
    val: "آقا",
    label: "پزشک آقا",
    icon: "User" as const,
  },
];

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
  const doctor = kind === "doctor";

  // Dedicated Sheet states
  const [citySheetOpen, setCitySheetOpen] = useState(false);
  const [modalitySheetOpen, setModalitySheetOpen] = useState(false);
  const [genderSheetOpen, setGenderSheetOpen] = useState(false);

  // City Search Query inside sheet
  const [citySearch, setCitySearch] = useState("");

  const activeCount = filterCount(value);

  // Filtered Cities list for City Picker Sheet
  const cityList = useMemo(() => {
    if (!citySearch.trim()) return ALL_IRAN_CITIES;
    const q = citySearch.trim().toLowerCase();
    return ALL_IRAN_CITIES.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        (c.province && c.province.toLowerCase().includes(q)),
    );
  }, [citySearch]);

  const selectSpecialty = (specId: string) => {
    if (specId === "all" || value.specialty === specId) {
      const next = { ...value };
      delete next.specialty;
      onChange(next);
    } else {
      onChange({ ...value, specialty: specId });
    }
  };

  const selectCity = (cityVal: string | undefined) => {
    if (!cityVal || value.city === cityVal) {
      const next = { ...value };
      delete next.city;
      onChange(next);
    } else {
      onChange({ ...value, city: cityVal });
    }
    setCitySheetOpen(false);
  };

  const selectModality = (modVal: string | undefined) => {
    if (!modVal || value.modality === modVal) {
      const next = { ...value };
      delete next.modality;
      onChange(next);
    } else {
      onChange({ ...value, modality: modVal });
    }
    setModalitySheetOpen(false);
  };

  const selectGender = (genVal: string | undefined) => {
    if (!genVal || value.gender === genVal) {
      const next = { ...value };
      delete next.gender;
      onChange(next);
    } else {
      onChange({ ...value, gender: genVal });
    }
    setGenderSheetOpen(false);
  };

  const clearAllFilters = () => {
    onChange({});
  };

  if (!doctor) {
    // Pharmacy / Store basic fallback
    return (
      <View style={s.stack}>
        <View style={styles.filterRowContainer}>
          <Pressable
            testID="quick-filter-brand"
            onPress={onOpen}
            style={[
              styles.filterChipBox,
              {
                backgroundColor: value.brand
                  ? theme.colors.action.primarySoft
                  : theme.colors.background.surface,
                borderColor: value.brand
                  ? theme.colors.action.primary
                  : theme.colors.border.secondary,
              },
            ]}
          >
            <AppText variant="captionSm" weight="medium">
              {value.brand ? `برند: ${value.brand}` : "انتخاب برند"}
            </AppText>
            <AppIcon name="ChevronDown" size={14} />
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.doctorFilterContainer}>
      {/* 1. Specialty Slider: 1x1 Square Boxes with SVGs extracted from reference image */}
      <View style={styles.specialtySliderSection}>
        <View style={styles.specialtyHeaderRow}>
          <AppText variant="labelSm" weight="bold" color="secondary" align="right">
            انتخاب تخصص پزشکی:
          </AppText>
          {value.specialty ? (
            <Pressable onPress={() => selectSpecialty("all")}>
              <AppText
                variant="captionSm"
                weight="bold"
                style={{ color: theme.colors.action.primary }}
              >
                پاک کردن تخصص
              </AppText>
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.specialtySliderScroll}
        >
          {DOCTOR_SPECIALTIES_SLIDER.map((spec) => {
            const isSelected =
              spec.id === "all"
                ? !value.specialty
                : value.specialty === spec.id;

            return (
              <Pressable
                key={spec.id}
                testID={`specialty-box-${spec.id}`}
                accessibilityRole="button"
                accessibilityLabel={spec.title}
                onPress={() => selectSpecialty(spec.id)}
                style={({ pressed }) => [
                  styles.specialty1x1Box,
                  {
                    backgroundColor: isSelected
                      ? theme.colors.action.primarySoft
                      : theme.colors.background.surface,
                    borderColor: isSelected
                      ? theme.colors.action.primary
                      : theme.colors.border.secondary,
                    borderWidth: isSelected ? 2 : 1,
                    ...theme.shadows.xs,
                  },
                  pressed && { opacity: 0.85 },
                ]}
              >
                <View
                  style={[
                    styles.specialtyIconWrap,
                    {
                      backgroundColor: isSelected
                        ? theme.colors.background.surface
                        : theme.colors.background.secondary,
                    },
                  ]}
                >
                  <SpecialtyIcon
                    specialty={spec.iconKey}
                    size={28}
                    color={
                      isSelected
                        ? theme.colors.action.primary
                        : theme.colors.text.secondary
                    }
                  />
                </View>

                <AppText
                  variant="captionSm"
                  weight={isSelected ? "bold" : "medium"}
                  align="center"
                  numberOfLines={2}
                  style={[
                    styles.specialtyBoxText,
                    {
                      color: isSelected
                        ? theme.colors.action.primary
                        : theme.colors.text.primary,
                    },
                  ]}
                >
                  {spec.title}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* 2. Three Dedicated Filter Chips (City, Modality, Gender) + Reset */}
      <View style={styles.chipsRowContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScrollContent}
        >
          {/* City Filter Chip */}
          <Pressable
            testID="filter-city"
            accessibilityRole="button"
            accessibilityLabel={`فیلتر شهر ${value.city ? `انتخاب شده: ${value.city}` : ""}`}
            onPress={() => setCitySheetOpen(true)}
            style={({ pressed }) => [
              styles.filterChipBox,
              {
                backgroundColor: value.city
                  ? theme.colors.action.primarySoft
                  : theme.colors.background.surface,
                borderColor: value.city
                  ? theme.colors.action.primary
                  : theme.colors.border.secondary,
              },
              pressed && { opacity: 0.8 },
            ]}
          >
            <AppIcon
              name="MapPin"
              size={14}
              color={
                value.city
                  ? theme.colors.action.primary
                  : theme.colors.text.secondary
              }
            />
            <AppText
              variant="captionSm"
              weight={value.city ? "bold" : "medium"}
              style={{
                color: value.city
                  ? theme.colors.action.primary
                  : theme.colors.text.primary,
              }}
            >
              {value.city ? `شهر: ${value.city}` : "انتخاب شهر"}
            </AppText>
            <AppIcon
              name="ChevronDown"
              size={13}
              color={
                value.city
                  ? theme.colors.action.primary
                  : theme.colors.text.tertiary
              }
            />
          </Pressable>

          {/* Modality Filter Chip */}
          <Pressable
            testID="filter-modality"
            accessibilityRole="button"
            accessibilityLabel={`نوع مشاوره ${value.modality ? `انتخاب شده: ${value.modality}` : ""}`}
            onPress={() => setModalitySheetOpen(true)}
            style={({ pressed }) => [
              styles.filterChipBox,
              {
                backgroundColor: value.modality
                  ? theme.colors.action.primarySoft
                  : theme.colors.background.surface,
                borderColor: value.modality
                  ? theme.colors.action.primary
                  : theme.colors.border.secondary,
              },
              pressed && { opacity: 0.8 },
            ]}
          >
            <AppIcon
              name="MessagesSquare"
              size={14}
              color={
                value.modality
                  ? theme.colors.action.primary
                  : theme.colors.text.secondary
              }
            />
            <AppText
              variant="captionSm"
              weight={value.modality ? "bold" : "medium"}
              style={{
                color: value.modality
                  ? theme.colors.action.primary
                  : theme.colors.text.primary,
              }}
            >
              {value.modality ? `نوع ویزیت: ${value.modality}` : "نوع مشاوره"}
            </AppText>
            <AppIcon
              name="ChevronDown"
              size={13}
              color={
                value.modality
                  ? theme.colors.action.primary
                  : theme.colors.text.tertiary
              }
            />
          </Pressable>

          {/* Gender Filter Chip */}
          <Pressable
            testID="filter-gender"
            accessibilityRole="button"
            accessibilityLabel={`جنسیت پزشک ${value.gender ? `انتخاب شده: ${value.gender}` : ""}`}
            onPress={() => setGenderSheetOpen(true)}
            style={({ pressed }) => [
              styles.filterChipBox,
              {
                backgroundColor: value.gender
                  ? theme.colors.action.primarySoft
                  : theme.colors.background.surface,
                borderColor: value.gender
                  ? theme.colors.action.primary
                  : theme.colors.border.secondary,
              },
              pressed && { opacity: 0.8 },
            ]}
          >
            <AppIcon
              name="User"
              size={14}
              color={
                value.gender
                  ? theme.colors.action.primary
                  : theme.colors.text.secondary
              }
            />
            <AppText
              variant="captionSm"
              weight={value.gender ? "bold" : "medium"}
              style={{
                color: value.gender
                  ? theme.colors.action.primary
                  : theme.colors.text.primary,
              }}
            >
              {value.gender ? `جنسیت: ${value.gender}` : "جنسیت پزشک"}
            </AppText>
            <AppIcon
              name="ChevronDown"
              size={13}
              color={
                value.gender
                  ? theme.colors.action.primary
                  : theme.colors.text.tertiary
              }
            />
          </Pressable>

          {/* Clear Filters Button */}
          {activeCount > 0 ? (
            <Pressable
              testID="clear-all-filters-chip"
              onPress={clearAllFilters}
              style={[
                styles.filterChipBox,
                {
                  backgroundColor: theme.colors.status.errorSoft,
                  borderColor: theme.colors.status.error,
                },
              ]}
            >
              <AppIcon
                name="X"
                size={13}
                color={theme.colors.status.error}
              />
              <AppText
                variant="captionSm"
                weight="bold"
                style={{ color: theme.colors.status.error }}
              >
                پاک کردن فیلترها
              </AppText>
            </Pressable>
          ) : null}
        </ScrollView>
      </View>

      {/* ========================================================================= */}
      {/* 3. Dedicated City Picker Bottom Sheet (Horizontal Important + Zebra List) */}
      {/* ========================================================================= */}
      <Sheet
        visible={citySheetOpen}
        onClose={() => setCitySheetOpen(false)}
        title="انتخاب شهر فعالیت پزشک"
        titleAlign="center"
        scrollable
        maxHeight="expanded"
      >
        <View style={styles.sheetInnerContainer}>
          {/* Top Horizontal Scroll Rail of Major Cities */}
          <View style={styles.popularCitiesSection}>
            <AppText variant="labelSm" weight="bold" color="secondary" align="right">
              شهرهای مهم و پرتردد:
            </AppText>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.popularCitiesScroll}
            >
              <Pressable
                onPress={() => selectCity(undefined)}
                style={[
                  styles.popularCityChip,
                  {
                    backgroundColor: !value.city
                      ? theme.colors.action.primarySoft
                      : theme.colors.background.surface,
                    borderColor: !value.city
                      ? theme.colors.action.primary
                      : theme.colors.border.secondary,
                    borderWidth: !value.city ? 1.5 : 1,
                  },
                ]}
              >
                <AppText
                  variant="captionSm"
                  weight={!value.city ? "bold" : "medium"}
                  style={{
                    color: !value.city
                      ? theme.colors.action.primary
                      : theme.colors.text.primary,
                  }}
                >
                  همه شهرها
                </AppText>
              </Pressable>

              {POPULAR_CITIES.map((c) => {
                const isSelected = value.city === c.value;
                return (
                  <Pressable
                    key={`pop-${c.key}`}
                    onPress={() => selectCity(c.value)}
                    style={[
                      styles.popularCityChip,
                      {
                        backgroundColor: isSelected
                          ? theme.colors.action.primarySoft
                          : theme.colors.background.surface,
                        borderColor: isSelected
                          ? theme.colors.action.primary
                          : theme.colors.border.secondary,
                        borderWidth: isSelected ? 1.5 : 1,
                      },
                    ]}
                  >
                    <AppText
                      variant="captionSm"
                      weight={isSelected ? "bold" : "medium"}
                      style={{
                        color: isSelected
                          ? theme.colors.action.primary
                          : theme.colors.text.primary,
                      }}
                    >
                      {c.label}
                    </AppText>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {/* Search Box for full list */}
          <SearchField
            appearance="default"
            inputSize="sm"
            testID="picker-search-city"
            accessibilityLabel="جست‌وجوی شهر"
            placeholder="جست‌وجوی نام شهر یا استان..."
            value={citySearch}
            onChangeText={setCitySearch}
          />

          {/* Zebra-striped Table/List with Checkbox, No Radius, No Shadow */}
          <View style={styles.zebraTableContainer}>
            {cityList.map((item, idx) => {
              const isSelected = value.city === item.value;
              const isEven = idx % 2 === 0;
              const rowBg = isEven
                ? theme.colors.background.surface
                : theme.isDark
                  ? "#1E293B"
                  : "#F8FAFC";

              return (
                <Pressable
                  key={item.key}
                  testID={`reference-option-${item.key}`}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isSelected }}
                  onPress={() => selectCity(isSelected ? undefined : item.value)}
                  style={({ pressed }) => [
                    styles.zebraRow,
                    {
                      backgroundColor: rowBg,
                      borderBottomColor: theme.colors.border.subtle,
                    },
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <View style={styles.zebraTextColumn}>
                    <AppText
                      variant="bodySm"
                      weight={isSelected ? "bold" : "normal"}
                      align="right"
                    >
                      {item.label}
                    </AppText>
                    {item.province ? (
                      <AppText variant="captionSm" color="tertiary" align="right">
                        {`استان ${item.province}`}
                      </AppText>
                    ) : null}
                  </View>

                  {/* Clean Checkbox */}
                  <AppIcon
                    name={isSelected ? "CheckSquare" : "Square"}
                    size={20}
                    color={
                      isSelected
                        ? theme.colors.action.primary
                        : theme.colors.text.tertiary
                    }
                  />
                </Pressable>
              );
            })}
          </View>
        </View>
      </Sheet>

      {/* ========================================================================= */}
      {/* 4. Dedicated Modality Picker Bottom Sheet                                  */}
      {/* ========================================================================= */}
      <Sheet
        visible={modalitySheetOpen}
        onClose={() => setModalitySheetOpen(false)}
        title="انتخاب نوع خدمت و مشاوره"
        titleAlign="center"
      >
        <View style={styles.modalitiesStack}>
          {MODALITY_OPTIONS.map((item) => {
            const isSelected = value.modality === item.val;
            return (
              <Pressable
                key={item.label}
                onPress={() => selectModality(item.val)}
                style={({ pressed }) => [
                  styles.optionCardRow,
                  {
                    backgroundColor: isSelected
                      ? theme.colors.action.primarySoft
                      : theme.colors.background.surface,
                    borderColor: isSelected
                      ? theme.colors.action.primary
                      : theme.colors.border.secondary,
                    borderWidth: isSelected ? 1.5 : 1,
                  },
                  pressed && { opacity: 0.85 },
                ]}
              >
                <View style={styles.optionIconTitleWrap}>
                  <View
                    style={[
                      styles.optionIconCircle,
                      {
                        backgroundColor: isSelected
                          ? theme.colors.action.primary
                          : theme.colors.background.secondary,
                      },
                    ]}
                  >
                    <AppIcon
                      name={item.icon}
                      size={20}
                      color={
                        isSelected ? "#FFFFFF" : theme.colors.action.primary
                      }
                    />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText
                      variant="bodySm"
                      weight={isSelected ? "bold" : "medium"}
                      align="right"
                    >
                      {item.label}
                    </AppText>
                    <AppText variant="captionSm" color="secondary" align="right">
                      {item.description}
                    </AppText>
                  </View>
                </View>

                <AppIcon
                  name={isSelected ? "CheckCircle2" : "Circle"}
                  size={20}
                  color={
                    isSelected
                      ? theme.colors.action.primary
                      : theme.colors.text.tertiary
                  }
                />
              </Pressable>
            );
          })}
        </View>
      </Sheet>

      {/* ========================================================================= */}
      {/* 5. Dedicated Gender Picker Bottom Sheet                                    */}
      {/* ========================================================================= */}
      <Sheet
        visible={genderSheetOpen}
        onClose={() => setGenderSheetOpen(false)}
        title="انتخاب جنسیت پزشک"
        titleAlign="center"
      >
        <View style={styles.modalitiesStack}>
          {GENDER_OPTIONS.map((item) => {
            const isSelected = value.gender === item.val;
            return (
              <Pressable
                key={item.label}
                onPress={() => selectGender(item.val)}
                style={({ pressed }) => [
                  styles.optionCardRow,
                  {
                    backgroundColor: isSelected
                      ? theme.colors.action.primarySoft
                      : theme.colors.background.surface,
                    borderColor: isSelected
                      ? theme.colors.action.primary
                      : theme.colors.border.secondary,
                    borderWidth: isSelected ? 1.5 : 1,
                  },
                  pressed && { opacity: 0.85 },
                ]}
              >
                <View style={styles.optionIconTitleWrap}>
                  <View
                    style={[
                      styles.optionIconCircle,
                      {
                        backgroundColor: isSelected
                          ? theme.colors.action.primary
                          : theme.colors.background.secondary,
                      },
                    ]}
                  >
                    <AppIcon
                      name={item.icon}
                      size={20}
                      color={
                        isSelected ? "#FFFFFF" : theme.colors.action.primary
                      }
                    />
                  </View>
                  <AppText
                    variant="bodySm"
                    weight={isSelected ? "bold" : "medium"}
                    align="right"
                  >
                    {item.label}
                  </AppText>
                </View>

                <AppIcon
                  name={isSelected ? "CheckCircle2" : "Circle"}
                  size={20}
                  color={
                    isSelected
                      ? theme.colors.action.primary
                      : theme.colors.text.tertiary
                  }
                />
              </Pressable>
            );
          })}
        </View>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  doctorFilterContainer: {
    gap: 14,
    marginVertical: 4,
  },
  specialtySliderSection: {
    gap: 8,
  },
  specialtyHeaderRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 2,
  },
  specialtySliderScroll: {
    flexDirection: "row-reverse",
    gap: 10,
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  specialty1x1Box: {
    width: 82,
    height: 82,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    padding: 6,
    gap: 6,
  },
  specialtyIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  specialtyBoxText: {
    fontSize: 11,
    lineHeight: 14,
  },
  chipsRowContainer: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
  },
  chipsScrollContent: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 2,
  },
  filterChipBox: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1.2,
    minHeight: 38,
  },
  filterRowContainer: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
  },
  sheetInnerContainer: {
    gap: 14,
    paddingBottom: 20,
  },
  popularCitiesSection: {
    gap: 8,
  },
  popularCitiesScroll: {
    flexDirection: "row-reverse",
    gap: 8,
    paddingVertical: 4,
  },
  popularCityChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
  },
  zebraTableContainer: {
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    overflow: "hidden",
  },
  zebraRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderRadius: 0,
  },
  zebraTextColumn: {
    flex: 1,
    gap: 2,
  },
  modalitiesStack: {
    gap: 10,
    paddingBottom: 20,
  },
  optionCardRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 14,
    borderRadius: 18,
  },
  optionIconTitleWrap: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  optionIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
});
