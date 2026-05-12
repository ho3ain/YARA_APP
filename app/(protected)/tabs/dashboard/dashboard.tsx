import { authApi } from "@/features/auth/api/auth.api";
import { useAuth } from "@/features/auth/providers/AuthProvider";
import { Alert, Button, Text, View } from "react-native";

export default function DashboardScreen() {
  const { user } = useAuth();

  async function handleLogout() {
    try {
      await authApi.logout();
      Alert.alert("Logged out");
    } catch (error: any) {
      Alert.alert("Logout error", error?.message ?? "Unknown error");
    }
  }

  return (
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        gap: 16,
      }}
    >
      <Text style={{ fontSize: 22, fontWeight: "600" }}>hello</Text>
      <Text>{user ? JSON.stringify(user) : "No user"}</Text>
      <Button title="Logout" onPress={handleLogout} />
    </View>
  );
}
