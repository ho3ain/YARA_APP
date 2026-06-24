import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { Spacer } from "@/src/components/ui/Spacer";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { RouteProp } from "@react-navigation/native";
import { useNavigation, useRoute } from "@react-navigation/native";
import React, { useLayoutEffect } from "react";
import { I18nManager, Pressable, ScrollView, View } from "react-native";

type MedicationDetailRouteProp = RouteProp<
  TreatmentStackParamList,
  typeof Routes.Treatment.MedicationDetail
>;

type MedicationDetailBoxProps = {
  icon: React.ComponentProps<typeof AppIcon>["name"];
  title: string;
  badgeText?: string;
  description?: string;
  actionText?: string;
};

type TextButtonProps = {
  title: string;
  color?: string;
  onPress: () => void;
};

function MedicationDetailBox({
  icon,
  title,
  badgeText,
  description,
  actionText,
}: MedicationDetailBoxProps) {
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
          paddingVertical: 12,
          paddingHorizontal: 12,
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
                paddingVertical: 4,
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
                paddingVertical: 4,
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
        marginTop: 12,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <AppText
        variant="labelLg"
        color="primary"
        style={{
          color: color ?? theme.colors.action.primary,
          textAlign: "center",
          writingDirection: "rtl",
          fontSize: 16,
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
  const route = useRoute<MedicationDetailRouteProp>();
  const navigation = useNavigation();

  const { itemId } = route.params;

  useLayoutEffect(() => {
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
  }, [navigation]);

  const handlePauseReminders = () => {
    console.log("Pause reminders:", itemId);
  };

  const handleDeleteMedication = () => {
    console.log("Delete medication:", itemId);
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
        paddingTop: theme.spacing[14] ?? 14,
        paddingBottom: theme.spacing[32],
      }}
      showsVerticalScrollIndicator={false}
    >
      <MedicationDetailBox
        icon="Pill"
        title="استامینوفن"
        badgeText="اختصاص داده شده به من"
        actionText="افزودن توصیه مصرف"
      />

      <MedicationDetailBox
        icon="Package"
        title="موجودی دارو"
        badgeText="۲۹ عدد قرص باقی‌مانده"
      />

      <MedicationDetailBox
        icon="Clock"
        title="برنامه مصرف"
        badgeText="هر روز"
        description="ساعت ۸:۰۰ صبح"
      />

      <MedicationDetailBox
        icon="Bell"
        title="یادآوری‌ها"
        badgeText="فعال"
        description="قبل از زمان مصرف دارو، یادآوری برای شما ارسال می‌شود."
      />

      <Spacer size={10} />

      <TextButton title="توقف یادآوری‌ها" onPress={handlePauseReminders} />

      <TextButton
        title="حذف دارو"
        color={theme.colors.status?.error ?? "#E53935"}
        onPress={handleDeleteMedication}
      />
    </ScrollView>
  );
}
