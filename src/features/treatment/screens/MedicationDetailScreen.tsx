import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { Spinner } from "@/src/components/ui/Spinner";
import { useNavigation, useRoute } from "@react-navigation/native";

import { navigationRef } from "@/src/navigation/navigationRef";
import type {
  NativeStackNavigationProp,
  NativeStackScreenProps,
} from "@react-navigation/native-stack";
import React, { useLayoutEffect } from "react";
import { ScrollView, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { useAccountStore } from "@/src/app/state/accountStore";
import { formatJalaliDayFa } from "@/src/shared/calendar/jalaliDate";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import type { TreatmentSectionId } from "../types/treatment.types";
import { usePatientMedications } from "../hooks/useMedications";

/**
 * Treatment item detail — TRUTHFUL rendering (PD-01/PD-02 resolution).
 *
 * Only medication has a read model (`GET /medication/my`), so this screen
 * shows exactly the fields the backend actually returns: identity, active
 * status, linked condition, and registration date. The previous version
 * rendered one hardcoded story (a specific drug, a specific stock count, a
 * specific schedule, active reminders) for every item of every section —
 * fabricated clinical content. Those fabricated boxes are gone until real
 * read endpoints exist, and so are the pause/delete buttons: the backend has
 * no such endpoints yet, and a visible control that does nothing is a defect
 * (Target-State §6.5 TS-TREATMENT-TRUTH-001/002, UX-001/UX-003/UX-032).
 */

type TreatmentItemDetailRouteProp =
  NativeStackScreenProps<
    TreatmentStackParamList,
    typeof Routes.Treatment.ItemDetail
  >["route"];

const sectionIdOf = (params: {
  sectionId: TreatmentSectionId;
}): TreatmentSectionId => params.sectionId;

const DETAIL_TITLES: Record<TreatmentSectionId, string> = {
  medication: "جزئیات دارو",
  measurement: "جزئیات اندازه‌گیری",
  activities: "جزئیات فعالیت",
  mood: "جزئیات حال روحی",
};

type DetailBox = {
  icon: React.ComponentProps<typeof AppIcon>["name"];
  title: string;
  badgeText?: string;
  description?: string;
};

function TreatmentDetailBox({ icon, title, badgeText, description }: DetailBox) {
  const theme = useAppTheme();

  return (
    <Card
      variant="default"
      padding="none"
      style={{
        marginBottom: 10,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          paddingVertical: theme.spacing.md,
          paddingHorizontal: theme.spacing.md,
          minHeight: 82,
        }}
      >
        <View
          style={{
            width: "15%",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: theme.radius.lg,
              backgroundColor: theme.colors.background.secondary,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <AppIcon
              name={icon}
              size={21}
              color={theme.colors.action.primary}
            />
          </View>
        </View>

        <View
          style={{
            width: "80%",
            alignItems: "flex-start",
            justifyContent: "center",
          }}
        >
          <AppText
            variant="headingMd"
            color="primary"
            style={{
              width: "100%",
              textAlign: "left",
              writingDirection: "rtl",
              paddingEnd: 9,
            }}
          >
            {title}
          </AppText>

          {badgeText ? (
            <View
              style={{
                alignSelf: "flex-start",
                paddingHorizontal: 9,
                paddingVertical: theme.spacing.xs,
                borderRadius: theme.radius.md,
                backgroundColor: theme.colors.background.secondary,
              }}
            >
              <AppText
                variant="captionMd"
                color="secondary"
                style={{
                  textAlign: "left",
                  writingDirection: "rtl",
                }}
              >
                {badgeText}
              </AppText>
            </View>
          ) : null}

          {description ? (
            <AppText
              variant="captionMd"
              color="secondary"
              style={{
                width: "100%",
                marginTop: 0,
                marginHorizontal: 9,
                textAlign: "left",
                writingDirection: "rtl",
                lineHeight: 20,
              }}
            >
              {description}
            </AppText>
          ) : null}
        </View>
      </View>
    </Card>
  );
}

/** Truthful condition label — only rendered when we actually have one. */
function conditionBadge(
  state: "CATALOG" | "PREFER_NOT_TO_SAY" | "OTHER",
  conditionName: string | null | undefined,
  conditionCustom: string | null | undefined,
): string | null {
  if (state === "CATALOG" && conditionName) return conditionName;
  if (state === "OTHER" && conditionCustom) return conditionCustom;
  if (state === "PREFER_NOT_TO_SAY") return "ترجیح داده نشده بیان شود";
  return null;
}

export function MedicationDetailScreen() {
  const theme = useAppTheme();
  const route = useRoute<TreatmentItemDetailRouteProp>();
  const navigation =
    useNavigation<NativeStackNavigationProp<TreatmentStackParamList>>();

  const sectionId = sectionIdOf(route.params);
  const itemId = route.params.itemId;
  const activePerson = useAccountStore((s) => s.activePerson);
  const {
    data: medications,
    isLoading,
    isError,
    refetch,
  } = usePatientMedications(activePerson?.id);

  const medication =
    sectionId === "medication"
      ? medications?.find((pm) => pm.patient_medication_id === itemId)
      : undefined;

  useLayoutEffect(() => {
    navigation.setOptions({
      title: DETAIL_TITLES[sectionId] ?? "جزئیات",
    });

    const parent = navigation.getParent();

    parent?.setOptions({
      tabBarStyle: {
        display: "none",
      },
    });

    return () => {
      parent?.setOptions({
        tabBarStyle: undefined,
      });
    };
  }, [navigation, sectionId]);

  // Sections without a read model never have list items anymore, so this
  // route is medication-only in practice — but if it is ever reached for
  // another section, say so honestly instead of rendering a generic story.
  if (sectionId !== "medication") {
    return (
      <DetailShell theme={theme}>
        <EmptyState
          icon="Info"
          title="جزئیات این بخش هنوز قابل نمایش نیست"
          message="نمایش جزئیات این بخش پس از تکمیل زیرساخت آن اضافه می‌شود."
        />
      </DetailShell>
    );
  }

  if (isLoading) {
    return (
      <DetailShell theme={theme}>
        <View
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            marginTop: theme.spacing["5xl"],
          }}
        >
          <Spinner size="large" />
        </View>
      </DetailShell>
    );
  }

  if (isError) {
    return (
      <DetailShell theme={theme}>
        <ErrorState
          message="خطا در دریافت اطلاعات دارو"
          onRetry={() => void refetch()}
          retryLabel="تلاش مجدد"
        />
      </DetailShell>
    );
  }

  if (!medication) {
    return (
      <DetailShell theme={theme}>
        <EmptyState
          icon="Pill"
          title="این دارو در فهرست شما پیدا نشد"
          message="ممکن است این دارو حذف شده باشد. فهرست داروها را از صفحه درمان بررسی کنید."
          actionLabel="رفتن به فهرست درمان"
          onAction={() => navigationRef.navigate(Routes.Tabs.Treatment, { screen: Routes.Treatment.Home })}
        />
      </DetailShell>
    );
  }

  const displayName =
    medication.custom_name || medication.medication?.name || "داروی نامشخص";
  const registeredDate = formatJalaliDayFa(medication.created_at);
  const condition = conditionBadge(
    medication.condition_state,
    medication.condition?.name,
    medication.condition_custom,
  );

  return (
    <DetailShell theme={theme}>
      <TreatmentDetailBox
        icon="Pill"
        title={displayName}
        badgeText={medication.medication?.generic_name || undefined}
        description={medication.medication ? undefined : "داروی دلخواه شما"}
      />

      <TreatmentDetailBox
        icon={medication.is_active ? "CircleCheck" : "Info"}
        title="وضعیت"
        badgeText={medication.is_active ? "فعال" : "غیرفعال"}
        description={
          medication.is_active
            ? "این دارو در برنامه درمان شما فعال است."
            : "این دارو در فهرست شما غیرفعال است."
        }
      />

      {condition ? (
        <TreatmentDetailBox
          icon="Info"
          title="بیماری یا شرایط مرتبط"
          badgeText={condition}
        />
      ) : null}

      {registeredDate ? (
        <TreatmentDetailBox
          icon="Calendar"
          title="تاریخ ثبت"
          badgeText={registeredDate}
        />
      ) : null}
    </DetailShell>
  );
}

function DetailShell({
  theme,
  children,
}: {
  theme: AppTheme;
  children: React.ReactNode;
}) {
  return (
    <ScrollView
      style={{
        flex: 1,
        backgroundColor: theme.colors.background.primary,
        // This app is Persian-first by construction (hand-mirrored, no
        // forceRTL); the explicit direction keeps bidi text stable here.
        direction: "rtl",
      }}
      contentContainerStyle={{
        paddingHorizontal: theme.spacing[16],
        // 14pt is intentionally kept as a literal: it predates the spacing
        // scale (14 is not a spacing token) and the previous token lookup
        // fell through to the same literal at runtime.
        paddingTop: 14,
        paddingBottom: theme.spacing[32],
      }}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );
}
