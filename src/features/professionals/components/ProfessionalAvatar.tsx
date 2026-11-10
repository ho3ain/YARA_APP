import React, { useState } from "react";
import { Image, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { professionalMediaUri } from "../api";
import type { PublicProfessional } from "../types";

export function ProfessionalAvatar({
  profile,
  large = false,
}: {
  profile: PublicProfessional;
  large?: boolean;
}) {
  const theme = useAppTheme();
  const [failed, setFailed] = useState<string | undefined>();
  const uri = professionalMediaUri(profile.avatar_url);
  const size = large ? 96 : 64;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: "hidden",
        borderWidth: theme.borders.thick,
        borderColor: theme.colors.background.surface,
        backgroundColor: theme.colors.action.primarySoft,
        alignItems: "center",
        justifyContent: "center",
      }}
      accessible
      accessibilityLabel={`عکس ${profile.display_name}`}
    >
      {uri && failed !== uri ? (
        <Image
          source={{ uri }}
          style={{ width: size, height: size }}
          onError={() => setFailed(uri)}
          accessible={false}
        />
      ) : (
        <AppIcon
          name={profile.role === "doctor" ? "Stethoscope" : "Pill"}
          size={large ? theme.icons.xl : theme.icons.lg}
          color={theme.colors.health.primary}
        />
      )}
    </View>
  );
}
