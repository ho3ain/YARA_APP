import React, { useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { haptics } from "@/src/lib/haptics";
import {
  communityApi,
  type PostType,
} from "@/src/lib/api/endpoints/community";
import { TaxonomyExplorerModal } from "@/src/features/community/components/TaxonomyExplorerModal";

export function CreatePostScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const styles = makeStyles(theme);

  const [postType, setPostType] = useState<PostType>("POST");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [body, setBody] = useState("");
  const [selectedTopic, setSelectedTopic] = useState<{ slug: string; name: string } | null>(null);
  const [taxonomyModalVisible, setTaxonomyModalVisible] = useState(false);
  const [hashtagsText, setHashtagsText] = useState("");
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState(["", ""]);
  const [submitting, setSubmitting] = useState(false);

  const handleAddPollOption = () => {
    if (pollOptions.length < 5) {
      haptics.selection();
      setPollOptions([...pollOptions, ""]);
    }
  };

  const handleUpdatePollOption = (index: number, text: string) => {
    const next = [...pollOptions];
    next[index] = text;
    setPollOptions(next);
  };

  const handlePublish = async () => {
    if (postType === "POLL") {
      if (!pollQuestion.trim() || pollOptions.filter((o) => o.trim()).length < 2) {
        Alert.alert("خطا", "لطفاً صورت سؤال و حداقل دو گزینه برای نظرسنجی وارد کنید.");
        return;
      }
    } else {
      if (!body.trim()) {
        Alert.alert("خطا", "لطفاً متن مطلب را وارد کنید.");
        return;
      }
    }

    try {
      haptics.success();
      setSubmitting(true);
      const pollData =
        postType === "POLL"
          ? {
              question: pollQuestion.trim(),
              options: pollOptions
                .filter((o) => o.trim())
                .map((text, i) => ({ id: `opt-${i + 1}`, text: text.trim(), votes_count: 0 })),
            }
          : undefined;

      const topics = selectedTopic ? [selectedTopic.slug] : [];

      await communityApi.createPost("default-community", {
        post_type: postType,
        title: title.trim() || undefined,
        summary: summary.trim() || undefined,
        body: body.trim() || pollQuestion.trim(),
        specialty: selectedTopic ? selectedTopic.name : "عمومی و سلامت خانواده",
        topics: topics.length > 0 ? topics : undefined,
        poll_data: pollData,
      });

      Alert.alert("موفق", "مطلب شما با موفقیت ثبت و منتشر شد.", [
        { text: "تأیید", onPress: () => navigation.goBack() },
      ]);
    } catch (err: any) {
      Alert.alert("خطا", err?.message || "انتشار مطلب انجام نشد.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen contentPadding={0} edges={["top"]} scrollable={false}>
      <Header
        title="انتشار مطلب تخصصی"
        showBack
        onBackPress={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Post Type Selector */}
        <AppText variant="labelSm" weight="bold" color="secondary" style={{ marginBottom: theme.spacing.xs }}>
          نوع محتوا را انتخاب کنید:
        </AppText>

        <View style={styles.typeSelectorRow}>
          {[
            { key: "POST" as PostType, label: "پست کوتاه", icon: "MessageSquare" as const },
            { key: "ARTICLE" as PostType, label: "مقاله علمی", icon: "FileText" as const },
            { key: "POLL" as PostType, label: "نظرسنجی", icon: "BarChart2" as const },
          ].map((item) => (
            <Pressable
              key={item.key}
              onPress={() => {
                haptics.selection();
                setPostType(item.key);
              }}
              style={({ pressed }) => [
                styles.typeBtn,
                postType === item.key
                  ? {
                      backgroundColor: theme.colors.action.primarySoft,
                      borderColor: theme.colors.action.primary,
                    }
                  : {
                      backgroundColor: theme.colors.background.surface,
                      borderColor: theme.colors.border.secondary,
                    },
                { opacity: pressed ? theme.motion.pressed.opacity : 1 },
              ]}
            >
              <AppIcon
                name={item.icon}
                size={18}
                color={postType === item.key ? theme.colors.action.primary : theme.colors.text.secondary}
              />
              <AppText
                variant="labelSm"
                weight={postType === item.key ? "bold" : "medium"}
                color={postType === item.key ? "primary" : "secondary"}
              >
                {item.label}
              </AppText>
            </Pressable>
          ))}
        </View>

        {/* ── Official Topic Selection (Axis A) ── */}
        <View style={styles.topicSelectorWrap}>
          <AppText variant="labelSm" weight="bold" color="secondary" style={{ marginBottom: 6 }}>
            حوزه تخصصی سلامت (تاکسونومی رسمی):
          </AppText>
          <Pressable
            onPress={() => {
              haptics.selection();
              setTaxonomyModalVisible(true);
            }}
            style={({ pressed }) => [
              styles.topicPickerBtn,
              { opacity: pressed ? theme.motion.pressed.opacity : 1 },
            ]}
          >
            <View style={styles.topicPickerLeft}>
              <AppIcon name="Stethoscope" size={18} color={theme.colors.action.primary} />
              <AppText
                variant="bodySm"
                weight={selectedTopic ? "bold" : "regular"}
                color={selectedTopic ? "primary" : "tertiary"}
              >
                {selectedTopic ? selectedTopic.name : "انتخاب از ۳۰ حوزه سلامت و زیرشاخه‌ها..."}
              </AppText>
            </View>
            <AppIcon name="ChevronDown" size={18} color={theme.colors.text.tertiary} />
          </Pressable>
        </View>

        {/* Form Fields */}
        {postType === "ARTICLE" && (
          <>
            <Input
              label="عنوان مقاله:"
              value={title}
              onChangeText={setTitle}
              placeholder="مثال: روش‌های نوین پیشگیری از حوادث قلبی"
            />

            <Input
              label="چکیده / خلاصه مقاله:"
              value={summary}
              onChangeText={setSummary}
              placeholder="خلاصه‌ای کوتاه از نکات کلیدی مقاله..."
              multiline
            />
          </>
        )}

        {postType !== "POLL" ? (
          <Input
            label={postType === "ARTICLE" ? "متن کامل مقاله:" : "متن پیام یا توصیه پزشکی:"}
            value={body}
            onChangeText={setBody}
            placeholder="توضیحات و متن آموزشی خود را بنویسید..."
            multiline
          />
        ) : (
          <View style={styles.pollFormWrap}>
            <Input
              label="صورت سؤال نظرسنجی:"
              value={pollQuestion}
              onChangeText={setPollQuestion}
              placeholder="سؤال بالینی یا نظرخواهی خود را بنویسید..."
            />

            <AppText variant="labelSm" weight="bold" color="secondary" style={{ marginTop: theme.spacing.sm }}>
              گزینه‌های نظرسنجی:
            </AppText>

            {pollOptions.map((opt, i) => (
              <Input
                key={i}
                label={`گزینه ${i + 1}:`}
                value={opt}
                onChangeText={(text) => handleUpdatePollOption(i, text)}
                placeholder={`عنوان گزینه ${i + 1}...`}
              />
            ))}

            {pollOptions.length < 5 && (
              <Button
                label="افزودن گزینه جدید"
                variant="outline"
                size="sm"
                icon="Plus"
                onPress={handleAddPollOption}
                style={{ marginTop: theme.spacing.xs }}
              />
            )}
          </View>
        )}

        {/* ── Free Hashtags Field (Axis D) ── */}
        <Input
          label="هشتگ‌های آزاد مرتبط (اختیاری):"
          value={hashtagsText}
          onChangeText={setHashtagsText}
          placeholder="مثال: #فشار_خون #پیشگیری #تغذیه"
        />

        <Button
          label={submitting ? "در حال انتشار..." : "انتشار در جامعه پزشکی یارا"}
          variant="solid"
          size="lg"
          onPress={handlePublish}
          disabled={submitting}
          style={{ marginTop: theme.spacing.lg }}
        />
      </ScrollView>

      {/* ── Taxonomy Explorer Modal for Topic Picker ── */}
      <TaxonomyExplorerModal
        visible={taxonomyModalVisible}
        selectedTag={selectedTopic?.slug || null}
        onClose={() => setTaxonomyModalVisible(false)}
        onSelectTopic={(slug, name) => {
          setSelectedTopic(slug ? { slug, name } : null);
        }}
      />
    </Screen>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    scrollContent: {
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing.xxl,
    },
    typeSelectorRow: {
      flexDirection: "row-reverse",
      gap: theme.spacing.xs,
      marginBottom: theme.spacing.md,
    },
    typeBtn: {
      flex: 1,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radius.md,
      borderWidth: 1,
    },
    topicSelectorWrap: {
      marginBottom: theme.spacing.md,
    },
    topicPickerBtn: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.md,
    },
    topicPickerLeft: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
      flex: 1,
    },
    pollFormWrap: {
      gap: theme.spacing.xs,
    },
  });
