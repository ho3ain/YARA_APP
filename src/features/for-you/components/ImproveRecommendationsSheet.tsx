import React, { useState } from "react";
import { StyleSheet, View, Pressable, ScrollView } from "react-native";
import { Sheet } from "@/src/components/ui/Sheet";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { SpecialtyIcon, type SpecialtyIconKey } from "@/src/components/ui/SpecialtyIcon";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useForYouStore } from "../store/forYouStore";
import type {
  HealthGoalKey,
  PreferredModality,
  DoctorGenderPreference,
  PersonalizationLevel,
} from "../types";

export interface ImproveRecommendationsSheetProps {
  visible: boolean;
  onClose: () => void;
}

const AVAILABLE_SPECIALTIES: {
  title: string;
  iconKey: SpecialtyIconKey;
}[] = [
  { title: "قلب و عروق", iconKey: "cardiology" },
  { title: "مغز و اعصاب", iconKey: "neurology" },
  { title: "پوست و مو", iconKey: "dermatology" },
  { title: "کودکان و نوزادان", iconKey: "pediatric" },
  { title: "زنان و زایمان", iconKey: "gynecology" },
  { title: "بیماری‌های داخلی", iconKey: "internal" },
  { title: "چشم‌پزشکی", iconKey: "ophthalmology" },
  { title: "ارتوپدی", iconKey: "orthopedics" },
  { title: "گوش، حلق و بینی", iconKey: "ent" },
  { title: "تغذیه و رژیم‌درمانی", iconKey: "nutrition" },
  { title: "غدد و متابولیسم", iconKey: "endocrinology" },
  { title: "دندان‌پزشکی", iconKey: "dentistry" },
];

const HEALTH_GOALS_LIST: {
  key: HealthGoalKey;
  title: string;
  desc: string;
  icon: IconName;
}[] = [
  {
    key: "cardiovascular_health",
    title: "پایش سلامت قلب و فشار خون",
    desc: "برنامه‌های پایش منظم شاخص‌های قلبی عروقی",
    icon: "HeartPulse",
  },
  {
    key: "sleep_quality",
    title: "بهبود بهداشت خواب",
    desc: "تنظیم چرخه خواب و آرامش شبانه",
    icon: "Moon",
  },
  {
    key: "healthy_nutrition",
    title: "اصلاح عادات غذایی و تغذیه سالم",
    desc: "برنامه‌های تغذیه متعادل و هیدراتاسیون",
    icon: "Salad",
  },
  {
    key: "physical_activity",
    title: "افزایش تحرک بدنی و سلامت مفاصل",
    desc: "تمرینات مناسب سلامت اسکلتی و ارتوپدی",
    icon: "Activity",
  },
  {
    key: "stress_mental_wellness",
    title: "مدیریت استرس و آرامش ذهن",
    desc: "تکنیک‌های علمی کاهش اضطراب و آرامش روان",
    icon: "Smile",
  },
  {
    key: "blood_sugar_control",
    title: "پایش قند خون و متابولیسم",
    desc: "راهنماهای خودمراقبتی و پیشگیری از دیابت",
    icon: "Droplets",
  },
];

const MODALITY_OPTIONS: { val: PreferredModality; label: string; icon: IconName }[] = [
  { val: "all", label: "همه روش‌ها", icon: "Stethoscope" },
  { val: "text", label: "آنلاین متنی", icon: "MessagesSquare" },
  { val: "phone", label: "تلفنی", icon: "Phone" },
  { val: "video", label: "تصویری", icon: "Video" },
  { val: "in_person", label: "حضوری", icon: "MapPin" },
];

const GENDER_OPTIONS: { val: DoctorGenderPreference; label: string }[] = [
  { val: "any", label: "بدون ترجیح" },
  { val: "female", label: "پزشک خانم" },
  { val: "male", label: "پزشک آقا" },
];

const LEVEL_OPTIONS: { val: PersonalizationLevel; label: string; desc: string }[] = [
  { val: "limited", label: "محدود", desc: "فقط خدمات عمومی و پیشنهادهای حداقلی" },
  { val: "balanced", label: "متعادل", desc: "ترکیب بهینه ترجیحات با پیشنهادهای کشف" },
  { val: "extensive", label: "گسترده", desc: "بیشترین تطابق با اهداف سلامت و تخصص‌ها" },
];

