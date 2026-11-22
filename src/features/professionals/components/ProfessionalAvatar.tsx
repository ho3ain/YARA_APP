import React, { useState } from "react";
import { Image, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { professionalMediaUri } from "../api";
import type { PublicProfessional } from "../types";

export type ProfessionalAvatarProps = {
  profile?: PublicProfessional | null;
  uri?: string | null;
  role?: "doctor" | "pharmacist" | string;
  displayName?: string;
  size?: number;
  large?: boolean;
};

export function ProfessionalAvatar({
  profile,
  uri: directUri,
  role: directRole,
  displayName: directDisplayName,
  size: directSize,
  large = false,
}: ProfessionalAvatarProps) {
  const theme = useAppTheme();
  const [failed, setFailed] = useState<string | undefined>();

  // Determine avatar media URI safely
  const resolvedUri = directUri !== undefined
    ? directUri
    : profile?.avatar_url
      ? professionalMediaUri(profile.avatar_url)
      : undefined;

  const role = directRole || profile?.role || "doctor";
  const displayName = directDisplayName || profile?.display_name || "متخصص";
  const size = directSize ?? (large ? 96 : 56);

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: "hidden",
        borderWidth: theme.borders.thin,
        borderColor: theme.colors.border.secondary,
        backgroundColor: theme.colors.action.primarySoft,
        alignItems: "center",
        justifyContent: "center",
      }}
      accessible
      accessibilityLabel={`عکس ${displayName}`}
    >
      {resolvedUri && failed !== resolvedUri ? (
        <Image
          source={{ uri: resolvedUri }}
          style={{ width: size, height: size }}
          onError={() => setFailed(resolvedUri)}
          accessible={false}
        />
      ) : (
        <AppIcon
          name={role === "doctor" ? "Stethoscope" : "Pill"}
          size={Math.round(size * 0.48)}
          color={theme.colors.action.primary}
        />
      )}
    </View>
  );
}
