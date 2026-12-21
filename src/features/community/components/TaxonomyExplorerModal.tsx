import React, { useMemo, useState } from "react";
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
    bgDark: "rgba(190, 24, 93, 0.3)",
    textLight: "#9D174D",
    textDark: "#FBCFE8",
    accent: "#E11D48",
    subtopics: ["مراقبت‌های بارداری", "سلامت باروری", "یائسگی", "غربالگری زنان"],
  },
  {
    code: "H04",
    name: "سلامت مردان و اورولوژی",
    slug: "mens-health",
    icon: "User",
    bgLight: "#E0F2FE",
    bgDark: "rgba(3, 105, 161, 0.3)",
    textLight: "#075985",
    textDark: "#BAE6FD",
    accent: "#0284C7",
    subtopics: ["سلامت پروستات", "اورولوژی عمومی", "چکاپ دوره‌ای مردان"],
  },
  {
    code: "H05",
    name: "قلب، عروق و فشار خون",
    slug: "cardiology-cardiovascular-health",
    icon: "HeartPulse",
    bgLight: "#FFE4E6",
    bgDark: "rgba(225, 29, 72, 0.3)",
    textLight: "#9F1239",
    textDark: "#FECDD3",
    accent: "#E11D48",
    subtopics: ["فشار خون بالا", "آنژیوپلاستی و عروق کرونر", "آریتمی قلبی", "نارسایی قلب"],
  },
  {
    code: "H06",
    name: "مغز، اعصاب و ستون فقرات",
    slug: "neurology-neuroscience",
    icon: "Brain",
    bgLight: "#EDE9FE",
    bgDark: "rgba(109, 40, 217, 0.3)",
    textLight: "#5B21B6",
    textDark: "#DDD6FE",
    accent: "#7C3AED",
    subtopics: ["میگرن و سردرد", "سکته مغزی", "ام‌اس و نورولوژی", "ستون فقرات و دیسک"],
  },
  {
    code: "H07",
    name: "سلامت روان، رفتار و ذهن",
    slug: "mental-health-psychiatry",
    icon: "Smile",
    bgLight: "#E0E7FF",
    bgDark: "rgba(67, 56, 202, 0.3)",
    textLight: "#3730A3",
    textDark: "#C7D2FE",
    accent: "#4F46E5",
    subtopics: ["مدیریت اضطراب و استرس", "افسردگی", "روان‌درمانی", "بهداشت خواب"],
  },
  {
    code: "H08",
    name: "پوست، مو، زیبایی و ناخن",
    slug: "dermatology-skin-hair-nails",
    icon: "Sparkles",
    bgLight: "#FAE8FF",
    bgDark: "rgba(162, 28, 175, 0.3)",
    textLight: "#86198F",
    textDark: "#F5D0FE",
    accent: "#C026D3",
    subtopics: ["آکنه و لک", "ریزش مو", "مراقبت روزانه پوست", "لیزر و جوان‌سازی"],
  },
  {
    code: "H09",
    name: "استخوان، مفاصل و عضلات",
    slug: "orthopedics-musculoskeletal",
    icon: "Activity",
    bgLight: "#F1F5F9",
    bgDark: "rgba(71, 85, 105, 0.3)",
    textLight: "#334155",
    textDark: "#E2E8F0",
    accent: "#475569",
    subtopics: ["آرتروز و دیسک", "دردهای اسکلتی", "آسیب‌های ورزشی", "پوکی استخوان"],
  },
  {
    code: "H10",
    name: "گوارش، کبد و تغذیه گوارشی",
    slug: "gastroenterology-hepatology",
    icon: "Utensils",
    bgLight: "#FFEDD5",
    bgDark: "rgba(194, 65, 12, 0.3)",
    textLight: "#9A3412",
    textDark: "#FED7AA",
    accent: "#EA580C",
    subtopics: ["کبد چرب", "ریفلاکس و معده", "سندرم روده تحریک‌پذیر", "کولون و روده"],
  },
  {
    code: "H11",
    name: "غدد، دیابت و متابولیسم",
    slug: "endocrinology-diabetes-metabolism",
    icon: "Gauge",
    bgLight: "#DCFCE7",
    bgDark: "rgba(21, 128, 61, 0.3)",
    textLight: "#166534",
    textDark: "#BBF7D0",
    accent: "#16A34A",
    subtopics: ["دیابت نوع ۱ و ۲", "تیروئید و متابولیسم", "سندرم متابولیک", "چربی خون"],
  },
  {
    code: "H12",
    name: "ریه، تنفس و آلرژی",
    slug: "pulmonology-respiratory-sleep",
    icon: "Wind",
    bgLight: "#CFFAFE",
    bgDark: "rgba(14, 116, 144, 0.3)",
    textLight: "#155E75",
    textDark: "#A5F3FC",
    accent: "#0891B2",
    subtopics: ["آسم و آلرژی تنفسی", "عفونت‌های ریه", "سرفه‌های مزمن", "آپنه خواب"],
  },
  {
    code: "H13",
    name: "کلیه و مجاری ادراری",
    slug: "nephrology-urology-renal",
    icon: "Droplet",
    bgLight: "#DBEAFE",
    bgDark: "rgba(29, 78, 216, 0.3)",
    textLight: "#1E40AF",
    textDark: "#BFDBFE",
    accent: "#2563EB",
    subtopics: ["سنگ کلیه", "عفونت ادراری", "نارسایی کلیه", "دیالیز و پیوند"],
  },
  {
    code: "H14",
    name: "خون، انکولوژی و سرطان",
    slug: "hematology-oncology-immunology",
    icon: "ShieldAlert",
    bgLight: "#FFE4E6",
    bgDark: "rgba(159, 18, 57, 0.3)",
    textLight: "#881337",
    textDark: "#FECDD3",
    accent: "#BE123C",
    subtopics: ["کم‌خونی و پلاکت", "شیمی‌درمانی و انکولوژی", "غربالگری تومور", "ایمونولوژی"],
  },
  {
    code: "H15",
    name: "بیماری‌های عفونی و واکسن",
    slug: "infectious-diseases-vaccination",
    icon: "Shield",
    bgLight: "#FEF9C3",
    bgDark: "rgba(161, 98, 7, 0.3)",
    textLight: "#854D0E",
    textDark: "#FEF08A",
    accent: "#CA8A04",
    subtopics: ["آنفلوآنزا و سرماخوردگی", "عفونت‌های ویروسی و باکتریایی", "واکسیناسیون"],
  },
  {
    code: "H16",
    name: "چشم، گوش، حلق و بینی",
    slug: "ent-ophthalmology",
    icon: "Eye",
    bgLight: "#ECFCCB",
    bgDark: "rgba(77, 124, 15, 0.3)",
    textLight: "#3F6212",
    textDark: "#D9F99D",
    accent: "#65A30D",
    subtopics: ["عیوب انکساری و چشم", "سینوزیت و آلرژی بینی", "وزوز و شنوایی"],
  },
  {
    code: "H17",
    name: "دهان، دندان و فک",
    slug: "dentistry-oral-maxillofacial",
    icon: "Smile",
    bgLight: "#CCFBF1",
    bgDark: "rgba(15, 118, 110, 0.3)",
    textLight: "#115E59",
    textDark: "#99F6E4",
    accent: "#0D9488",
    subtopics: ["پوسیدگی دندان", "ارتودنسی و ایمپلنت", "لثه و جرم‌گیری"],
  },
  {
    code: "H18",
    name: "تغذیه، رژیم و مدیریت وزن",
    slug: "nutrition-dietetics-weight-management",
    icon: "Apple",
    bgLight: "#DCFCE7",
    bgDark: "rgba(22, 101, 52, 0.3)",
    textLight: "#14532D",
    textDark: "#BBF7D0",
    accent: "#15803D",
    subtopics: ["رژیم‌های تخصصی بالینی", "کاهش و افزایش وزن", "مکمل‌های غذایی"],
  },
  {
    code: "H19",
    name: "توان‌بخشی و فیزیوتراپی",
    slug: "rehabilitation-physical-therapy",
    icon: "Flame",
    bgLight: "#FFEDD5",
    bgDark: "rgba(154, 52, 18, 0.3)",
    textLight: "#7C2D12",
    textDark: "#FED7AA",
    accent: "#C2410C",
    subtopics: ["فیزیوتراپی مفاصل", "کاردرمانی", "توانبخشی پس از جراحی"],
  },
  {
    code: "H20",
    name: "درد و مراقبت‌های تسکینی",
    slug: "pain-management-supportive-care",
    icon: "ShieldPlus",
    bgLight: "#E0E7FF",
    bgDark: "rgba(55, 48, 163, 0.3)",
    textLight: "#312E81",
    textDark: "#C7D2FE",
    accent: "#4338CA",
    subtopics: ["مدیریت دردهای مزمن", "کلینیک درد", "مراقبت‌های حمایتی"],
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
    subtopics: ["آلزایمر و حافظه", "پیشگیری از سقوط", "مراقبت‌های سالمندی"],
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

  const filteredDomains = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return MASTER_HEALTH_TAXONOMY_30;
    return MASTER_HEALTH_TAXONOMY_30.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.code.toLowerCase().includes(q) ||
        d.subtopics.some((s) => s.toLowerCase().includes(q))
    );
  }, [searchQuery]);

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

          <View style={{ height: 40 }} />
        </ScrollView>
      </View>
    </Modal>
  );
}

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CARD_WIDTH = (SCREEN_WIDTH - 44) / 2;

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    modalRoot: {
      flex: 1,
      backgroundColor: theme.colors.background.primary,
    },
    modalHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing.sm,
      backgroundColor: theme.colors.background.surface,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border.secondary,
    },
    closeBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.colors.background.secondary,
      alignItems: "center",
      justifyContent: "center",
    },
    titleColumn: {
      flex: 1,
      alignItems: "center",
      gap: 2,
    },
    searchWrapper: {
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm,
      backgroundColor: theme.colors.background.surface,
    },
    activeFilterRow: {
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.xs,
      alignItems: "flex-end",
    },
    clearFilterChip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      backgroundColor: theme.colors.action.primaryFaint,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: theme.radius.pill,
    },
    scrollGridContainer: {
      paddingHorizontal: theme.spacing.md,
      paddingTop: theme.spacing.sm,
    },
    gridRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 12,
      justifyContent: "space-between",
    },
    cardWrapper: {
      width: CARD_WIDTH,
      marginBottom: 6,
    },
    spotifyCard: {
      width: "100%",
      height: 140,
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
      justifyContent: "space-between",
      overflow: "hidden",
      ...theme.shadows.xs,
    },
    cardTopRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    iconCircle: {
      width: 34,
      height: 34,
      borderRadius: 17,
      alignItems: "center",
      justifyContent: "center",
    },
    codeBadge: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
    },
    domainTitle: {
      textAlign: "right",
      fontSize: 14,
      lineHeight: 20,
      marginVertical: 4,
    },
    cardFooterRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    subtopicsDrawer: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: 8,
      marginTop: 4,
      gap: 4,
    },
    allSubtopicsBtn: {
      paddingVertical: 6,
      paddingHorizontal: 8,
      backgroundColor: theme.colors.action.primaryFaint,
      borderRadius: theme.radius.sm,
      alignItems: "center",
      marginBottom: 4,
    },
    subtopicPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingVertical: 6,
      paddingHorizontal: 8,
      borderBottomWidth: 0.5,
      borderBottomColor: theme.colors.border.secondary,
    },
  });
}
