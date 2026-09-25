/**
 * CreateTicketScreen — «گزارش مشکل» (OPS-063).
 *
 * Posts the REAL `POST /support/tickets` with a fresh Idempotency-Key per
 * attempt (OPS-047) and the additive `context_page` when the entry point
 * carries one. Contract-truthful by design:
 *   - Categories come ONLY from `GET /support/categories`. In the CURRENT
 *     contract that endpoint is staff-gated, so customers receive 403 — the
 *     screen renders that truthfully (explicit reason, submit disabled with
 *     that reason). It NEVER invents category ids or a fake default: doing
 *     so would fabricate the one field the support team triages by.
 *     (Documented roadmap-vs-contract conflict — owner decision recorded in
 *     the OPS-063 report.)
 *   - Offline submit is disabled-with-reason (the app's constitution), never
 *     a dead button and never an Alert.
 */

import { Button } from "@/src/components/ui/Button";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { Input } from "@/src/components/ui/Input";
import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useNetInfo } from "@react-native-community/netinfo";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { Routes } from "@/src/navigation/routes";
import { navigationRef } from "@/src/navigation/navigationRef";
import { SalamatError } from "@/src/lib/api/errors";
import type { SupportContextPage } from "@/src/lib/api/endpoints/support";
import {
  useCreateTicketMutation,
  useSupportCategories,
} from "../hooks/useSupportTickets";
import { describeApiError } from "@/src/lib/api/errorMessages";
import { celebrate } from "@/src/lib/celebration";

const SUBJECT_MAX = 200; // contract: subject 1–200
const MESSAGE_MAX = 5000; // contract: initial_message ≤ 5000

