export const Routes = {
  Root: {
    Auth: "Root.Auth",
    Main: "Root.Main",
    Onboarding: "Root.Onboarding",
  },

  Auth: {
    Login: "Auth.Login",
    Register: "Auth.Register",
    ForgotPassword: "Auth.ForgotPassword",
  },

  Tabs: {
    Home: "Tabs.Home",
    Medications: "Tabs.Medications",
    Profile: "Tabs.Profile",
  },

  Home: {
    Dashboard: "Home.Dashboard",
    Notifications: "Home.Notifications",
  },

  Medications: {
    List: "Medications.List",
    Detail: "Medications.Detail",
    Add: "Medications.Add",
    Edit: "Medications.Edit",
  },

  Profile: {
    ProfileHome: "Profile.Home",
    Settings: "Profile.Settings",
    Theme: "Profile.Theme",
  },
} as const;

export type RoutesType = typeof Routes;