export function ImproveRecommendationsSheet({
  visible,
  onClose,
}: ImproveRecommendationsSheetProps) {
  const theme = useAppTheme();

  const preferences = useForYouStore((state) => state.preferences);
  const updatePreferences = useForYouStore((state) => state.updatePreferences);

  const [selectedSpecialties, setSelectedSpecialties] = useState<string[]>(
    preferences.favoriteSpecialties || [],
  );
  const [selectedModality, setSelectedModality] = useState<PreferredModality>(
    preferences.preferredModality || "all",
  );
  const [selectedGender, setSelectedGender] = useState<DoctorGenderPreference>(
    preferences.doctorGenderPreference || "any",
  );
  const [selectedGoals, setSelectedGoals] = useState<HealthGoalKey[]>(
    preferences.healthGoals || [],
  );
  const [selectedLevel, setSelectedLevel] = useState<PersonalizationLevel>(
    preferences.personalizationLevel || "balanced",
  );

  const handleToggleSpecialty = (title: string) => {
    setSelectedSpecialties((prev) =>
      prev.includes(title) ? prev.filter((s) => s !== title) : [...prev, title],
    );
  };

  const handleToggleGoal = (key: HealthGoalKey) => {
    setSelectedGoals((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handleSave = () => {
    updatePreferences({
      favoriteSpecialties: selectedSpecialties,
      preferredModality: selectedModality,
      doctorGenderPreference: selectedGender,
      healthGoals: selectedGoals,
      personalizationLevel: selectedLevel,
    });
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="دریافت پیشنهادهای دقیق‌تر"
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <AppText
          variant="captionMd"
          style={{ color: theme.colors.text.secondary, lineHeight: 20 }}
          align="right"
        >
          با انتخاب علاقه‌مندی‌ها و اهداف سلامتی، بخش «برای شما» بدون نیاز به پرسش‌های پزشکی حساس، متناسب‌ترین پزشکان و برنامه‌ها را به شما پیشنهاد می‌دهد.
        </AppText>

        {/* Section 1: Favorite Specialties */}
        <View style={styles.section}>
          <AppText variant="bodySm" weight="bold" color="primary" align="right">
            ۱. تخصص‌های پزشکی مورد علاقه شما
          </AppText>
          <AppText variant="captionSm" style={{ color: theme.colors.text.tertiary }} align="right">
            پزشکان و خدمات این تخصص‌ها در اولویت نمایش قرار می‌گیرند.
          </AppText>

          <View style={styles.specialtiesGrid}>
            {AVAILABLE_SPECIALTIES.map((spec) => {
              const isSelected = selectedSpecialties.includes(spec.title);
              return (
                <Pressable
                  key={spec.title}
                  onPress={() => handleToggleSpecialty(spec.title)}
                  style={({ pressed }) => [
                    styles.specialtyChip,
                    {
                      backgroundColor: isSelected
                        ? theme.colors.action.primary
                        : theme.colors.background.surface,
                      borderColor: isSelected
                        ? theme.colors.action.primary
                        : theme.colors.border.secondary,
                    },
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <SpecialtyIcon
                    name={spec.iconKey}
                    size={20}
                    color={
                      isSelected
                        ? theme.colors.text.inverse
                        : theme.colors.action.primary
                    }
                  />
                  <AppText
                    variant="captionMd"
                    weight={isSelected ? "bold" : "regular"}
                    style={{
                      color: isSelected
                        ? theme.colors.text.inverse
                        : theme.colors.text.primary,
                    }}
                  >
                    {spec.title}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Section 2: Preferred Modality */}
        <View style={styles.section}>
          <AppText variant="bodySm" weight="bold" color="primary" align="right">
            ۲. روش مشاوره ترجیحی
          </AppText>
          <View style={styles.rowWrap}>
            {MODALITY_OPTIONS.map((opt) => {
              const isSelected = selectedModality === opt.val;
              return (
                <Pressable
                  key={opt.val}
                  onPress={() => setSelectedModality(opt.val)}
                  style={({ pressed }) => [
                    styles.pillButton,
                    {
                      backgroundColor: isSelected
                        ? theme.colors.action.primary
                        : theme.colors.background.surface,
                      borderColor: isSelected
                        ? theme.colors.action.primary
                        : theme.colors.border.secondary,
                    },
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <AppIcon
                    name={opt.icon}
                    size={16}
                    color={
                      isSelected
                        ? theme.colors.text.inverse
                        : theme.colors.text.secondary
                    }
                  />
                  <AppText
                    variant="captionMd"
                    weight={isSelected ? "bold" : "regular"}
                    style={{
                      color: isSelected
                        ? theme.colors.text.inverse
                        : theme.colors.text.primary,
                    }}
                  >
                    {opt.label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Section 3: Doctor Gender Preference */}
        <View style={styles.section}>
          <AppText variant="bodySm" weight="bold" color="primary" align="right">
            ۳. ترجیح جنسیت پزشک
          </AppText>
          <View style={styles.rowWrap}>
            {GENDER_OPTIONS.map((opt) => {
              const isSelected = selectedGender === opt.val;
              return (
                <Pressable
                  key={opt.val}
                  onPress={() => setSelectedGender(opt.val)}
                  style={({ pressed }) => [
                    styles.pillButton,
                    {
                      backgroundColor: isSelected
                        ? theme.colors.action.primary
                        : theme.colors.background.surface,
                      borderColor: isSelected
                        ? theme.colors.action.primary
                        : theme.colors.border.secondary,
                    },
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <AppText
                    variant="captionMd"
                    weight={isSelected ? "bold" : "regular"}
                    style={{
                      color: isSelected
                        ? theme.colors.text.inverse
                        : theme.colors.text.primary,
                    }}
                  >
                    {opt.label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Section 4: Health Goals */}
        <View style={styles.section}>
          <AppText variant="bodySm" weight="bold" color="primary" align="right">
            ۴. اهداف سلامتی شما
          </AppText>
          <AppText variant="captionSm" style={{ color: theme.colors.text.tertiary }} align="right">
            برنامه‌ها و مقالات مرتبط با این اهداف در اولویت قرار می‌گیرند.
          </AppText>

          <View style={styles.goalsList}>
            {HEALTH_GOALS_LIST.map((goal) => {
              const isSelected = selectedGoals.includes(goal.key);
              return (
                <Pressable
                  key={goal.key}
                  onPress={() => handleToggleGoal(goal.key)}
                  style={({ pressed }) => [
                    styles.goalCard,
                    {
                      backgroundColor: isSelected
                        ? theme.colors.action.primarySoft
                        : theme.colors.background.surface,
                      borderColor: isSelected
                        ? theme.colors.action.primary
                        : theme.colors.border.secondary,
                    },
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <View
                    style={[
                      styles.goalIconWrap,
                      {
                        backgroundColor: isSelected
                          ? theme.colors.action.primary
                          : theme.colors.background.subtle,
                      },
                    ]}
                  >
                    <AppIcon
                      name={goal.icon}
                      size={20}
                      color={
                        isSelected
                          ? theme.colors.text.inverse
                          : theme.colors.text.secondary
                      }
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <AppText
                      variant="bodySm"
                      weight="bold"
                      style={{
                        color: isSelected
                          ? theme.colors.action.primary
                          : theme.colors.text.primary,
                      }}
                      align="right"
                    >
                      {goal.title}
                    </AppText>
                    <AppText
                      variant="captionSm"
                      style={{ color: theme.colors.text.secondary, marginTop: 2 }}
                      align="right"
                    >
                      {goal.desc}
                    </AppText>
                  </View>
                  <View
                    style={[
                      styles.checkCircle,
                      {
                        borderColor: isSelected
                          ? theme.colors.action.primary
                          : theme.colors.border.neutral,
                        backgroundColor: isSelected
                          ? theme.colors.action.primary
                          : "transparent",
                      },
                    ]}
                  >
                    {isSelected && (
                      <AppIcon
                        name="Check"
                        size={12}
                        color={theme.colors.text.inverse}
                      />
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Section 5: Personalization Depth */}
        <View style={styles.section}>
          <AppText variant="bodySm" weight="bold" color="primary" align="right">
            ۵. سطح شخصی‌سازی پیشنهادها
          </AppText>
          <View style={styles.levelsColumn}>
            {LEVEL_OPTIONS.map((opt) => {
              const isSelected = selectedLevel === opt.val;
              return (
                <Pressable
                  key={opt.val}
                  onPress={() => setSelectedLevel(opt.val)}
                  style={({ pressed }) => [
                    styles.levelCard,
                    {
                      backgroundColor: isSelected
                        ? theme.colors.action.primarySoft
                        : theme.colors.background.surface,
                      borderColor: isSelected
                        ? theme.colors.action.primary
                        : theme.colors.border.secondary,
                    },
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <AppText
                      variant="bodySm"
                      weight="bold"
                      style={{
                        color: isSelected
                          ? theme.colors.action.primary
                          : theme.colors.text.primary,
                      }}
                      align="right"
                    >
                      {opt.label}
                    </AppText>
                    <AppText
                      variant="captionSm"
                      style={{ color: theme.colors.text.secondary, marginTop: 2 }}
                      align="right"
                    >
                      {opt.desc}
                    </AppText>
                  </View>
                  <View
                    style={[
                      styles.radioCircle,
                      {
                        borderColor: isSelected
                          ? theme.colors.action.primary
                          : theme.colors.border.neutral,
                      },
                    ]}
                  >
                    {isSelected && (
                      <View
                        style={[
                          styles.radioDot,
                          { backgroundColor: theme.colors.action.primary },
                        ]}
                      />
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Save CTA */}
        <Button
          title="ذخیره و به‌روزرسانی پیشنهادها"
          variant="primary"
          size="lg"
          fullWidth
          onPress={handleSave}
          style={{ marginTop: 12 }}
        />
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 28,
    gap: 20,
  },
  section: {
    gap: 8,
  },
  specialtiesGrid: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
  },
  specialtyChip: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  rowWrap: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
  },
  pillButton: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  goalsList: {
    gap: 8,
    marginTop: 4,
  },
  goalCard: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  goalIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  checkCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  levelsColumn: {
    gap: 8,
    marginTop: 4,
  },
  levelCard: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});
