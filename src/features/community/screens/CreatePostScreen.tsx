import React, { useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import {
  communityApi,
  type PostType,
} from "@/src/lib/api/endpoints/community";

export function CreatePostScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const styles = makeStyles(theme);

  const [postType, setPostType] = useState<PostType>("POST");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [body, setBody] = useState("");
  const [specialty, setSpecialty] = useState("عمومی و سلامت خانواده");
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState(["", ""]);
  const [submitting, setSubmitting] = useState(false);

  const handleAddPollOption = () => {
    if (pollOptions.length < 5) {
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

      await communityApi.createPost("default-community", {
        post_type: postType,
        title: title.trim() || undefined,
        summary: summary.trim() || undefined,
        body: body.trim() || pollQuestion.trim(),
        specialty,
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
    <View style={styles.container}>
      {/* Top Header */}
      <View style={[styles.topHeader, { backgroundColor: theme.colors.background.surface }]}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10}>
          <AppIcon name="ChevronLeft" size={24} color={theme.colors.text.primary} />
        </Pressable>
        <AppText variant="labelLg" weight="bold" color="primary">
          انتشار مطلب تخصصی
        </AppText>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Post Type Selector */}
        <AppText variant="labelSm" weight="bold" color="secondary" align="right">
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
              onPress={() => setPostType(item.key)}
              style={[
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

        {/* Form Fields */}
        {postType === "ARTICLE" && (
          <>
            <AppText variant="labelSm" weight="bold" color="secondary" align="right">
              عنوان مقاله:
            </AppText>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="مثال: روش‌های نوین پیشگیری از حوادث قلبی"
              placeholderTextColor={theme.colors.text.tertiary}
              textAlign="right"
              style={[
                styles.textInput,
                {
                  backgroundColor: theme.colors.background.surface,
                  borderColor: theme.colors.border.secondary,
                  color: theme.colors.text.primary,
                },
              ]}
            />

            <AppText variant="labelSm" weight="bold" color="secondary" align="right">
              چکیده / خلاصه مقاله:
            </AppText>
            <TextInput
              value={summary}
              onChangeText={setSummary}
              placeholder="خلاصه‌ای کوتاه از نکات کلیدی مقاله..."
              placeholderTextColor={theme.colors.text.tertiary}
              multiline
              numberOfLines={2}
              textAlign="right"
              style={[
                styles.textInput,
                styles.textAreaShort,
                {
                  backgroundColor: theme.colors.background.surface,
                  borderColor: theme.colors.border.secondary,
                  color: theme.colors.text.primary,
                },
              ]}
            />
          </>
        )}

        {postType !== "POLL" ? (
          <>
            <AppText variant="labelSm" weight="bold" color="secondary" align="right">
              {postType === "ARTICLE" ? "متن کامل مقاله:" : "متن پیام یا توصیه پزشکی:"}
            </AppText>
            <TextInput
              value={body}
              onChangeText={setBody}
              placeholder="توضیحات و متن آموزشی خود را بنویسید..."
              placeholderTextColor={theme.colors.text.tertiary}
              multiline
              numberOfLines={6}
              textAlign="right"
              style={[
                styles.textInput,
                styles.textAreaTall,
                {
                  backgroundColor: theme.colors.background.surface,
                  borderColor: theme.colors.border.secondary,
                  color: theme.colors.text.primary,
                },
              ]}
            />
          </>
        ) : (
          <View style={styles.pollFormWrap}>
            <AppText variant="labelSm" weight="bold" color="secondary" align="right">
              صورت سؤال نظرسنجی:
            </AppText>
            <TextInput
              value={pollQuestion}
              onChangeText={setPollQuestion}
              placeholder="سؤال خود را مطرح کنید..."
              placeholderTextColor={theme.colors.text.tertiary}
              textAlign="right"
              style={[
                styles.textInput,
                {
                  backgroundColor: theme.colors.background.surface,
                  borderColor: theme.colors.border.secondary,
                  color: theme.colors.text.primary,
                },
              ]}
            />

            <AppText variant="labelSm" weight="bold" color="secondary" align="right" style={{ marginTop: 8 }}>
              گزینه‌ها:
            </AppText>
            {pollOptions.map((opt, i) => (
              <TextInput
                key={`poll-opt-${i}`}
                value={opt}
                onChangeText={(text) => handleUpdatePollOption(i, text)}
                placeholder={`گزینه ${i + 1}`}
                placeholderTextColor={theme.colors.text.tertiary}
                textAlign="right"
                style={[
                  styles.textInput,
                  {
                    backgroundColor: theme.colors.background.surface,
                    borderColor: theme.colors.border.secondary,
                    color: theme.colors.text.primary,
                  },
                ]}
              />
            ))}

            {pollOptions.length < 5 && (
              <Button
                title="+ افزودن گزینه دیگر"
                variant="ghost"
                size="sm"
                onPress={handleAddPollOption}
              />
            )}
          </View>
        )}

        <View style={{ marginTop: 20 }}>
          <Button
            title={submitting ? "در حال انتشار…" : "انتشار در جامعه پزشکی یارا"}
            variant="primary"
            size="lg"
            fullWidth
            disabled={submitting}
            onPress={handlePublish}
          />
        </View>
      </ScrollView>
    </View>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background.app,
    },
    topHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border.secondary,
    },
    scrollContent: {
      padding: 16,
      gap: 12,
    },
    typeSelectorRow: {
      flexDirection: "row-reverse",
      gap: 10,
      marginBottom: 8,
    },
    typeBtn: {
      flex: 1,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: 12,
      borderRadius: 14,
      borderWidth: 1,
    },
    textInput: {
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 14,
      borderWidth: 1,
      fontSize: 14,
    },
    textAreaShort: {
      minHeight: 70,
      textAlignVertical: "top",
    },
    textAreaTall: {
      minHeight: 140,
      textAlignVertical: "top",
    },
    pollFormWrap: {
      gap: 10,
    },
  });
