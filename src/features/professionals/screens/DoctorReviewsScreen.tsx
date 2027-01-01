import React, { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
// The reviews sheet controls must clear the system inset.
// eslint-disable-next-line no-restricted-imports
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Chip } from "@/src/components/ui/Chip";
import { Input } from "@/src/components/ui/Input";
import { Sheet } from "@/src/components/ui/Sheet";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import type { PublicProfessional } from "../types";
import { toPersianDigits } from "@/src/utils/digits";

function useSafeInsets() {
  try {
    return useSafeAreaInsets();
  } catch {
    return { top: 0, bottom: 0, left: 0, right: 0 };
  }
}

export interface DoctorReviewsScreenProps {
  profile: PublicProfessional;
  hasConsultationHistory?: boolean;
  onBack: () => void;
}

const REVIEW_CATEGORIES = [
  "همه",
  "مشاوره آنلاین متنی",
  "ویزیت حضوری مطب",
  "مشاوره تلفنی",
  "تحلیل آزمایش",
] as const;

const REVIEW_TAGS = [
  "تشخیص دقیق و اصولی",
  "برخورد محترمانه و صبور",
  "زمان‌بندی دقیق",
  "توضیح کامل روند درمان",
  "پاسخ‌گویی سریع",
];

const INITIAL_REVIEWS = [
  {
    id: "rev-1",
    authorName: "مهدی رضایی",
    authorInitials: "م.ر",
    serviceTag: "مشاوره آنلاین متنی",
    rating: 5,
    dateAgo: "۲ روز پیش",
    comment:
      "تشخیص و دقت ایشان فوق‌العاده بود. آزمایش‌های قلبی را کامل بررسی کردند و داروی جایگزینی تجویز شد که مشکلم را کاملاً برطرف کرد.",
    helpfulCount: 14,
    isVerifiedPatient: true,
  },
  {
    id: "rev-2",
    authorName: "سارا محمدی",
    authorInitials: "س.م",
    serviceTag: "ویزیت حضوری مطب",
    rating: 5,
    dateAgo: "۴ روز پیش",
    comment:
      "برخورد بسیار محترمانه و زمان‌بندی دقیق در مطب. توضیحات دارویی بسیار روان و دلگرم‌کننده بود و اکو با دقت انجام شد.",
    helpfulCount: 9,
    isVerifiedPatient: true,
  },
  {
    id: "rev-3",
    authorName: "زهرا کمالی",
    authorInitials: "ز.ک",
    serviceTag: "مشاوره تلفنی",
    rating: 5,
    dateAgo: "۱ هفته پیش",
    comment:
      "پزشکی بسیار حاذق، صبور و بااخلاق. پیگیری تیم و پاسخ‌گویی به سؤالات پس از ویزیت هم بی‌نظیر بود.",
    helpfulCount: 12,
    isVerifiedPatient: true,
  },
  {
    id: "rev-4",
    authorName: "علیرضا موسوی",
    authorInitials: "ع.م",
    serviceTag: "تحلیل آزمایش",
    rating: 4,
    dateAgo: "۲ هفته پیش",
    comment:
      "بررسی آزمایش خون و نوار قلب به صورت آنلاین انجام شد. راهنمایی‌های بالینی دقیق بود و نیاز به مراجعه حضوری غیرضروری رفع شد.",
    helpfulCount: 6,
    isVerifiedPatient: true,
  },
];

