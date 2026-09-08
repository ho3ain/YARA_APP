import type { RouteProp } from "@react-navigation/native";
import { useNavigation, useRoute } from "@react-navigation/native";
import React, { useLayoutEffect } from "react";
import { I18nManager, Pressable, ScrollView, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { Spacer } from "@/src/components/ui/Spacer";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

type TreatmentItemDetailRouteProp = RouteProp<
  TreatmentStackParamList,
  typeof Routes.Treatment.ItemDetail
>;

type DetailBoxConfig = {
  icon: React.ComponentProps<typeof AppIcon>["name"];
  title: string;
  badgeText?: string;
  description?: string;
  actionText?: string;
};

type TreatmentDetailConfig = {
  screenTitle: string;
  boxes: DetailBoxConfig[];
  pauseButtonTitle: string;
  deleteButtonTitle: string;
};

type TreatmentDetailBoxProps = DetailBoxConfig;

type TextButtonProps = {
  title: string;
  color?: string;
  onPress: () => void;
};

function getTreatmentDetailConfig(
  sectionId: TreatmentStackParamList[typeof Routes.Treatment.ItemDetail]["sectionId"],
): TreatmentDetailConfig {
  switch (sectionId) {
    case "medication":
      return {
        screenTitle: "جزئیات دارو",
        boxes: [
          {
            icon: "Pill",
            title: "استامینوفن",
            badgeText: "اختصاص داده شده به من",
            actionText: "افزودن توصیه مصرف",
          },
          {
            icon: "Package",
            title: "موجودی دارو",
            badgeText: "۲۹ عدد قرص باقی‌مانده",
          },
          {
            icon: "Clock",
            title: "برنامه مصرف",
            badgeText: "هر روز",
            description: "ساعت ۸:۰۰ صبح",
          },
          {
            icon: "Bell",
            title: "یادآوری‌ها",
            badgeText: "فعال",
            description:
              "قبل از زمان مصرف دارو، یادآوری برای شما ارسال می‌شود.",
          },
        ],
        pauseButtonTitle: "توقف یادآوری‌ها",
        deleteButtonTitle: "حذف دارو",
      };

    case "measurement":
      return {
        screenTitle: "جزئیات اندازه‌گیری",
        boxes: [
          {
            icon: "Activity",
            title: "فشار خون",
            badgeText: "اختصاص داده شده به من",
            actionText: "افزودن توضیح اندازه‌گیری",
          },
          {
            icon: "BarChart3",
            title: "آخرین مقدار ثبت‌شده",
            badgeText: "۱۲ روی ۸",
            description: "آخرین ثبت: امروز، ساعت ۹:۳۰",
          },
          {
            icon: "Clock",
            title: "برنامه اندازه‌گیری",
            badgeText: "هر روز",
            description: "ساعت ۹:۰۰ صبح",
          },
          {
            icon: "Bell",
            title: "یادآوری‌ها",
            badgeText: "فعال",
            description:
              "قبل از زمان اندازه‌گیری، یادآوری برای شما ارسال می‌شود.",
          },
        ],
        pauseButtonTitle: "توقف یادآوری‌ها",
        deleteButtonTitle: "حذف اندازه‌گیری",
      };

    case "activities":
      return {
        screenTitle: "جزئیات فعالیت",
        boxes: [
          {
            icon: "Footprints",
            title: "پیاده‌روی",
            badgeText: "اختصاص داده شده به من",
            actionText: "افزودن توضیح فعالیت",
          },
          {
            icon: "Target",
            title: "هدف فعالیت",
            badgeText: "۳۰ دقیقه",
            description: "هدف روزانه برای این فعالیت",
          },
          {
            icon: "Clock",
            title: "برنامه انجام",
            badgeText: "هر روز",
            description: "ساعت ۱۸:۰۰",
          },
          {
            icon: "Bell",
            title: "یادآوری‌ها",
            badgeText: "فعال",
            description:
              "قبل از زمان انجام فعالیت، یادآوری برای شما ارسال می‌شود.",
          },
        ],
        pauseButtonTitle: "توقف یادآوری‌ها",
        deleteButtonTitle: "حذف فعالیت",
      };

    case "mood":
      return {
        screenTitle: "جزئیات حال روحی",
        boxes: [
          {
            icon: "Smile",
            title: "ثبت حال روحی",
            badgeText: "اختصاص داده شده به من",
            actionText: "افزودن یادداشت",
          },
          {
            icon: "HeartPulse",
            title: "آخرین وضعیت",
            badgeText: "آرام",
            description: "آخرین ثبت: امروز، ساعت ۲۰:۰۰",
          },
          {
            icon: "Clock",
            title: "برنامه ثبت",
            badgeText: "هر شب",
            description: "ساعت ۲۰:۰۰",
          },
          {
            icon: "Bell",
            title: "یادآوری‌ها",
            badgeText: "فعال",
            description: "برای ثبت حال روحی، یادآوری ارسال می‌شود.",
          },
        ],
        pauseButtonTitle: "توقف یادآوری‌ها",
        deleteButtonTitle: "حذف ثبت حال روحی",
      };

    default:
      return {
        screenTitle: "جزئیات",
        boxes: [
          {
            icon: "Activity",
            title: "جزئیات آیتم",
            badgeText: "اختصاص داده شده به من",
          },
          {
            icon: "Clock",
            title: "برنامه",
            badgeText: "تنظیم نشده",
          },
          {
            icon: "Bell",
            title: "یادآوری‌ها",
            badgeText: "غیرفعال",
          },
        ],
        pauseButtonTitle: "توقف یادآوری‌ها",
        deleteButtonTitle: "حذف آیتم",
      };
  }
}

function TreatmentDetailBox({
  icon,
  title,
  badgeText,
  description,
  actionText,
}: TreatmentDetailBoxProps) {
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
            paddingLeft: 0,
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
              paddingRight: 9,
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

          {actionText ? (
            <AppText
              variant="labelMd"
              color="primary"
              style={{
                width: "auto",
                marginTop: 6,
                marginHorizontal: 9,
                paddingVertical: theme.spacing.xs,
                paddingHorizontal: 5,
                borderRadius: 6,
                backgroundColor: theme.colors.background.primary,
                textAlign: "left",
                writingDirection: "rtl",
                color: theme.colors.action.primary,
              }}
            >
              {actionText}
            </AppText>
          ) : null}
        </View>
      </View>
    </Card>
  );
}

