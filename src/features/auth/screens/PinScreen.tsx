import React, { useState } from "react";
import { View, StyleSheet, Alert } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { Input } from "@/src/components/ui/Input";
import { Button } from "@/src/components/ui/Button";
import { Screen } from "@/src/components/layout/Screen";
import { Spacer } from "@/src/components/ui/Spacer";
import { usePinStore } from "@/src/app/state/pinStore";

export function PinScreen() {
  const [pin, setPin] = useState("");
  const verifyPin = usePinStore((s) => s.verifyPin);
  
  const handleVerify = async () => {
    const success = await verifyPin(pin);
    if (!success) {
      Alert.alert("خطا", "رمز وارد شده اشتباه است");
      setPin("");
    }
  };

  return (
    <Screen keyboardAvoiding>
      <View style={styles.container}>
        <AppText variant="titleLg" align="center">
          رمز عبور برنامه
        </AppText>
        <Spacer size={16} />
        <Input
          value={pin}
          onChangeText={setPin}
          placeholder="رمز را وارد کنید"
          keyboardType="number-pad"
          secureTextEntry
          maxLength={10}
          textAlign="center"
        />
        <Spacer size={24} />
        <Button title="ورود" onPress={handleVerify} fullWidth />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    padding: 16,
  },
});
