import React, { useEffect, useMemo, useState } from "react";
import {
  Dimensions,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { SearchField } from "@/src/components/ui/SearchField";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { haptics } from "@/src/lib/haptics";
import { toPersianDigits } from "@/src/utils/digits";
import {
  communityApi,
  type TopicItem,
} from "@/src/lib/api/endpoints/community";

export interface TaxonomyDomain {
  code: string;
  name: string;
  slug: string;
  icon: IconName;
  bgLight: string;
  bgDark: string;
  textLight: string;
  textDark: string;
  accent: string;
  subtopics: string[];
}

export const MASTER_HEALTH_TAXONOMY_30: TaxonomyDomain[] = [
  {
    code: "H01",
    name: "سلامت عمومی و پزشکی خانواده",
    slug: "general-health-family-medicine",
    icon: "Stethoscope",
    bgLight: "#E6F4F1",
    bgDark: "rgba(23, 74, 70, 0.4)",
    textLight: "#0D4A43",
    textDark: "#DCEFE6",
    accent: "#174A46",
    subtopics: ["مراقبت‌های عمومی سلامت", "بیماری‌های شایع", "چکاپ و پیشگیری"],
  },
  {
    code: "H02",
    name: "نوزادان، کودکان و نوجوانان",
    slug: "pediatrics-adolescent-health",
    icon: "Baby",
    bgLight: "#FEF3C7",
    bgDark: "rgba(180, 83, 9, 0.3)",
    textLight: "#92400E",
    textDark: "#FDE68A",
    accent: "#D97706",
    subtopics: ["رشد و تکامل کودک", "تغذیه نوزاد", "واکسیناسیون اطفال", "بیماری‌های کودکان"],
  },
  {
    code: "H03",
    name: "سلامت زنان، بارداری و زایمان",
    slug: "womens-health-obstetrics-gynecology",
    icon: "HeartHandshake",
    bgLight: "#FCE7F3",
    bgDark: "rgba(157, 23, 77, 0.3)",
    textLight: "#831843",
    textDark: "#FBCFE8",
    accent: "#BE185D",
    subtopics: ["مراقبت‌های بارداری", "زایمان و پس از زایمان", "بیماری‌های زنان", "سندرم تخمدان پلی‌کیستیک"],
  },
  {
    code: "H04",
    name: "سلامت مردان",
    slug: "mens-health-urology",
    icon: "User",
    bgLight: "#DBEAFE",
    bgDark: "rgba(30, 58, 138, 0.3)",
    textLight: "#1E40AF",
    textDark: "#BFDBFE",
    accent: "#2563EB",
    subtopics: ["سلامت پروستات", "باروری و سلامت جنسی مردان", "چکاپ‌های دوره‌ای آقایان"],
  },
  {
    code: "H05",
    name: "قلب و عروق",
    slug: "cardiology-cardiovascular-health",
    icon: "HeartPulse",
    bgLight: "#FEE2E2",
    bgDark: "rgba(153, 27, 27, 0.3)",
    textLight: "#991B1B",
    textDark: "#FECACA",
    accent: "#DC2626",
    subtopics: ["فشار خون بالا", "بیماری‌های عروق کرونر", "آریتمی و تپش قلب", "نارسایی قلبی"],
  },
  {
    code: "H06",
    name: "مغز، اعصاب و شناخت",
    slug: "neurology-neuroscience-cognition",
    icon: "Brain",
    bgLight: "#EDE9FE",
    bgDark: "rgba(91, 33, 182, 0.3)",
    textLight: "#5B21B6",
    textDark: "#DDD6FE",
    accent: "#7C3AED",
    subtopics: ["سردرد و میگرن", "سکته مغزی", "صرع و تشنج", "ام‌اس و بیماری‌های خودایمنی اعصاب"],
  },
  {
    code: "H07",
    name: "سلامت روان و رفتار",
    slug: "mental-behavioral-health",
    icon: "Smile",
    bgLight: "#F3E8FF",
    bgDark: "rgba(107, 33, 168, 0.3)",
    textLight: "#581C87",
    textDark: "#E9D5FF",
    accent: "#9333EA",
    subtopics: ["اضطراب و استرس", "افسردگی و اختلالات خلقی", "روان‌درمانی و مشاوره", "وسواس و فوبیا"],
  },
  {
    code: "H08",
    name: "پوست، مو و ناخن",
    slug: "dermatology-hair-nails",
    icon: "Sparkles",
    bgLight: "#FCE7F3",
    bgDark: "rgba(157, 23, 77, 0.3)",
    textLight: "#831843",
    textDark: "#FBCFE8",
    accent: "#DB2777",
    subtopics: ["آکنه و جوش", "ریزش مو و مراقبت مو", "اگزما و پسوریازیس", "عفونت‌های پوستی"],
  },
  {
    code: "H09",
    name: "استخوان، مفاصل و عضلات",
    slug: "orthopedics-musculoskeletal-joints",
    icon: "Activity",
    bgLight: "#FFEDD5",
    bgDark: "rgba(154, 52, 18, 0.3)",
    textLight: "#9A3412",
    textDark: "#FED7AA",
    accent: "#EA580C",
    subtopics: ["کمردرد و دیسک کمر", "آرتروز و درد مفاصل", "آسیب‌های ورزشی و تاندون", "پوکی استخوان"],
  },
  {
    code: "H10",
    name: "گوارش، کبد و تغذیه گوارشی",
    slug: "gastroenterology-hepatology-digestive-health",
    icon: "Utensils",
    bgLight: "#FEF08A",
    bgDark: "rgba(133, 77, 14, 0.3)",
    textLight: "#854D0E",
    textDark: "#FEF08A",
    accent: "#CA8A04",
    subtopics: ["کبد چرب", "ریفلاکس و معده‌درد", "سندرم روده تحریک‌پذیر", "بیماری‌های التهابی روده"],
  },
  {
    code: "H11",
    name: "غدد، دیابت و متابولیسم",
    slug: "endocrinology-diabetes-metabolism",
    icon: "Gauge",
    bgLight: "#D1FAE5",
    bgDark: "rgba(6, 78, 59, 0.3)",
    textLight: "#065F46",
    textDark: "#A7F3D0",
    accent: "#059669",
    subtopics: ["دیابت نوع ۱ و ۲", "کم‌کاری و پرکاری تیروئید", "سندرم متابولیک", "اختلالات هورمونی"],
  },
  {
    code: "H12",
    name: "ریه، تنفس و خواب",
    slug: "pulmonology-respiratory-sleep-health",
    icon: "Wind",
    bgLight: "#E0F2FE",
    bgDark: "rgba(3, 105, 161, 0.3)",
    textLight: "#075985",
    textDark: "#BAE6FD",
    accent: "#0284C7",
    subtopics: ["آسم و آلرژی تنفسی", "اختلالات خواب و آپنه", "عفونت‌های ریوی و برونشیت", "کووید و بیماری‌های تنفسی"],
  },
  {
    code: "H13",
    name: "کلیه و مجاری ادراری",
    slug: "nephrology-urinary-health",
    icon: "Droplet",
    bgLight: "#CFFAFE",
    bgDark: "rgba(21, 94, 117, 0.3)",
    textLight: "#155E75",
    textDark: "#A5F3FC",
    accent: "#0891B2",
    subtopics: ["سنگ کلیه", "عفونت‌های ادراری", "نارسایی مزمن کلیه", "دیالیز و پیوند کلیه"],
  },
  {
    code: "H14",
    name: "خون، سرطان و انکولوژی",
    slug: "hematology-oncology-immunology",
    icon: "ShieldAlert",
    bgLight: "#FFE4E6",
    bgDark: "rgba(159, 18, 57, 0.3)",
    textLight: "#9F1239",
    textDark: "#FECDD3",
    accent: "#BE123C",
    subtopics: ["کم‌خونی و فقر آهن", "غربالگری و تشخیص سرطان", "شیمی‌درمانی و پرتودرمانی", "اختلالات انعقادی"],
  },
  {
    code: "H15",
    name: "بیماری‌های عفونی و واکسیناسیون",
    slug: "infectious-diseases-vaccinology",
    icon: "Shield",
    bgLight: "#EEF2FF",
    bgDark: "rgba(49, 46, 129, 0.3)",
    textLight: "#3730A3",
    textDark: "#C7D2FE",
    accent: "#4F46E5",
    subtopics: ["آنفولانزا و سرماخوردگی", "عفونت‌های ویروسی و باکتریایی", "برنامه واکسیناسیون", "هپاتیت و ایدز"],
  },
  {
    code: "H16",
    name: "چشم، گوش، حلق و بینی",
    slug: "ophthalmology-otorhinolaryngology-ent",
    icon: "Eye",
    bgLight: "#E0E7FF",
    bgDark: "rgba(49, 46, 129, 0.3)",
    textLight: "#3730A3",
    textDark: "#C7D2FE",
    accent: "#4338CA",
    subtopics: ["عیوب انکساری و جراحی چشم", "سینوزیت و آلرژی", "کاهش شنوایی و وزوز گوش", "گلو درد و لوزه‌ها"],
  },
  {
    code: "H17",
    name: "دهان، دندان و فک",
    slug: "dentistry-oral-maxillofacial-health",
    icon: "Smile",
    bgLight: "#CCFBF1",
    bgDark: "rgba(17, 94, 89, 0.3)",
    textLight: "#115E59",
    textDark: "#99F6E4",
    accent: "#0D9488",
    subtopics: ["پوسیدگی دندان و عصب‌کشی", "ایمپلنت و جراحی فک", "ارتودنسی", "بیماری‌های لثه"],
  },
  {
    code: "H18",
    name: "تغذیه، رژیم و مدیریت وزن",
    slug: "nutrition-dietetics-weight-management",
    icon: "Apple",
    bgLight: "#DCFCE7",
    bgDark: "rgba(20, 83, 45, 0.3)",
    textLight: "#166534",
    textDark: "#BBF7D0",
    accent: "#16A34A",
    subtopics: ["رژیم‌های کاهش و افزایش وزن", "تغذیه در بیماری‌های مزمن", "مکمل‌ها و ویتامین‌ها", "تغذیه ورزشکاران"],
  },
  {
    code: "H19",
    name: "توان‌بخشی و فیزیوتراپی",
    slug: "physical-rehabilitation-functional-restoration",
    icon: "Flame",
    bgLight: "#FEF3C7",
    bgDark: "rgba(120, 53, 15, 0.3)",
    textLight: "#92400E",
    textDark: "#FDE68A",
    accent: "#D97706",
    subtopics: ["فیزیوتراپی بعد جراحی", "کاردرمانی و گفتاردرمانی", "توانبخشی سکته مغزی", "تمرین‌درمانی"],
  },
  {
    code: "H20",
    name: "درد و مراقبت‌های تسکینی",
    slug: "pain-management-supportive-palliative-care",
    icon: "ShieldPlus",
    bgLight: "#EEF2FF",
    bgDark: "rgba(49, 46, 129, 0.3)",
    textLight: "#3730A3",
    textDark: "#C7D2FE",
    accent: "#6366F1",
    subtopics: ["مدیریت دردهای مزمن", "طب تسکینی و انکولوژی", "بلوک‌های عصبی و تزریقات درد"],
  },
  {
    code: "H21",
    name: "سلامت سالمندان و مراقبت منزل",
    slug: "geriatrics-home-care",
    icon: "Users",
    bgLight: "#F3E8FF",
    bgDark: "rgba(107, 33, 168, 0.3)",
    textLight: "#581C87",
    textDark: "#E9D5FF",
    accent: "#7E22CE",
    subtopics: ["آلزایمر و حافظه", "پیشگیری از سقوط", "مراقبت‌های سالمندی", "تداخلات دارویی سالمندان"],
  },
  {
    code: "H22",
    name: "سلامت جنسی و باروری",
    slug: "sexual-reproductive-health",
    icon: "Lock",
    bgLight: "#FCE7F3",
    bgDark: "rgba(157, 23, 77, 0.3)",
    textLight: "#831843",
    textDark: "#FBCFE8",
    accent: "#BE185D",
    subtopics: ["مشاوره جنسی و زناشویی", "ناباروری و درمان", "سلامت هورمونی"],
  },
  {
    code: "H23",
    name: "اورژانس، فوریت‌ها و تروما",
    slug: "emergency-trauma-first-aid",
    icon: "Ambulance",
    bgLight: "#FEE2E2",
    bgDark: "rgba(185, 28, 28, 0.3)",
    textLight: "#991B1B",
    textDark: "#FECACA",
    accent: "#DC2626",
    subtopics: ["کمک‌های اولیه", "مسمومیت و سوختگی", "تروما و احیا"],
  },
  {
    code: "H24",
    name: "دارو، فارماکوتراپی و تداخلات",
    slug: "pharmacology-pharmacotherapy-safety",
    icon: "Pill",
    bgLight: "#E0F2FE",
    bgDark: "rgba(3, 105, 161, 0.3)",
    textLight: "#075985",
    textDark: "#BAE6FD",
    accent: "#0284C7",
    subtopics: ["تداخلات دارویی", "عوارض جانبی", "نحوه و زمان مصرف داروها"],
  },
  {
    code: "H25",
    name: "آزمایشگاه و تصویربرداری",
    slug: "laboratory-radiology-diagnostics",
    icon: "FlaskConical",
    bgLight: "#E0E7FF",
    bgDark: "rgba(67, 56, 202, 0.3)",
    textLight: "#3730A3",
    textDark: "#C7D2FE",
    accent: "#4F46E5",
    subtopics: ["تفسیر آزمایش خون", "سونوگرافی و ام‌آر‌آی", "رادیولوژی و سی‌تی"],
  },
  {
    code: "H26",
    name: "ژنتیک و پزشکی دقیق",
    slug: "medical-genetics-precision-medicine",
    icon: "Dna",
    bgLight: "#EDE9FE",
    bgDark: "rgba(109, 40, 217, 0.3)",
    textLight: "#5B21B6",
    textDark: "#DDD6FE",
    accent: "#7C3AED",
    subtopics: ["مشاوره ژنتیک قبل ازدواج", "بیماری‌های ارثی", "غربالگری ژنتیکی"],
  },
  {
    code: "H27",
    name: "پزشکی و سلامت ورزشی",
    slug: "sports-medicine-exercise-health",
    icon: "Dumbbell",
    bgLight: "#DCFCE7",
    bgDark: "rgba(21, 128, 61, 0.3)",
    textLight: "#166534",
    textDark: "#BBF7D0",
    accent: "#16A34A",
    subtopics: ["ورزش‌درمانی", "تغذیه ورزشکاران", "پیشگیری از آسیب"],
  },
  {
    code: "H28",
    name: "سلامت شغلی و طب کار",
    slug: "occupational-environmental-health",
    icon: "Building",
    bgLight: "#F1F5F9",
    bgDark: "rgba(71, 85, 105, 0.3)",
    textLight: "#334155",
    textDark: "#E2E8F0",
    accent: "#475569",
    subtopics: ["ارگونومی محیط کار", "معاینات بدو استخدام", "بیماری‌های شغلی"],
  },
  {
    code: "H29",
    name: "سلامت دیجیتال و فناوری",
    slug: "digital-health-medical-technology",
    icon: "Cpu",
    bgLight: "#E0F2FE",
    bgDark: "rgba(3, 105, 161, 0.3)",
    textLight: "#075985",
    textDark: "#BAE6FD",
    accent: "#0284C7",
    subtopics: ["پایش هوشمند علائم", "تله‌مدیسین", "گجت‌های پوشیدنی سلامت"],
  },
  {
    code: "H30",
    name: "زیبایی پزشکی و مراقبت‌های ویژه",
    slug: "aesthetic-medicine-skincare",
    icon: "Sparkles",
    bgLight: "#FAE8FF",
    bgDark: "rgba(162, 28, 175, 0.3)",
    textLight: "#86198F",
    textDark: "#F5D0FE",
    accent: "#C026D3",
    subtopics: ["تزریق بوتاکس و فیلر", "مراقبت‌های تخصصی پوست", "جوان‌سازی"],
  },
];

interface Props {
  visible: boolean;
  selectedTag: string | null;
  onClose: () => void;
  onSelectTopic: (slug: string, name: string) => void;
}

export function TaxonomyExplorerModal({
  visible,
  selectedTag,
  onClose,
  onSelectTopic,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedDomainCode, setExpandedDomainCode] = useState<string | null>(null);
  const [domains, setDomains] = useState<TaxonomyDomain[]>(MASTER_HEALTH_TAXONOMY_30);

  // Dynamically synchronize with backend API topic tree on mount / open
  useEffect(() => {
    if (visible) {
      communityApi
        .getTopicTree()
        .then((res) => {
          const list = Array.isArray(res.data) ? res.data : [];
          if (list.length > 0) {
            const dynamicDomains: TaxonomyDomain[] = list.map((item, idx) => {
              const code = item.code || `H${String(idx + 1).padStart(2, "0")}`;
              const fallback = MASTER_HEALTH_TAXONOMY_30.find((d) => d.code === code) || MASTER_HEALTH_TAXONOMY_30[0];
              const subtopics = (item.children || []).map((c) => c.name);

              return {
                code,
                name: item.name,
                slug: item.slug || fallback.slug,
                icon: (fallback.icon || "Stethoscope") as IconName,
                bgLight: fallback.bgLight,
                bgDark: fallback.bgDark,
                textLight: fallback.textLight,
                textDark: fallback.textDark,
                accent: fallback.accent,
                subtopics: subtopics.length > 0 ? subtopics : fallback.subtopics,
              };
            });
            setDomains(dynamicDomains);
          }
        })
        .catch(() => {
          // Graceful fallback to cached master 30 domains
        });
    }
  }, [visible]);

  const filteredDomains = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return domains;
    return domains.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.code.toLowerCase().includes(q) ||
        d.subtopics.some((s) => s.toLowerCase().includes(q))
    );
  }, [domains, searchQuery]);

  const handleSelectDomain = (domain: TaxonomyDomain) => {
    haptics.selection();
    onSelectTopic(domain.slug, domain.name);
    onClose();
  };

  const handleSelectSubtopic = (domain: TaxonomyDomain, sub: string) => {
    haptics.selection();
    onSelectTopic(`${domain.slug}-${sub.replace(/\s+/g, "_")}`, `${domain.name} • ${sub}`);
    onClose();
  };

  const handleClearFilter = () => {
    haptics.selection();
    onSelectTopic("", "");
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={styles.modalRoot}>
        {/* Header Bar */}
        <View style={styles.modalHeader}>
          <Pressable
            onPress={onClose}
            hitSlop={12}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel="بستن"
          >
            <AppIcon name="X" size={22} color={theme.colors.text.primary} />
          </Pressable>

          <View style={styles.titleColumn}>
            <AppText variant="headingSm" weight="bold" color="primary" align="center">
              موضوعات و حوزه‌های سلامت
            </AppText>
            <AppText variant="captionSm" color="secondary" align="center">
              انتخاب حوزه برای فیلتر هوشمند مقالات و پست‌ها
            </AppText>
          </View>

          <View style={{ width: 36 }} />
        </View>

        {/* Search Field */}
        <View style={styles.searchWrapper}>
          <SearchField
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="جستجوی بیماری، اندام، حوزه یا موضوع سلامت..."
            inputSize="sm"
            autoCorrect={false}
            returnKeyType="search"
          />
        </View>

        {/* Reset Filter Button if Active */}
        {selectedTag ? (
          <View style={styles.activeFilterRow}>
            <Pressable onPress={handleClearFilter} style={styles.clearFilterChip}>
              <AppIcon name="RotateCcw" size={14} color={theme.colors.action.primary} />
              <AppText variant="captionMd" weight="bold" style={{ color: theme.colors.action.primary }}>
                حذف فیلتر و نمایش همه موضوعات
              </AppText>
            </Pressable>
          </View>
        ) : null}

        {/* Spotify-style 2-Column Grid */}
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollGridContainer}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.gridRow}>
            {filteredDomains.map((domain) => {
              const isSelected = selectedTag === domain.slug || selectedTag?.startsWith(domain.slug);
              const isExpanded = expandedDomainCode === domain.code;
              const cardBg = theme.isDark ? domain.bgDark : domain.bgLight;
              const titleColor = theme.isDark ? domain.textDark : domain.textLight;

              return (
                <View key={domain.code} style={styles.cardWrapper}>
                  <Pressable
                    onPress={() => {
                      if (domain.subtopics.length > 0 && !isExpanded) {
                        setExpandedDomainCode(domain.code);
                      } else {
                        handleSelectDomain(domain);
                      }
                    }}
                    style={({ pressed }) => [
                      styles.spotifyCard,
                      {
                        backgroundColor: cardBg,
                        borderColor: isSelected ? domain.accent : "transparent",
                        borderWidth: isSelected ? 2 : 0,
                        opacity: pressed ? theme.motion.pressed.opacity : 1,
                      },
                    ]}
                  >
                    {/* Top Row: Icon + Code Badge */}
                    <View style={styles.cardTopRow}>
                      <View style={[styles.iconCircle, { backgroundColor: domain.accent }]}>
                        <AppIcon name={domain.icon} size={18} color="#FFFFFF" />
                      </View>
                      <View style={[styles.codeBadge, { backgroundColor: "rgba(0,0,0,0.06)" }]}>
                        <AppText variant="captionSm" weight="bold" style={{ color: titleColor }}>
                          {domain.code}
                        </AppText>
                      </View>
                    </View>

                    {/* Domain Title */}
                    <AppText
                      variant="labelMd"
                      weight="bold"
                      style={[styles.domainTitle, { color: titleColor }]}
                      numberOfLines={2}
                    >
                      {domain.name}
                    </AppText>

                    {/* Subtopics Count */}
                    <View style={styles.cardFooterRow}>
                      <AppText variant="captionSm" style={{ color: titleColor, opacity: 0.85 }}>
                        {toPersianDigits(domain.subtopics.length)} زیرموضوع تخصصی
                      </AppText>
                    </View>
                  </Pressable>

                  {/* Expanded Subtopics Accordion */}
                  {isExpanded ? (
                    <View style={styles.subtopicsDrawer}>
                      <Pressable
                        onPress={() => handleSelectDomain(domain)}
                        style={styles.allSubtopicsBtn}
                      >
                        <AppText variant="captionSm" weight="bold" style={{ color: domain.accent }}>
                          ✓ مشاهده همه مقالات «{domain.name}»
                        </AppText>
                      </Pressable>

                      {domain.subtopics.map((sub, sIdx) => (
                        <Pressable
                          key={sIdx}
                          onPress={() => handleSelectSubtopic(domain, sub)}
                          style={styles.subtopicPill}
                        >
                          <AppIcon name="ChevronLeft" size={14} color={domain.accent} />
                          <AppText variant="captionMd" style={{ color: theme.colors.text.primary, flex: 1 }}>
                            {sub}
                          </AppText>
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    modalRoot: {
      flex: 1,
      backgroundColor: theme.colors.background.primary,
    },
    modalHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
    },
    closeBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.colors.background.subtle,
      justifyContent: "center",
      alignItems: "center",
    },
    titleColumn: {
      alignItems: "center",
      flex: 1,
    },
    searchWrapper: {
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm,
      backgroundColor: theme.colors.background.surface,
    },
    activeFilterRow: {
      paddingHorizontal: theme.spacing.lg,
      paddingBottom: theme.spacing.xs,
      flexDirection: "row-reverse",
    },
    clearFilterChip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
      backgroundColor: theme.colors.action.primarySoft,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radius.full,
    },
    scrollGridContainer: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.sm,
      paddingBottom: theme.spacing.xxl,
    },
    gridRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      justifyContent: "space-between",
      gap: theme.spacing.sm,
    },
    cardWrapper: {
      width: (Dimensions.get("window").width - 48) / 2,
      marginBottom: theme.spacing.xs,
    },
    spotifyCard: {
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
      minHeight: 120,
      justifyContent: "space-between",
    },
    cardTopRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    iconCircle: {
      width: 32,
      height: 32,
      borderRadius: 16,
      justifyContent: "center",
      alignItems: "center",
    },
    codeBadge: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 4,
    },
    domainTitle: {
      marginVertical: theme.spacing.xs,
      textAlign: "right",
      lineHeight: 18,
    },
    cardFooterRow: {
      flexDirection: "row-reverse",
    },
    subtopicsDrawer: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.md,
      padding: theme.spacing.xs,
      marginTop: 4,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    allSubtopicsBtn: {
      paddingVertical: 6,
      paddingHorizontal: 8,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
      marginBottom: 4,
    },
    subtopicPill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      paddingVertical: 6,
      paddingHorizontal: 8,
      gap: 6,
    },
  });
