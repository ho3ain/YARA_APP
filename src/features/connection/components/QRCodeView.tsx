/**
 * QRCodeView — Phase 2 v3.
 *
 * Renders a QR code for the connection's opaque qr_ref.
 * Note: QR contains the QR ref, NOT the 6-digit code.
 */

import React from "react";
import { StyleSheet, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";

type Props = {
  value: string; // qr_ref
  size?: number;
  title?: string;
};

export function QRCodeView({ value, size = 220, title }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  return (
    <View style={styles.container}>
      <View style={styles.qrBox}>
        <QRCode
          value={value}
          size={size}
          color={theme.colors.text.primary}
          backgroundColor={theme.colors.background.surface}
        />
      </View>
      {title ? (
        <>
          <AppText
            variant="captionMd"
            color="tertiary"
            align="center"
            style={{ marginTop: theme.spacing[8] }}
          >
            {title}
          </AppText>
        </>
      ) : null}
    </View>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    container: {
      alignItems: "center",
    },
    qrBox: {
      padding: theme.spacing[16],
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
  });
