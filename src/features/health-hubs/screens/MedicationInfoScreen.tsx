import React, { useState } from "react";
import { View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Chip } from "@/src/components/ui/Chip";
import { Routes } from "@/src/navigation/routes";
import type { HealthHubsStackParamList } from "@/src/navigation/types";
import {
  useDrugInteractions,
  useHubIdentity,
  useMedicationReference,
} from "../hooks";
import { openHubAction } from "../navigation";
import {
  HubEmpty,
  HubFailure,
  HubSkeleton,
  useHubStyles,
} from "../components/HubUI";
type Props = NativeStackScreenProps<
  HealthHubsStackParamList,
  typeof Routes.HealthHubs.MedicationInfo
>;
const severityLabels: Record<string, string> = {
  LOW: "کم",
  MODERATE: "متوسط",
  HIGH: "بالا",
};
export function MedicationInfoScreen(props: Props) {
  const { userId, isPatient } = useHubIdentity();
  return (
    <MedicationInfoBody
      key={`${userId}:${isPatient}:${props.route.params.medicationId}`}
      {...props}
    />
  );
}
function MedicationInfoBody({ route, navigation }: Props) {
  const id = route.params.medicationId;
  const s = useHubStyles();
  const query = useMedicationReference(id);
  const { isPatient, canReadCatalog } = useHubIdentity();
  const [check, setCheck] = useState(false);
  const interactions = useDrugInteractions(
    id,
    check && Boolean(query.data) && !query.isError,
  );
  const item = query.data;
  return (
    <Screen scrollable contentPadding={0} contentContainerStyle={s.stack}>
      <Header
        title="اطلاعات دارو"
        showBack
        onBackPress={() => navigation.goBack()}
        align="center"
      />
      <View style={s.content}>
        {!canReadCatalog ? (
          <HubEmpty title="اطلاعات دارو برای این نقش در دسترس نیست" />
        ) : query.isPending ? (
          <HubSkeleton />
        ) : query.isError || !item ? (
          <HubFailure retry={() => void query.refetch()} />
        ) : (
          <>
            <Card variant="outlined" style={s.stack}>
              <AppText variant="headingLg" weight="bold" align="right">
                {item.name}
              </AppText>
              {[
                ["نام ژنریک", item.generic_name],
                ["نام تجاری", item.brand_name],
                ["شکل دارویی", item.dosage_form],
                ["قدرت", item.strength],
                ["تولیدکننده", item.manufacturer],
              ]
                .filter(([, value]) => value)
                .map(([label, value]) => (
                  <AppText key={label} variant="bodySm" align="right">
                    {label}: {value}
                  </AppText>
                ))}
              {item.description ? (
                <AppText variant="bodyMd" align="right">
                  {item.description}
                </AppText>
              ) : (
                <AppText variant="bodySm" color="secondary" align="right">
                  توضیح تکمیلی در کاتالوگ ثبت نشده است.
                </AppText>
              )}
              <AppText variant="captionMd" color="secondary" align="right">
                این صفحه اطلاعات مرجع است؛ قیمت، موجودی فروش و امکان خرید را
                تأیید نمی‌کند.
              </AppText>
            </Card>
            {item.warnings.length ? (
              <Card variant="outlined" style={s.stack}>
                <AppText variant="headingSm" weight="bold" align="right">
                  هشدارهای ثبت‌شده
                </AppText>
                {item.warnings.map((warning, i) => (
                  <AppText key={i} variant="bodySm" align="right">
                    {warning}
                  </AppText>
                ))}
              </Card>
            ) : null}
            <Card variant="outlined" style={s.stack}>
              <AppText variant="headingSm" weight="bold" align="right">
                نحوه مصرف و پرسش دارویی
              </AppText>
              <AppText variant="bodySm" color="secondary" align="right">
                از نام دارو یا شکل آن، دوز یا دستور مصرف شخصی ساخته نمی‌شود.
                برای پرسش دربارهٔ مصرف، با تیم داروسازان ارتباط بگیرید.
              </AppText>
              <Button
                title="پرسش از تیم داروسازان"
                disabled={!isPatient}
                variant="outline"
                onPress={() => openHubAction("teamConsultation")}
              />
            </Card>
            <Card variant="outlined" style={s.stack}>
              <AppText variant="headingSm" weight="bold" align="right">
                بررسی تداخلات دارویی
              </AppText>
              <AppText variant="bodySm" color="secondary" align="right">
                این بررسی فقط با داروهای فعال بیمارِ صاحب همین حساب انجام می‌شود
                و جایگزین بررسی متخصص نیست.
              </AppText>
              <Button
                testID="check-medication-interactions"
                title={check ? "بررسی دوباره" : "بررسی با داروهای فعال من"}
                disabled={!isPatient}
                loading={check && interactions.isFetching}
                variant="outline"
                onPress={() => {
                  if (check) void interactions.refetch();
                  else setCheck(true);
                }}
              />
              {!isPatient ? (
                <AppText variant="captionMd" color="secondary" align="right">
                  برای این بررسی به زمینهٔ بیمارِ صاحب حساب نیاز است؛ اطلاعات
                  فرد دیگری بدون انتخاب و مجوز خوانده نمی‌شود.
                </AppText>
              ) : null}
              {check && isPatient ? (
                interactions.isPending ? (
                  <HubSkeleton count={1} />
                ) : interactions.isError ? (
                  <HubFailure retry={() => void interactions.refetch()} />
                ) : interactions.data?.length ? (
                  interactions.data.map((row) => (
                    <View key={row.id} style={s.stack}>
                      <Chip
                        label={`شدت ثبت‌شده: ${severityLabels[row.severity] ?? row.severity}`}
                        variant="warning"
                        size="sm"
                      />
                      <AppText variant="bodySm" align="right">
                        {[row.medication_a_name, row.medication_b_name]
                          .filter(Boolean)
                          .join(" / ")}
                      </AppText>
                      {row.description ? (
                        <AppText variant="bodySm" align="right">
                          {row.description}
                        </AppText>
                      ) : null}
                    </View>
                  ))
                ) : (
                  <HubEmpty
                    title="تداخلی در داده‌های موجود شناسایی نشد"
                    message="این نتیجه به معنی بی‌خطر بودن دارو یا نبود همهٔ تداخلات احتمالی نیست."
                  />
                )
              ) : null}
            </Card>
            <Button
              title="افزودن به سبد خرید هنوز فعال نیست"
              disabled
              variant="outline"
              leftIcon="LockKeyhole"
            />
          </>
        )}
      </View>
    </Screen>
  );
}
