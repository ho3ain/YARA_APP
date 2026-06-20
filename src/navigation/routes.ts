export const Routes = {
  Auth: {
    Login: "Auth.Login",
    Register: "Auth.Register",
    Otp: "Auth.Otp",
    CompleteProfile: "Auth.CompleteProfile",
  },

  Main: {
    Tabs: "Main.Tabs",
  },

  Tabs: {
    Home: "Tabs.Home",
    Medications: "Tabs.Medications",
    Profile: "Tabs.Profile",
    Settings: "Tabs.Settings",
  },

  Home: {
    Root: "Home.Root",
  },

  Medications: {
    List: "Medications.List",
    Detail: "Medications.Detail",
    Create: "Medications.Create",
  },

  Profile: {
    Root: "Profile.Root",
    Edit: "Profile.Edit",
  },
} as const;