export function CreateTicketScreen({
  route,
}: {
  route?: { params?: { contextPage?: SupportContextPage } };
}) {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const contextPage = route?.params?.contextPage;
  const { isConnected } = useNetInfo();

  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);

  const categories = useSupportCategories();
  const create = useCreateTicketMutation();

  // The categories endpoint is staff-gated in the current contract; a
  // customer's 403 (PERMISSION_DENIED family) is a truthful, stable state —
  // surfaced with its real reason, never papered over.
  const categoriesDenied = useMemo(() => {
    const err = categories.error as SalamatError | null;
    return Boolean(err && err.status === 403);
  }, [categories.error]);

  const trimmedSubject = subject.trim();
  const trimmedDescription = description.trim();
  const canSubmit =
    isConnected &&
    !create.isPending &&
    trimmedSubject.length > 0 &&
    trimmedSubject.length <= SUBJECT_MAX &&
    trimmedDescription.length > 0 &&
    trimmedDescription.length <= MESSAGE_MAX &&
    Boolean(categoryId);

  const submitDisabledReason = !isConnected
    ? "آفلاین هستید؛ ارسال گزارش به اینترنت نیاز دارد."
    : categoriesDenied
      ? "فعلاً انتخاب دستهٔ موضوع برای شما در دسترس نیست؛ ثبت گزارش پس از فعال‌سازی این امکان ممکن می‌شود."
      : !categoryId
        ? "برای ثبت گزارش، دستهٔ موضوع را انتخاب کنید."
        : undefined;

  const onSubmit = () => {
    if (!categoryId) return;
    create.mutate(
      {
        subject: trimmedSubject,
        category_id: categoryId,
        initial_message: trimmedDescription || undefined,
        context_page: contextPage,
      },
      {
        onSuccess: (created) => {
          // P2-16 — confirmation-class tactile at the semantic boundary
          // (meaningful completion). Visual feedback (navigation) is primary;
          // the haptic never blocks it.
          celebrate("supportTicketSubmitted");
          navigationRef.navigate(Routes.Support.TicketDetail, {
            ticketId: created.conversation_id,
          });
        },
      },
    );
  };

  return (
    <Screen scrollable>
      <View style={styles.header}>
        <AppText variant="headingMd">گزارش مشکل</AppText>
        <AppText variant="bodySm" color="secondary">
          مشکل را دقیق بنویسید؛ پاسخ پشتیبانی در «تیکت‌های من» نمایش داده
          می‌شود.
        </AppText>
      </View>

      <Input
        label="موضوع"
        placeholder="خلاصهٔ مشکل را بنویسید"
        value={subject}
        onChangeText={setSubject}
        maxLength={SUBJECT_MAX}
        testID="create-subject-input"
      />

      <Input
        label="توضیحات"
        placeholder="چه اتفاقی افتاد؟ کجا و کی؟"
        value={description}
        onChangeText={setDescription}
        multiline
        maxLength={MESSAGE_MAX}
        testID="create-description-input"
      />

      <AppText variant="bodyMd" weight="semibold" style={styles.sectionLabel}>
        دستهٔ موضوع
      </AppText>

      {categories.isLoading ? (
        <LoadingState message="در حال دریافت دسته‌ها..." size="small" />
      ) : null}

      {categoriesDenied ? (
        <Card variant="outlined" style={styles.deniedCard}>
          <View style={styles.deniedRow}>
            <AppIcon
              name="CircleAlert"
              size={18}
              color={theme.colors.status.warning}
            />
            <AppText variant="bodySm" color="secondary" style={styles.deniedText}>
              انتخاب دسته در دسترس شما نیست (دسترسی ۴۰۳ از سرور). این فرم بدون
              دسته ثبت نمی‌شود؛ تا رفع محدودیت از بخش «ارتباط‌های مستقیم» کمک
              بگیرید.
            </AppText>
          </View>
        </Card>
      ) : null}

      {categories.data && !categoriesDenied ? (
        <View style={styles.categories}>
          {categories.data.items.length === 0 ? (
            <AppText variant="bodySm" color="secondary">
              فعلاً دسته‌ای برای انتخاب وجود ندارد.
            </AppText>
          ) : (
            categories.data.items.map((category) => {
              const selected = category.id === categoryId;
              return (
                <Pressable
                  key={category.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => setCategoryId(category.id)}
                  testID={`category-option-${category.slug}`}
                >
                  <Card
                    variant={selected ? "default" : "outlined"}
                    padding="sm"
                    style={styles.categoryRow}
                  >
                    <View style={styles.categoryInner}>
                      {selected ? (
                        <AppIcon
                          name="Check"
                          size={16}
                          color={theme.colors.action.primary}
                        />
                      ) : null}
                      <AppText variant="bodyMd" weight={selected ? "semibold" : "regular"}>
                        {category.name_fa}
                      </AppText>
                    </View>
                  </Card>
                </Pressable>
              );
            })
          )}
        </View>
      ) : null}

      {categories.isError && !categoriesDenied ? (
        <ErrorBanner
          message="دریافت دسته‌ها ناموفق بود"
          actionLabel="تلاش مجدد"
          onAction={() => categories.refetch()}
        />
      ) : null}

      {create.isError ? (
        <ErrorBanner
          message="ثبت گزارش ناموفق بود"
          detail={
            describeApiError(create.error, undefined)
          }
          actionLabel="بستن"
          onAction={() => create.reset()}
        />
      ) : null}

      <Button
        title="ثبت گزارش"
        fullWidth
        loading={create.isPending}
        disabled={!canSubmit}
        onPress={onSubmit}
        testID="create-submit"
      />
      {!canSubmit && submitDisabledReason ? (
        <AppText variant="bodySm" color="secondary" style={styles.reason}>
          {submitDisabledReason}
        </AppText>
      ) : null}
    </Screen>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    header: {
      gap: theme.spacing.xs,
      marginBottom: theme.spacing.md,
    },
    sectionLabel: {
      marginTop: theme.spacing.md,
      marginBottom: theme.spacing.xs,
    },
    categories: {
      gap: theme.spacing.sm,
    },
    categoryRow: {
      paddingVertical: theme.spacing.sm,
    },
    categoryInner: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    deniedCard: {
      marginTop: theme.spacing.xs,
    },
    deniedRow: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: theme.spacing.sm,
    },
    deniedText: {
      flexShrink: 1,
      textAlign: "right",
    },
    reason: {
      marginTop: theme.spacing.xs,
    },
  });
