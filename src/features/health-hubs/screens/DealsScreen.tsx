import React from "react";
import { View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { Button } from "@/src/components/ui/Button";
import { Routes } from "@/src/navigation/routes";
import type { HealthHubsStackParamList } from "@/src/navigation/types";
import { HubEmpty, useHubStyles } from "../components/HubUI";
export function DealsScreen({
  navigation,
}: NativeStackScreenProps<
  HealthHubsStackParamList,
  typeof Routes.HealthHubs.Deals
>) {
  const s = useHubStyles();
  return (
    <Screen scrollable>
      <Header
        title="تخفیف‌ها"
        showBack
        onBackPress={() => navigation.goBack()}
      />
      <View style={s.stack}>
        <View style={s.wrap}>
          {["دسته", "برند", "میزان تخفیف", "پایان کمپین"].map((label) => (
            <Button
              key={label}
              title={label}
              variant="outline"
              size="sm"
              disabled
            />
          ))}
        </View>
        <HubEmpty
          icon="Tags"
          title="هنوز پیشنهاد فروش معتبری در دسترس نیست"
          message="پس از اتصال فروشگاه، قیمت نهایی، شرایط، زمان پایان و موجودی واقعی هر پیشنهاد اینجا نمایش داده می‌شود."
        />
        <Button
          title="مرور اطلاعات مرجع دارو"
          variant="outline"
          onPress={() => navigation.navigate(Routes.HealthHubs.Store)}
        />
      </View>
    </Screen>
  );
}
