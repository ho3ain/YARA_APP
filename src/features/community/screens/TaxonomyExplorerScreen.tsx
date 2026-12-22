import React, { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";

import { AppText } from "@/src/components/ui/AppText";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { Screen } from "@/src/components/layout/Screen";
import { SettingsHeader } from "@/src/features/settings/components/SettingsHeader";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { Routes } from "@/src/navigation/routes";
import { haptics } from "@/src/lib/haptics";
import { toPersianDigits } from "@/src/utils/digits";

export interface MasterDomain {
  code: string;
  name: string;
  englishName: string;
  icon: IconName;
  color: string;
  bgLight: string;
  bgDark: string;
  subtopics: Array<{ slug: string; name: string }>;
}

export const MASTER_HEALTH_DOMAINS: MasterDomain[] = [
  {
    code: "H01",
    name: "قلب، عروق و فشار خون",
    englishName: "Cardiovascular & Hypertension",
    icon: "HeartPulse",
    color: "#E11D48",
    bgLight: "#FFE4E6",
    bgDark: "#4C0519",
    subtopics: [
      { slug: "hypertension", name: "فشار خون بالا و نوسانات" },
      { slug: "coronary-artery", name: "بیماری‌های عروق کرونر" },
      { slug: "arrhythmia", name: "آریتمی و تپش قلب" },
      { slug: "heart-failure", name: "نارسایی قلبی و مراقبت‌ها" },
      { slug: "cardiac-rehab", name: "توانبخشی و تغذیه قلب" },
    ],
  },
  {
    code: "H02",
    name: "غدد، دیابت و متابولیسم",
    englishName: "Endocrinology & Diabetes",
    icon: "Activity",
    color: "#0D9488",
    bgLight: "#CCFBF1",
    bgDark: "#134E4A",
    subtopics: [
      { slug: "diabetes-type1", name: "دیابت نوع ۱ و پایش قند" },
      { slug: "diabetes-type2", name: "دیابت نوع ۲ و انسولین‌تراپی" },
      { slug: "hypothyroidism", name: "کم‌کاری و پرکاری تیروئید" },
      { slug: "obesity-metabolic", name: "سندرم متابولیک و کنترل وزن" },
      { slug: "osteoporosis", name: "پوکی استخوان و کلسیم" },
    ],
  },
  {
    code: "H03",
    name: "گوارش، کبد و میکروبیوم",
    englishName: "Gastroenterology & Hepatology",
    icon: "Stethoscope",
    color: "#D97706",
    bgLight: "#FEF3C7",
    bgDark: "#78350F",
    subtopics: [
      { slug: "fatty-liver", name: "کبد چرب گرید ۱ تا ۳" },
      { slug: "gerd-reflux", name: "رفلاکس اسید و ورم معده" },
      { slug: "ibs", name: "سندرم روده تحریک‌پذیر (IBS)" },
      { slug: "ibd-crohn", name: "بیماری‌های التهابی روده و کرون" },
      { slug: "gut-microbiome", name: "میکروبیوم و پروبیوتیک‌ها" },
    ],
  },
  {
    code: "H04",
    name: "مغز، اعصاب و سلامت روان",
    englishName: "Neurology & Mental Health",
    icon: "Brain",
    color: "#7C3AED",
    bgLight: "#EDE9FE",
    bgDark: "#4C1D95",
    subtopics: [
      { slug: "migraine-headache", name: "میگرن و انواع سردرد" },
      { slug: "anxiety-stress", name: "مدیریت اضطراب و پانیک" },
      { slug: "depression", name: "افسردگی و انگیزه روزانه" },
      { slug: "sleep-hygiene", name: "بهداشت خواب و بی‌خوابی" },
      { slug: "adhd-focus", name: "تمرکز و بیش‌فعالی بزرگسالان" },
    ],
  },
  {
    code: "H05",
    name: "تغذیه بالینی، رژیم و ویتامین‌ها",
    englishName: "Clinical Nutrition & Dietetics",
    icon: "Apple",
    color: "#16A34A",
    bgLight: "#DCFCE7",
    bgDark: "#14532D",
    subtopics: [
      { slug: "medical-nutrition", name: "رژیم‌درمانی بیماری‌های مزمن" },
      { slug: "vitamins-supplements", name: "مکمل‌های دارویی و ویتامین D" },
      { slug: "weight-management", name: "کاهش وزن علمی و پایدار" },
      { slug: "anti-inflammatory-diet", name: "رژیم ضدالتهاب و آنتی‌اکسیدان" },
      { slug: "sports-nutrition", name: "تغذیه ورزشی و هیدراتاسیون" },
    ],
  },
  {
    code: "H06",
    name: "ریه، تنفس و آلرژی بالینی",
    englishName: "Pulmonology & Respiratory",
    icon: "Wind",
    color: "#0284C7",
    bgLight: "#E0F2FE",
    bgDark: "#0C4A6E",
    subtopics: [
      { slug: "asthma", name: "آسم و اسپری‌های تنفسی" },
      { slug: "seasonal-allergies", name: "آلرژی فصلی و سینوزیت" },
      { slug: "copd", name: "بیماری انسدادی مزمن ریه" },
      { slug: "air-pollution", name: "مراقبت در آلودگی هوا" },
    ],
  },
  {
    code: "H07",
    name: "کلیه، مجاری ادراری و الکترولیت",
    englishName: "Nephrology & Urology",
    icon: "Droplet",
    color: "#2563EB",
    bgLight: "#DBEAFE",
    bgDark: "#1E3A8A",
    subtopics: [
      { slug: "kidney-stones", name: "سنگ کلیه و پیشگیری" },
      { slug: "chronic-kidney", name: "سلامت کلیه و فیلتراسیون GFR" },
      { slug: "uti-infection", name: "عفونت‌های مجاری ادراری" },
    ],
  },
  {
    code: "H08",
    name: "روماتولوژی، مفاصل و عضلات",
    englishName: "Rheumatology & Musculoskeletal",
    icon: "Bone",
    color: "#EA580C",
    bgLight: "#FFEDD5",
    bgDark: "#7C2D12",
    subtopics: [
      { slug: "arthritis", name: "آرتروز زانو و ساییدگی مفصل" },
      { slug: "rheumatoid", name: "روماتیسم مفصلی و خودایمنی" },
      { slug: "back-pain-spine", name: "دیسک کمر و ارگونومی ستون فقرات" },
    ],
  },
  {
    code: "H09",
    name: "پوست، مو و مراقبت‌های بالینی",
    englishName: "Dermatology & Skin Care",
    icon: "Sparkles",
    color: "#DB2777",
    bgLight: "#FCE7F3",
    bgDark: "#831843",
    subtopics: [
      { slug: "acne-rosacea", name: "آکنه، روزاسه و مراقبت بالینی" },
      { slug: "eczema-psoriasis", name: "اگزما و پسوریازیس" },
      { slug: "hair-loss-scalp", name: "ریزش مو و سلامت اسکالپ" },
      { slug: "sun-protection", name: "محافظت در برابر UV و ضدآفتاب" },
    ],
  },
  {
    code: "H10",
    name: "سلامت زنان، بارداری و هورمون",
    englishName: "Women's Health & Obstetrics",
    icon: "Baby",
    color: "#EC4899",
    bgLight: "#FDF2F8",
    bgDark: "#701A75",
    subtopics: [
      { slug: "pcos-hormones", name: "تنبلی تخمدان (PCOS) و هورمون‌ها" },
      { slug: "pregnancy-care", name: "مراقبت‌های پیش و حین بارداری" },
      { slug: "menopause", name: "یائسگی و سلامت استخوان" },
    ],
  },
  {
    code: "H11",
    name: "سلامت کودکان، رشد و واکسیناسیون",
    englishName: "Pediatrics & Child Health",
    icon: "Smile",
    color: "#059669",
    bgLight: "#D1FAE5",
    bgDark: "#064E3B",
    subtopics: [
      { slug: "child-nutrition", name: "تغذیه و رشد قد کودکان" },
      { slug: "vaccines-schedule", name: "برنامه واکسیناسیون و ایمنی" },
      { slug: "child-psychology", name: "روانشناسی رشد و خواب کودک" },
    ],
  },
  {
    code: "H12",
    name: "سالمندی، طب تسکینی و مراقبت",
    englishName: "Geriatrics & Palliative Care",
    icon: "HeartHandshake",
    color: "#475569",
    bgLight: "#F1F5F9",
    bgDark: "#0F172A",
    subtopics: [
      { slug: "elderly-mobility", name: "پیشگیری از سقوط و تعادل سالمندان" },
      { slug: "memory-alzheimer", name: "تقویت حافظه و پیشگیری از آلزایمر" },
      { slug: "polypharmacy", name: "مدیریت تداخل چنددارویی سالمندی" },
    ],
  },
];

export function TaxonomyExplorerScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const styles = makeStyles(theme);

  const [searchQuery, setSearchQuery] = useState("");
  const [expandedDomain, setExpandedDomain] = useState<string | null>(null);

  const handleSelectTopic = (slug: string, name: string) => {
    haptics.selection();
    navigation.navigate(Routes.Community.Feed, {
      selectedTag: slug,
      selectedTagName: name,
    });
  };

  const filteredDomains = useMemo(() => {
    if (!searchQuery.trim()) return MASTER_HEALTH_DOMAINS;
    const q = searchQuery.trim().toLowerCase();
    return MASTER_HEALTH_DOMAINS.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.englishName.toLowerCase().includes(q) ||
        d.code.toLowerCase().includes(q) ||
        d.subtopics.some((s) => s.name.toLowerCase().includes(q))
    );
  }, [searchQuery]);

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]} scrollable={false}>
      {/* ── Standard Header ── */}
      <SettingsHeader
        title="موضوعات و دسته‌بندی‌های سلامت"
        onBack={() => navigation.goBack()}
      />

      {/* ── Search Input Filter ── */}
      <View style={styles.searchBoxContainer}>
        <View style={styles.searchInputRow}>
          <AppIcon name="Search" size={19} color={theme.colors.action.primary} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="جستجوی حوزه بیماری، اندام، تخصص یا علامت..."
            placeholderTextColor={theme.colors.text.tertiary}
            style={styles.searchInput}
            textAlign="right"
          />
          {searchQuery ? (
            <Pressable onPress={() => setSearchQuery("")} hitSlop={8}>
              <AppIcon name="X" size={16} color={theme.colors.text.tertiary} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* ── Spotify 2-Column Grid of Health Domains ── */}
      <ScrollView
        contentContainerStyle={styles.scrollGridContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.gridContainer}>
          {filteredDomains.map((domain) => {
            const isExpanded = expandedDomain === domain.code;
            const bg = theme.isDark ? domain.bgDark : domain.bgLight;

            return (
              <View key={domain.code} style={styles.cardWrapper}>
                <Pressable
                  onPress={() => {
                    haptics.selection();
                    setExpandedDomain(isExpanded ? null : domain.code);
                  }}
                  style={({ pressed }) => [
                    styles.spotifyCard,
                    { backgroundColor: bg, borderColor: domain.color + "40" },
                    { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                  ]}
                >
                  {/* Top Row: Code Badge & Subtopic Count */}
                  <View style={styles.cardTopRow}>
                    <View
                      style={[styles.codeBadge, { backgroundColor: domain.color }]}
                    >
                      <AppText variant="captionSm" weight="bold" style={styles.codeText}>
                        {domain.code}
                      </AppText>
                    </View>
                    <View style={styles.subCountBadge}>
                      <AppText variant="captionSm" color="secondary" weight="bold">
                        {toPersianDigits(domain.subtopics.length)} زیرمجموعه
                      </AppText>
                    </View>
                  </View>

                  {/* Icon & Title */}
                  <View style={styles.cardCenter}>
                    <View
                      style={[
                        styles.iconCircle,
                        { backgroundColor: domain.color + "20" },
                      ]}
                    >
                      <AppIcon name={domain.icon} size={24} color={domain.color} />
                    </View>
                    <AppText
                      variant="bodyMd"
                      weight="bold"
                      color="primary"
                      style={styles.domainName}
                    >
                      {domain.name}
                    </AppText>
                  </View>

                  {/* Expansion indicator */}
                  <View style={styles.expandRow}>
                    <AppText variant="captionSm" style={{ color: domain.color }} weight="bold">
                      {isExpanded ? "بستن زیرمجموعه‌ها" : "مشاهده موضوعات"}
                    </AppText>
                    <AppIcon
                      name={isExpanded ? "ChevronUp" : "ChevronDown"}
                      size={15}
                      color={domain.color}
                    />
                  </View>
                </Pressable>

                {/* Subtopics Accordion */}
                {isExpanded ? (
                  <View style={styles.subtopicsDrawer}>
                    {domain.subtopics.map((sub) => (
                      <Pressable
                        key={sub.slug}
                        onPress={() => handleSelectTopic(sub.slug, sub.name)}
                        style={styles.subtopicItem}
                      >
                        <AppText variant="bodySm" color="primary">
                          • {sub.name}
                        </AppText>
                        <AppIcon
                          name="ArrowLeft"
                          size={13}
                          color={theme.colors.action.primary}
                        />
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    searchBoxContainer: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      backgroundColor: theme.colors.background.surface,
      borderBottomWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    searchInputRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
      backgroundColor: theme.colors.background.secondary,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      paddingHorizontal: 12,
      height: 42,
    },
    searchInput: {
      flex: 1,
      fontSize: 14,
      color: theme.colors.text.primary,
      fontFamily: "Vazirmatn",
    },
    scrollGridContent: {
      paddingHorizontal: theme.spacing.md,
      paddingTop: theme.spacing.md,
      paddingBottom: 40,
    },
    gridContainer: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      justifyContent: "space-between",
      gap: 12,
    },
    cardWrapper: {
      width: "48%",
    },
    spotifyCard: {
      borderRadius: theme.radius.lg,
      borderWidth: 1.2,
      padding: 12,
      minHeight: 140,
      justifyContent: "space-between",
      ...theme.shadows.xs,
    },
    cardTopRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    codeBadge: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: theme.radius.sm,
    },
    codeText: {
      color: "#FFFFFF",
      fontSize: 10.5,
    },
    subCountBadge: {
      backgroundColor: theme.isDark ? "rgba(0,0,0,0.3)" : "rgba(255,255,255,0.6)",
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: theme.radius.sm,
    },
    cardCenter: {
      alignItems: "center",
      gap: 8,
      marginVertical: 6,
    },
    iconCircle: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
    },
    domainName: {
      textAlign: "center",
      fontSize: 13,
      lineHeight: 20,
    },
    expandRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
      paddingTop: 4,
      borderTopWidth: 1,
      borderColor: "rgba(0,0,0,0.06)",
    },
    subtopicsDrawer: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: 8,
      marginTop: 6,
      gap: 4,
      ...theme.shadows.xs,
    },
    subtopicItem: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: 6,
      paddingHorizontal: 8,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.border.secondary,
    },
  });
}
