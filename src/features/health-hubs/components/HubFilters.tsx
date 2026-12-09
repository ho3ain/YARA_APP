import React, { useState, useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { SearchField } from "@/src/components/ui/SearchField";
import { Sheet } from "@/src/components/ui/Sheet";
import { SpecialtyIcon, type SpecialtyIconKey } from "@/src/components/ui/SpecialtyIcon";
import { HubOptionPicker, type PickerKind } from "./HubOptionPicker";
import type { HubKind } from "../catalog";
import { useHubStyles } from "./HubUI";
import {
  POPULAR_CITIES,
  ALL_IRAN_CITIES,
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

const DOCTOR_SPECIALTIES_LIST: {
  id: string;
  title: string;
  iconKey: SpecialtyIconKey;
}[] = [
  { id: "all", title: "همه تخصص‌ها", iconKey: "general" },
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
  role,
  value,
  applied,
  onChange,
  onApply,
  open,
  visible,
  onOpen,
  onClose,
}: {
  kind?: HubKind;
  role?: HubKind;
  value?: AppliedHubFilters;
  applied?: AppliedHubFilters;
  onChange?: (value: AppliedHubFilters) => void;
  onApply?: (value: AppliedHubFilters) => void;
  open?: boolean;
  visible?: boolean;
  onOpen?: () => void;
  onClose?: () => void;
}) {
  const effectiveValue = value ?? applied ?? {};
  const effectiveKind = kind ?? role ?? "doctor";
  const effectiveOpen = open ?? visible ?? false;
  const effectiveOnChange = onChange ?? onApply ?? (() => {});

  const s = useHubStyles();
  const theme = useAppTheme();
  const doctor = effectiveKind === "doctor";

  // Master sheet state
  const [picker, setPicker] = useState<PickerKind | null>(null);
  const [masterDraft, setMasterDraft] = useState<AppliedHubFilters>(effectiveValue);

  // Dedicated Sheet visibility states
  const [specialtySheetOpen, setSpecialtySheetOpen] = useState(false);
  const [citySheetOpen, setCitySheetOpen] = useState(false);
  const [modalitySheetOpen, setModalitySheetOpen] = useState(false);
  const [genderSheetOpen, setGenderSheetOpen] = useState(false);

  // Draft filter selections
  const [draftSpecialty, setDraftSpecialty] = useState<string | undefined>(effectiveValue.specialty);
  const [draftCity, setDraftCity] = useState<string | undefined>(effectiveValue.city);
  const [draftModality, setDraftModality] = useState<string | undefined>(effectiveValue.modality);
  const [draftGender, setDraftGender] = useState<string | undefined>(effectiveValue.gender);

  // Search queries inside sheets
  const [specialtySearch, setSpecialtySearch] = useState("");
  const [citySearch, setCitySearch] = useState("");

  const activeCount = filterCount(effectiveValue);

  // Filtered Specialties list for Specialty Sheet
  const filteredSpecialties = useMemo(() => {
    if (!specialtySearch.trim()) return DOCTOR_SPECIALTIES_LIST;
    const q = specialtySearch.trim().toLowerCase();
    return DOCTOR_SPECIALTIES_LIST.filter((s) =>
      s.title.toLowerCase().includes(q) || s.id.toLowerCase().includes(q),
    );
  }, [specialtySearch]);

  // Filtered Cities list for City Sheet
  const cityList = useMemo(() => {
    if (!citySearch.trim()) return ALL_IRAN_CITIES;
    const q = citySearch.trim().toLowerCase();
    return ALL_IRAN_CITIES.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        (c.province && c.province.toLowerCase().includes(q)),
    );
  }, [citySearch]);

  // Apply Handlers with Confirmation
  const handleApplySpecialty = () => {
    const next = { ...effectiveValue };
    if (draftSpecialty && draftSpecialty !== "all") {
      next.specialty = draftSpecialty;
    } else {
      delete next.specialty;
    }
    effectiveOnChange(next);
    setSpecialtySheetOpen(false);
  };

  const handleApplyCity = () => {
    const next = { ...effectiveValue };
    if (draftCity) {
      next.city = draftCity;
    } else {
      delete next.city;
    }
    effectiveOnChange(next);
    setCitySheetOpen(false);
  };

  const handleApplyModality = () => {
    const next = { ...effectiveValue };
    if (draftModality) {
      next.modality = draftModality;
    } else {
      delete next.modality;
    }
    effectiveOnChange(next);
    setModalitySheetOpen(false);
  };

  const handleApplyGender = () => {
    const next = { ...effectiveValue };
    if (draftGender) {
      next.gender = draftGender;
    } else {
      delete next.gender;
    }
    effectiveOnChange(next);
    setGenderSheetOpen(false);
  };

  const clearAllFilters = () => {
    setDraftSpecialty(undefined);
    setDraftCity(undefined);
    setDraftModality(undefined);
    setDraftGender(undefined);
    effectiveOnChange({});
  };

  if (!doctor) {
    return (
      <View style={s.stack}>
        <View style={styles.filterRowContainer}>
          <Pressable
            testID="quick-filter-brand"
            onPress={onOpen}
            style={[
              styles.filterChipBox,
              {
                backgroundColor: effectiveValue.brand
                  ? theme.colors.action.primarySoft
                  : theme.colors.background.surface,
                borderColor: effectiveValue.brand
                  ? theme.colors.action.primary
                  : theme.colors.border.secondary,
              },
            ]}
          >
            <AppText variant="captionSm" weight="medium">
              {effectiveValue.brand ? `برند: ${effectiveValue.brand}` : "انتخاب برند"}
            </AppText>
            <AppIcon name="ChevronDown" size={14} />
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.doctorFilterContainer}>
      {/* 4 Dedicated Filter Buttons Row + Reset Filter Button */}
      <View style={styles.chipsRowContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScrollContent}
        >
          {/* 1. Specialty Filter Button */}
          <Pressable
            testID="quick-filter-specialty"
            accessibilityRole="button"
            accessibilityLabel={`فیلتر تخصص ${effectiveValue.specialty ? `انتخاب شده: ${effectiveValue.specialty}` : ""}`}
            onPress={() => {
              setDraftSpecialty(effectiveValue.specialty);
              setSpecialtySheetOpen(true);
            }}
            style={({ pressed }) => [
              styles.filterChipBox,
              {
                backgroundColor: effectiveValue.specialty
                  ? theme.colors.action.primarySoft
                  : theme.colors.background.surface,
                borderColor: effectiveValue.specialty
                  ? theme.colors.action.primary
                  : theme.colors.border.secondary,
              },
              pressed && { opacity: 0.8 },
            ]}
          >
            <AppIcon
              name="Stethoscope"
              size={14}
              color={
                effectiveValue.specialty
                  ? theme.colors.action.primary
                  : theme.colors.text.secondary
              }
            />
            <AppText
              variant="captionSm"
              weight={effectiveValue.specialty ? "bold" : "medium"}
              style={{
                color: effectiveValue.specialty
                  ? theme.colors.action.primary
                  : theme.colors.text.primary,
              }}
            >
              {effectiveValue.specialty ? `تخصص: ${effectiveValue.specialty}` : "تخصص"}
            </AppText>
            <AppIcon
              name="ChevronDown"
              size={13}
              color={
                effectiveValue.specialty
                  ? theme.colors.action.primary
                  : theme.colors.text.tertiary
              }
            />
          </Pressable>

          {/* 2. City Filter Button */}
          <Pressable
            testID="quick-filter-city"
            accessibilityRole="button"
            accessibilityLabel={`فیلتر شهر ${effectiveValue.city ? `انتخاب شده: ${effectiveValue.city}` : ""}`}
            onPress={() => {
              setDraftCity(effectiveValue.city);
              setCitySheetOpen(true);
            }}
            style={({ pressed }) => [
              styles.filterChipBox,
              {
                backgroundColor: effectiveValue.city
                  ? theme.colors.action.primarySoft
                  : theme.colors.background.surface,
                borderColor: effectiveValue.city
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
                effectiveValue.city
                  ? theme.colors.action.primary
                  : theme.colors.text.secondary
              }
            />
            <AppText
              variant="captionSm"
              weight={effectiveValue.city ? "bold" : "medium"}
              style={{
                color: effectiveValue.city
                  ? theme.colors.action.primary
                  : theme.colors.text.primary,
              }}
            >
              {effectiveValue.city ? `شهر: ${effectiveValue.city}` : "شهر"}
            </AppText>
            <AppIcon
              name="ChevronDown"
              size={13}
              color={
                effectiveValue.city
                  ? theme.colors.action.primary
                  : theme.colors.text.tertiary
              }
            />
          </Pressable>

          {/* 3. Modality Filter Button */}
          <Pressable
            testID="quick-filter-modality"
            accessibilityRole="button"
            accessibilityLabel={`نوع مشاوره ${effectiveValue.modality ? `انتخاب شده: ${effectiveValue.modality}` : ""}`}
            onPress={() => {
              setDraftModality(effectiveValue.modality);
              setModalitySheetOpen(true);
            }}
            style={({ pressed }) => [
              styles.filterChipBox,
              {
                backgroundColor: effectiveValue.modality
                  ? theme.colors.action.primarySoft
                  : theme.colors.background.surface,
                borderColor: effectiveValue.modality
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
                effectiveValue.modality
                  ? theme.colors.action.primary
                  : theme.colors.text.secondary
              }
            />
            <AppText
              variant="captionSm"
              weight={effectiveValue.modality ? "bold" : "medium"}
              style={{
                color: effectiveValue.modality
                  ? theme.colors.action.primary
                  : theme.colors.text.primary,
              }}
            >
              {effectiveValue.modality ? `نوع ویزیت: ${effectiveValue.modality}` : "نوع مشاوره"}
            </AppText>
            <AppIcon
              name="ChevronDown"
              size={13}
              color={
                effectiveValue.modality
                  ? theme.colors.action.primary
                  : theme.colors.text.tertiary
              }
            />
          </Pressable>

          {/* 4. Gender Filter Button */}
          <Pressable
            testID="quick-filter-gender"
            accessibilityRole="button"
            accessibilityLabel={`جنسیت پزشک ${effectiveValue.gender ? `انتخاب شده: ${effectiveValue.gender}` : ""}`}
            onPress={() => {
              setDraftGender(effectiveValue.gender);
              setGenderSheetOpen(true);
            }}
            style={({ pressed }) => [
              styles.filterChipBox,
              {
                backgroundColor: effectiveValue.gender
                  ? theme.colors.action.primarySoft
                  : theme.colors.background.surface,
                borderColor: effectiveValue.gender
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
                effectiveValue.gender
                  ? theme.colors.action.primary
                  : theme.colors.text.secondary
              }
            />
            <AppText
              variant="captionSm"
              weight={effectiveValue.gender ? "bold" : "medium"}
              style={{
                color: effectiveValue.gender
                  ? theme.colors.action.primary
                  : theme.colors.text.primary,
              }}
            >
              {effectiveValue.gender ? `جنسیت: ${effectiveValue.gender}` : "جنسیت پزشک"}
            </AppText>
            <AppIcon
              name="ChevronDown"
              size={13}
              color={
                effectiveValue.gender
                  ? theme.colors.action.primary
                  : theme.colors.text.tertiary
              }
            />
          </Pressable>

          {/* 5. Clear All Filters Button */}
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
      {/* A. Dedicated Specialty Sheet (Search + Vertical Stack List + Confirm)      */}
      {/* ========================================================================= */}
      <Sheet
        visible={specialtySheetOpen}
        onClose={() => setSpecialtySheetOpen(false)}
        showCloseButton={false}
        title="انتخاب تخصص پزشکی"
        titleAlign="center"
        scrollable
        maxHeight="expanded"
        footer={
          <View style={styles.sheetFooterWrap}>
            <Button
              title="تأیید و اعمال تخصص"
              variant="primary"
              fullWidth
              onPress={handleApplySpecialty}
            />
            {draftSpecialty ? (
              <Button
                title="حذف فیلتر تخصص"
                variant="ghost"
                fullWidth
                onPress={() => {
                  setDraftSpecialty(undefined);
                  const next = { ...effectiveValue };
                  delete next.specialty;
                  effectiveOnChange(next);
                  setSpecialtySheetOpen(false);
                }}
              />
            ) : null}
          </View>
        }
      >
        <View style={styles.sheetInnerContainer}>
          {/* Search Box on Top */}
          <SearchField
            appearance="default"
            inputSize="sm"
            testID="picker-search-specialty"
            accessibilityLabel="جست‌وجوی تخصص"
            placeholder="جست‌وجوی نام تخصص یا فوق‌تخصص..."
            value={specialtySearch}
            onChangeText={setSpecialtySearch}
          />

          {/* Vertical Stack List (matching City picker, removing horizontal scroll) */}
          <View style={styles.zebraTableContainer}>
            {filteredSpecialties.map((spec, index) => {
              const isSelected =
                spec.id === "all"
                  ? !draftSpecialty
                  : draftSpecialty === spec.id || draftSpecialty === spec.title;

              const rowBg =
                index % 2 === 0
                  ? theme.colors.background.surface
                  : theme.colors.background.tinted;

              return (
                <Pressable
                  key={spec.id}
                  testID={`specialty-box-${spec.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={spec.title}
                  onPress={() =>
                    setDraftSpecialty(spec.id === "all" ? undefined : spec.title)
                  }
                  style={({ pressed }) => [
                    styles.zebraRow,
                    {
                      backgroundColor: isSelected
                        ? theme.colors.action.primarySoft
                        : rowBg,
                      borderBottomColor: theme.colors.border.subtle,
                    },
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <View style={styles.optionIconTitleWrap}>
                    <View
                      style={[
                        styles.specialtyListIconWrap,
                        {
                          backgroundColor: isSelected
                            ? theme.colors.action.primary
                            : theme.colors.background.secondary,
                        },
                      ]}
                    >
                      <SpecialtyIcon
                        specialty={spec.iconKey}
                        size={22}
                        color={
                          isSelected ? "#FFFFFF" : theme.colors.action.primary
                        }
                      />
                    </View>
                    <View style={styles.zebraTextColumn}>
                      <AppText
                        variant="bodySm"
                        weight={isSelected ? "bold" : "normal"}
                        align="right"
                        style={{
                          color: isSelected
                            ? theme.colors.action.primary
                            : theme.colors.text.primary,
                        }}
                      >
                        {spec.title}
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
        </View>
      </Sheet>

      {/* ========================================================================= */}
      {/* B. Dedicated City Sheet (No X, No "شهرهای مهم" Title, Big Font + Confirm) */}
      {/* ========================================================================= */}
      <Sheet
        visible={citySheetOpen}
        onClose={() => setCitySheetOpen(false)}
        showCloseButton={false}
        title="انتخاب شهر فعالیت پزشک"
        titleAlign="center"
        scrollable
        maxHeight="expanded"
        footer={
          <View style={styles.sheetFooterWrap}>
            <Button
              title="تأیید و اعمال شهر"
              variant="primary"
              fullWidth
              onPress={handleApplyCity}
            />
            {draftCity ? (
              <Button
                title="حذف فیلتر شهر"
                variant="ghost"
                fullWidth
                onPress={() => {
                  setDraftCity(undefined);
                  const next = { ...effectiveValue };
                  delete next.city;
                  effectiveOnChange(next);
                  setCitySheetOpen(false);
                }}
              />
            ) : null}
          </View>
        }
      >
        <View style={styles.sheetInnerContainer}>
          {/* Major Cities Horizontal Scroll (No title, Larger Font) */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.popularCitiesScroll}
          >
            <Pressable
              onPress={() => setDraftCity(undefined)}
              style={[
                styles.popularCityChip,
                {
                  backgroundColor: !draftCity
                    ? theme.colors.action.primarySoft
                    : theme.colors.background.surface,
                  borderColor: !draftCity
                    ? theme.colors.action.primary
                    : theme.colors.border.secondary,
                  borderWidth: !draftCity ? 1.5 : 1,
                },
              ]}
            >
              <AppText
                variant="bodySm"
                weight={!draftCity ? "bold" : "medium"}
                style={{
                  color: !draftCity
                    ? theme.colors.action.primary
                    : theme.colors.text.primary,
                  fontSize: 14,
                }}
              >
                همه شهرها
              </AppText>
            </Pressable>

            {POPULAR_CITIES.map((c) => {
              const isSelected = draftCity === c.value;
              return (
                <Pressable
                  key={`pop-${c.key}`}
                  onPress={() => setDraftCity(c.value)}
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
                    variant="bodySm"
                    weight={isSelected ? "bold" : "medium"}
                    style={{
                      color: isSelected
                        ? theme.colors.action.primary
                        : theme.colors.text.primary,
                      fontSize: 14,
                    }}
                  >
                    {c.label}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>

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
              const isSelected = draftCity === item.value;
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
                  onPress={() =>
                    setDraftCity(isSelected ? undefined : item.value)
                  }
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
      {/* C. Dedicated Modality Picker Bottom Sheet + Confirm Button                  */}
      {/* ========================================================================= */}
      <Sheet
        visible={modalitySheetOpen}
        onClose={() => setModalitySheetOpen(false)}
        showCloseButton={false}
        title="انتخاب نوع خدمت و مشاوره"
        titleAlign="center"
        footer={
          <View style={styles.sheetFooterWrap}>
            <Button
              title="تأیید و اعمال نوع مشاوره"
              variant="primary"
              fullWidth
              onPress={handleApplyModality}
            />
          </View>
        }
      >
        <View style={styles.modalitiesStack}>
          {MODALITY_OPTIONS.map((item) => {
            const isSelected = draftModality === item.val;
            return (
              <Pressable
                key={item.label}
                onPress={() => setDraftModality(item.val)}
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
      {/* D. Dedicated Gender Picker Bottom Sheet + Confirm Button                   */}
      {/* ========================================================================= */}
      <Sheet
        visible={genderSheetOpen}
        onClose={() => setGenderSheetOpen(false)}
        showCloseButton={false}
        title="انتخاب جنسیت پزشک"
        titleAlign="center"
        footer={
          <View style={styles.sheetFooterWrap}>
            <Button
              title="تأیید و اعمال جنسیت"
              variant="primary"
              fullWidth
              onPress={handleApplyGender}
            />
          </View>
        }
      >
        <View style={styles.modalitiesStack}>
          {GENDER_OPTIONS.map((item) => {
            const isSelected = draftGender === item.val;
            return (
              <Pressable
                key={item.label}
                onPress={() => setDraftGender(item.val)}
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
      {/* ========================================================================= */}
      {/* Master Filter Sheet (for open/onClose test and comprehensive sheet)        */}
      {/* ========================================================================= */}
      <Sheet
        visible={effectiveOpen}
        onClose={() => {
          setPicker(null);
          onClose?.();
        }}
        showCloseButton={false}
        titleAlign="center"
        onBack={picker ? () => setPicker(null) : undefined}
        title={
          picker
            ? picker === "city"
              ? "انتخاب شهر"
              : picker === "specialty"
                ? "انتخاب تخصص"
                : "انتخاب برند"
            : doctor
              ? "فیلتر پیشرفته پزشکان"
              : "فیلتر محصولات"
        }
        scrollable
        maxHeight="expanded"
        footer={
          picker ? undefined : (
            <View style={styles.sheetFooterWrap}>
              <Button
                testID="apply-hub-filters"
                title={`اعمال فیلترها (${new Intl.NumberFormat("fa-IR").format(filterCount(masterDraft))})`}
                variant="primary"
                fullWidth
                onPress={() => {
                  effectiveOnChange(masterDraft);
                  onClose?.();
                }}
              />
              <Button
                testID="clear-hub-filters"
                title="پاک کردن همه"
                variant="ghost"
                onPress={() => {
                  setMasterDraft({});
                  effectiveOnChange({});
                }}
              />
            </View>
          )
        }
      >
        {picker ? (
          <HubOptionPicker
            kind={picker}
            value={masterDraft[picker]}
            onSelect={(selected) => {
              const updated = { ...masterDraft, [picker]: selected };
              setMasterDraft(updated);
              setPicker(null);
            }}
          />
        ) : (
          <View style={{ gap: 14, paddingBottom: 16 }}>
            {doctor ? (
              <>
                <FilterChoice
                  testID="filter-specialty"
                  title="تخصص پزشک"
                  value={masterDraft.specialty}
                  onPress={() => setPicker("specialty")}
                />

                <FilterChoice
                  testID="filter-city"
                  title="شهر فعالیت"
                  value={masterDraft.city}
                  onPress={() => setPicker("city")}
                />

                <Pressable
                  testID="quick-filter-2"
                  disabled
                  accessibilityRole="button"
                  accessibilityLabel="فیلتر غیرفعال"
                  accessibilityState={{ disabled: true }}
                  style={[
                    styles.filterChipBox,
                    { opacity: 0.5, borderColor: theme.colors.border.secondary, marginTop: 4 },
                  ]}
                >
                  <AppText variant="captionSm" color="secondary">
                    پزشکان با نوبت امروز (به‌زودی)
                  </AppText>
                </Pressable>
              </>
            ) : (
              <FilterChoice
                testID="filter-brand"
                title="برند"
                value={masterDraft.brand}
                onPress={() => setPicker("brand")}
              />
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
        <AppText variant="bodySm" weight={value ? "bold" : "normal"}>
          {value || `همهٔ ${title}`}
        </AppText>
        <AppIcon name="ChevronLeft" size={16} color={theme.colors.text.secondary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  doctorFilterContainer: {
    gap: 10,
    marginVertical: 4,
  },
  chipsRowContainer: {
    width: "100%",
    flexDirection: "row-reverse",
    alignItems: "center",
  },
  chipsScrollContent: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: 8,
    paddingHorizontal: 2,
    minWidth: "100%",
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
    paddingBottom: 16,
  },
  sheetFooterWrap: {
    gap: 8,
    paddingTop: 8,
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
  specialtyListIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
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
  popularCitiesScroll: {
    flexDirection: "row-reverse",
    gap: 8,
    paddingVertical: 4,
  },
  popularCityChip: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 18,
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
    paddingBottom: 16,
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
