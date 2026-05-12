import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Slot } from "expo-router";

import { AuthGate } from "@/features/auth/guards/AuthGate";
import { AuthNavigator } from "@/features/auth/guards/AuthNavigator";
import { AuthProvider } from "@/features/auth/providers/AuthProvider";

import ErrorBoundary from "@/lib/errors/ErrorBoundary";
import { LoadingProvider } from "@/lib/loading/LoadingProvider";
import { NotificationProvider } from "@/lib/notifications/NotificationProvider";

import { ThemeProvider } from "@/lib/design/ThemeProvider";

import "@/services/api/interceptors";

const queryClient = new QueryClient();

export default function RootLayout() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <NotificationProvider>
            <LoadingProvider>
              <AuthProvider>
                <AuthGate>
                  <AuthNavigator />

                  <Slot />
                </AuthGate>
              </AuthProvider>
            </LoadingProvider>
          </NotificationProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
