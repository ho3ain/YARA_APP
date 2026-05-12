import { DEV_AUTH_BYPASS } from "@/services/api/config";
import { Redirect } from "expo-router";

export default function Index() {
  return DEV_AUTH_BYPASS ? (
    <Redirect href="/(protected)/tabs" />
  ) : (
    <Redirect href="/(public)/auth/login" />
  );
}
