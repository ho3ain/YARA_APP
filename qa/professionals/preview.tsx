/** ISOLATED visual fixture: never imported by index.js, no auth bypass or production data. */
import React, { useState } from "react";
import { registerRootComponent } from "expo";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { useAppTheme } from "../../src/theme/useAppTheme";
import { ThemeProvider } from "../../src/theme/ThemeProvider";
import { useSettingsStore } from "../../src/app/state/settingsStore";
import { getFontAssets } from "../../src/constants/fonts";
import { AppText } from "../../src/components/ui/AppText";
import { Screen } from "../../src/components/layout/Screen";
import { Header } from "../../src/components/layout/Header";
import { ProfessionalProfileView } from "../../src/features/professionals/components/ProfessionalProfileView";
import { ProfessionalDirectoryScreen } from "../../src/features/professionals/screens/ProfessionalDirectoryScreen";
import type {
  PublicProfessional,
  ProfessionalRole,
} from "../../src/features/professionals/types";
import { Routes } from "../../src/navigation/routes";
import { apiClient } from "../../src/lib/api/client";
import fixtures from "./fixtures.json";

const query = new URLSearchParams(window.location.search);
apiClient.defaults.baseURL = window.location.origin; // Fixture-only, same-origin test server; no browser localhost.
useSettingsStore.setState((old) => ({
  local: {
    ...old.local,
    themeMode: query.get("theme") === "dark" ? "dark" : "light",
  },
}));
const client = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});
const records = fixtures as PublicProfessional[];
function Preview() {
  const theme = useAppTheme();
  const [fonts] = useFonts(getFontAssets());
  const [view, setView] = useState(
    query.get("view") === "directory" ? "directory" : "profile",
  );
  const [role, setRole] = useState<ProfessionalRole>(
    query.get("role") === "pharmacist" ? "pharmacist" : "doctor",
  );
  const [specialty, setSpecialty] = useState<string | undefined>();
  const [selected, setSelected] = useState(
    records.find((record) => record.role === role)!,
  );
  if (!fonts) return null;
  const navigate = (
    _name: string,
    params: { profileId?: string; role?: ProfessionalRole; specialty?: string },
  ) => {
    if (params.profileId) {
      setSelected(records.find((record) => record.id === params.profileId)!);
      setView("profile");
    } else {
      setRole(params.role ?? role);
      setSpecialty(params.specialty);
      setView("directory");
    }
  };
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background.primary }}>
      <AppText variant="captionMd" color="secondary" align="center">
        محیط نمایشی — همهٔ اطلاعات آزمایشی‌اند
      </AppText>
      {view === "directory" ? (
        <ProfessionalDirectoryScreen
          {...({
            route: { params: { role, specialty } },
            navigation: { push: navigate, goBack: () => setView("profile") },
          } as unknown as React.ComponentProps<
            typeof ProfessionalDirectoryScreen
          >)}
        />
      ) : (
        <Screen scrollable contentPadding={0}>
          <Header
            title="پروفایل حرفه‌ای"
            align="center"
            showBack
            onBackPress={() => setView("directory")}
          />
          <ProfessionalProfileView
            profile={selected}
            onBrowseArea={(area) =>
              navigate(Routes.Professionals.Directory, {
                role: selected.role,
                specialty: area,
              })
            }
            onConsultTeam={() =>
              window.alert(
                "در اپ اصلی، این دکمه مسیر واقعی مشاورهٔ تیم داروسازان را باز می‌کند.",
              )
            }
          />
        </Screen>
      )}
    </View>
  );
}
function Root() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={client}>
        <ThemeProvider>
          <Preview />
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
registerRootComponent(Root);
