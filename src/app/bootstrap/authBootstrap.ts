import { getAuthToken } from "./storage";

export async function bootstrapAuth() {
  try {
    const token = await getAuthToken();

    if (token) {
      return {
        isAuthenticated: true,
      };
    }

    return {
      isAuthenticated: false,
    };
  } catch (error) {
    return {
      isAuthenticated: false,
    };
  }
}