function TextButton({ title, color, onPress }: TextButtonProps) {
  const theme = useAppTheme();

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 13,
        marginTop: theme.spacing.md,
        opacity: pressed ? theme.motion.pressed.opacity : 1,
      })}
    >
      <AppText
        variant="labelLg"
        color="primary"
        style={{
          color: color ?? theme.colors.action.primary,
          textAlign: "center",
          writingDirection: "rtl",
          fontSize: theme.typography.body.md.fontSize,
          fontWeight: "700",
        }}
      >
        {title}
      </AppText>
    </Pressable>
  );
}

export function MedicationDetailScreen() {
  const theme = useAppTheme();
  const route = useRoute<TreatmentItemDetailRouteProp>();
  const navigation = useNavigation();

  const { sectionId, itemId } = route.params;

  const detailConfig = getTreatmentDetailConfig(sectionId);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: detailConfig.screenTitle,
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
  }, [navigation, detailConfig.screenTitle]);

  const handlePauseReminders = () => {
  };

  const handleDeleteItem = () => {
  };

  return (
    <ScrollView
      style={{
        flex: 1,
        backgroundColor: theme.colors.background.primary,
        direction: I18nManager.isRTL ? "rtl" : "rtl",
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
      {detailConfig.boxes.map((box, index) => (
        <TreatmentDetailBox
          key={`${box.title}-${index}`}
          icon={box.icon}
          title={box.title}
          badgeText={box.badgeText}
          description={box.description}
          actionText={box.actionText}
        />
      ))}

      <Spacer size={12} />

      <TextButton
        title={detailConfig.pauseButtonTitle}
        onPress={handlePauseReminders}
      />

      <TextButton
        title={detailConfig.deleteButtonTitle}
        color={theme.colors.status.error}
        onPress={handleDeleteItem}
      />
    </ScrollView>
  );
}