export function DoctorReviewsScreen({
  profile,
  hasConsultationHistory = false,
  onBack,
}: DoctorReviewsScreenProps) {
  const theme = useAppTheme();
  const insets = useSafeInsets();
  const styles = makeStyles(theme);

  const [selectedCategory, setSelectedCategory] =
    useState<(typeof REVIEW_CATEGORIES)[number]>("همه");
  const [reviewsList, setReviewsList] = useState(INITIAL_REVIEWS);
  const [helpfulLiked, setHelpfulLiked] = useState<Record<string, boolean>>({});

  // Review submission state
  const [isSubmitSheetOpen, setIsSubmitSheetOpen] = useState(false);
  const [ratingStars, setRatingStars] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [selectedServiceType] = useState("مشاوره آنلاین متنی");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [showLockedDialog, setShowLockedDialog] = useState(false);

  const toggleHelpful = (id: string) => {
    setHelpfulLiked((prev) => {
      const next = !prev[id];
      setReviewsList((list) =>
        list.map((r) =>
          r.id === id
            ? { ...r, helpfulCount: r.helpfulCount + (next ? 1 : -1) }
            : r,
        ),
      );
      return { ...prev, [id]: next };
    });
  };

  const handleOpenSubmit = () => {
    if (!hasConsultationHistory) {
      setShowLockedDialog(true);
      return;
    }
    setIsSubmitSheetOpen(true);
  };

  const handleSubmitReview = () => {
    if (!reviewText.trim()) return;
    const newRev = {
      id: `rev-${Date.now()}`,
      authorName: isAnonymous ? "بیمار یارا (ناشناس)" : "کاربر یارا",
      authorInitials: isAnonymous ? "ی" : "ک",
      serviceTag: selectedServiceType,
      rating: ratingStars,
      dateAgo: "لحظاتی پیش",
      comment: reviewText.trim(),
      helpfulCount: 0,
      isVerifiedPatient: true,
    };
    setReviewsList((prev) => [newRev, ...prev]);
    setReviewText("");
    setSelectedTags([]);
    setIsSubmitSheetOpen(false);
  };

  const filteredReviews = useMemo(() => {
    if (selectedCategory === "همه") return reviewsList;
    return reviewsList.filter((r) => r.serviceTag.includes(selectedCategory));
  }, [reviewsList, selectedCategory]);

  return (
    <Screen contentPadding={0}>
      <Header
        title={`نظرات مراجعین · ${profile.display_name}`}
        titleVariant="headingSm"
        showBack
        onBackPress={onBack}
        align="center"
      />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 24, 40) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ========================================================================= */}
        {/* ۱. کارت خلاصه نمرات و شاخص رضایت مراجعین                                  */}
        {/* ========================================================================= */}
        <Card
          variant="flat"
          padding="lg"
          style={[
            styles.summaryCard,
            {
              backgroundColor: theme.colors.background.surface,
              borderColor: theme.colors.border.secondary,
              ...theme.shadows.xs,
            },
          ]}
        >
          <View style={styles.summaryTopRow}>
            {/* Left Score Box */}
            <View style={styles.scoreBoxWrap}>
              <AppText variant="headingXl" weight="bold" color="primary">
                ۴.۹
              </AppText>
              <View style={styles.starsRow}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <AppIcon
                    key={star}
                    name="Star"
                    size={16}
                    color="#F59E0B"
                  />
                ))}
              </View>
              <AppText variant="captionSm" color="secondary" align="center">
                {`${toPersianDigits(reviewsList.length + 124)} نظر تأییدشده`}
              </AppText>
            </View>

            {/* Right Distribution Bars */}
            <View style={styles.barsColumn}>
              {[
                { stars: "۵ ستاره", percent: 88 },
                { stars: "۴ ستاره", percent: 8 },
                { stars: "۳ ستاره", percent: 3 },
                { stars: "۲ ستاره", percent: 1 },
                { stars: "۱ ستاره", percent: 0 },
              ].map((row) => (
                <View key={row.stars} style={styles.barRow}>
                  <AppText variant="captionSm" color="secondary" style={{ width: 44 }}>
                    {row.stars}
                  </AppText>
                  <View
                    style={[
                      styles.barTrack,
                      { backgroundColor: theme.colors.background.tinted },
                    ]}
                  >
                    <View
                      style={[
                        styles.barFill,
                        {
                          width: `${row.percent}%`,
                          backgroundColor: "#F59E0B",
                        },
                      ]}
                    />
                  </View>
                  <AppText variant="captionSm" color="secondary" style={{ width: 28, textAlign: "left" }}>
                    {toPersianDigits(row.percent)}٪
                  </AppText>
                </View>
              ))}
            </View>
          </View>

          {/* Action to Submit Review */}
          <Button
            title="ثبت نظر و امتیاز شما"
            variant="primary"
            leftIcon="Edit3"
            onPress={handleOpenSubmit}
            style={{ marginTop: 8 }}
          />
        </Card>

        {/* ========================================================================= */}
        {/* ۲. فیلتر دسته‌بندی نظرات                                                 */}
        {/* ========================================================================= */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryChipsScroll}
        >
          {REVIEW_CATEGORIES.map((cat) => {
            const isSel = selectedCategory === cat;
            return (
              <Chip
                key={cat}
                label={cat}
                variant={isSel ? "primary" : "neutral"}
                onPress={() => setSelectedCategory(cat)}
              />
            );
          })}
        </ScrollView>

        {/* ========================================================================= */}
        {/* ۳. لیست نظرات و بازخوردها                                                 */}
        {/* ========================================================================= */}
        <View style={styles.reviewsListStack}>
          {filteredReviews.map((rev) => {
            const isLiked = Boolean(helpfulLiked[rev.id]);
            return (
              <Card
                key={rev.id}
                variant="flat"
                padding="md"
                style={[
                  styles.reviewItemCard,
                  {
                    backgroundColor: theme.colors.background.surface,
                    borderColor: theme.colors.border.secondary,
                    ...theme.shadows.xs,
                  },
                ]}
              >
                {/* Header: Author + Rating + Verified Badge */}
                <View style={styles.reviewItemHeaderRow}>
                  <View style={styles.authorAvatarCircle}>
                    <AppText variant="labelSm" weight="bold" style={{ color: theme.colors.action.primary }}>
                      {rev.authorInitials}
                    </AppText>
                  </View>

                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={styles.authorNameRow}>
                      <AppText variant="bodyMd" weight="bold" color="primary">
                        {rev.authorName}
                      </AppText>
                      {rev.isVerifiedPatient && (
                        <View style={styles.verifiedTagPill}>
                          <AppIcon
                            name="ShieldCheck"
                            size={12}
                            color="#059669"
                          />
                          <AppText variant="captionSm" weight="bold" style={{ color: "#059669", fontSize: 11 }}>
                            بیمار تأییدشده
                          </AppText>
                        </View>
                      )}
                    </View>

                    <View style={styles.serviceMetaRow}>
                      <AppText variant="captionSm" color="secondary">
                        {rev.serviceTag}
                      </AppText>
                      <AppText variant="captionSm" color="secondary">
                        •
                      </AppText>
                      <AppText variant="captionSm" color="secondary">
                        {rev.dateAgo}
                      </AppText>
                    </View>
                  </View>

                  {/* Rating Stars */}
                  <View style={styles.starsRow}>
                    {Array.from({ length: rev.rating }).map((_, i) => (
                      <AppIcon
                        key={i}
                        name="Star"
                        size={14}
                        color="#F59E0B"
                      />
                    ))}
                  </View>
                </View>

                {/* Review Text */}
                <AppText
                  variant="bodySm"
                  color="primary"
                  align="right"
                  style={styles.reviewCommentText}
                >
                  {rev.comment}
                </AppText>

                {/* Footer: Helpful button */}
                <View style={styles.reviewFooterRow}>
                  <Pressable
                    onPress={() => toggleHelpful(rev.id)}
                    style={({ pressed }) => [
                      styles.helpfulBtn,
                      {
                        backgroundColor: isLiked
                          ? theme.colors.action.primaryFaint
                          : theme.colors.background.tinted,
                      },
                      pressed && { opacity: 0.8 },
                    ]}
                  >
                    <AppIcon
                      name="ThumbsUp"
                      size={14}
                      color={
                        isLiked
                          ? theme.colors.action.primary
                          : theme.colors.text.secondary
                      }
                    />
                    <AppText
                      variant="captionSm"
                      style={{
                        color: isLiked
                          ? theme.colors.action.primary
                          : theme.colors.text.secondary,
                      }}
                    >
                      {`مفید بود (${toPersianDigits(rev.helpfulCount)})`}
                    </AppText>
                  </Pressable>
                </View>
              </Card>
            );
          })}
        </View>
      </ScrollView>

      {/* ========================================================================= */}
      {/* ۴. دیالوگ قفل ثبت نظر (تنها برای کاربران دارای سابقه خدمت)                 */}
      {/* ========================================================================= */}
      <Sheet
        visible={showLockedDialog}
        onClose={() => setShowLockedDialog(false)}
        title="امکان ثبت نظر پس از دریافت خدمت"
        titleAlign="center"
      >
        <View style={styles.lockedSheetContent}>
          <View style={styles.lockedIconCircle}>
            <AppIcon
              name="LockKeyhole"
              size={32}
              color={theme.colors.action.primary}
            />
          </View>
          <AppText variant="bodyMd" weight="bold" align="center" color="primary">
            تنها بیماران دارای سابقه مشاوره می‌توانند نظر ثبت کنند
          </AppText>
          <AppText
            variant="captionMd"
            color="secondary"
            align="center"
            style={{ lineHeight: 22 }}
          >
            برای حفظ شفافیت و جلوگیری از نظرات غیرواقعی، ثبت امتیاز و نظر درباره پزشک تنها پس از تکمیل حداقل یک جلسه مشاوره متنی، تلفنی یا ویزیت مطب امکان‌پذیر است.
          </AppText>
          <Button
            title="متوجه شدم"
            variant="primary"
            fullWidth
            onPress={() => setShowLockedDialog(false)}
            style={{ marginTop: 8 }}
          />
        </View>
      </Sheet>

      {/* ========================================================================= */}
      {/* ۵. شیت ثبت نظر برای کاربران تأییدشده                                       */}
      {/* ========================================================================= */}
      <Sheet
        visible={isSubmitSheetOpen}
        onClose={() => setIsSubmitSheetOpen(false)}
        title="ثبت نظر و تجربه ویزیت"
        titleAlign="center"
        scrollable
      >
        <View style={styles.submitSheetContent}>
          <AppText variant="captionMd" color="secondary" align="right">
            امتیاز کلی شما به پزشک:
          </AppText>
          <View style={styles.starsPickerRow}>
            {[1, 2, 3, 4, 5].map((s) => (
              <Pressable
                key={s}
                onPress={() => setRatingStars(s)}
                hitSlop={8}
                style={{ padding: 4 }}
              >
                <AppIcon
                  name="Star"
                  size={28}
                  color={s <= ratingStars ? "#F59E0B" : theme.colors.border.secondary}
                />
              </Pressable>
            ))}
          </View>

          <Input
            label="تجربه و نظر شما"
            placeholder="درباره نحوه تشخیص، راهنمایی پزشک و روند ویزیت بنویسید..."
            value={reviewText}
            onChangeText={setReviewText}
            multiline
            numberOfLines={4}
          />

          <AppText variant="captionMd" color="secondary" align="right">
            ویژگی‌های مثبت مشاهده‌شده:
          </AppText>
          <View style={styles.tagsChoiceWrap}>
            {REVIEW_TAGS.map((tag) => {
              const isSelected = selectedTags.includes(tag);
              return (
                <Chip
                  key={tag}
                  label={tag}
                  variant={isSelected ? "primary" : "neutral"}
                  onPress={() =>
                    setSelectedTags((prev) =>
                      isSelected
                        ? prev.filter((t) => t !== tag)
                        : [...prev, tag],
                    )
                  }
                />
              );
            })}
          </View>

          <Pressable
            onPress={() => setIsAnonymous((prev) => !prev)}
            style={styles.anonymousRow}
          >
            <AppIcon
              name={isAnonymous ? "CheckSquare" : "Square"}
              size={20}
              color={
                isAnonymous
                  ? theme.colors.action.primary
                  : theme.colors.text.tertiary
              }
            />
            <AppText variant="bodySm" color="primary">
              نمایش نظر به صورت ناشناس در صفحه عمومی
            </AppText>
          </Pressable>

          <Button
            title="ارسال و انتشار نظر"
            variant="primary"
            fullWidth
            disabled={!reviewText.trim()}
            onPress={handleSubmitReview}
            style={{ marginTop: 12 }}
          />
        </View>
      </Sheet>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 16,
      gap: 16,
    },
    summaryCard: {
      borderRadius: 22,
      borderWidth: 1,
      gap: 14,
    },
    summaryTopRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 16,
    },
    scoreBoxWrap: {
      alignItems: "center",
      justifyContent: "center",
      width: 110,
      gap: 4,
    },
    starsRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 3,
    },
    barsColumn: {
      flex: 1,
      gap: 5,
    },
    barRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    barTrack: {
      flex: 1,
      height: 7,
      borderRadius: 4,
      overflow: "hidden",
      direction: "ltr",
    },
    barFill: {
      height: "100%",
      borderRadius: 4,
    },
    categoryChipsScroll: {
      flexDirection: "row-reverse",
      gap: 8,
      paddingVertical: 2,
    },
    reviewsListStack: {
      gap: 12,
    },
    reviewItemCard: {
      borderRadius: 20,
      borderWidth: 1,
      gap: 10,
    },
    reviewItemHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
    },
    authorAvatarCircle: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: theme.colors.action.primaryFaint,
      alignItems: "center",
      justifyContent: "center",
    },
    authorNameRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    verifiedTagPill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 3,
      backgroundColor: "#DCFCE7",
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 6,
    },
    serviceMetaRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    reviewCommentText: {
      lineHeight: 22,
    },
    reviewFooterRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "flex-end",
      marginTop: 2,
    },
    helpfulBtn: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 10,
    },
    lockedSheetContent: {
      padding: 16,
      alignItems: "center",
      gap: 12,
    },
    lockedIconCircle: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: theme.colors.action.primaryFaint,
      alignItems: "center",
      justifyContent: "center",
    },
    submitSheetContent: {
      paddingBottom: 20,
      gap: 12,
    },
    starsPickerRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      marginVertical: 4,
    },
    tagsChoiceWrap: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 8,
    },
    anonymousRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      marginTop: 6,
    },
  });
}
