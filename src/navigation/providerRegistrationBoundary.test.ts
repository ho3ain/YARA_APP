import fs from "fs";
import path from "path";

const root = path.resolve(__dirname, "..");
const read = (relative: string) => fs.readFileSync(path.join(root, relative), "utf8");

describe("current PANEL-only professional registration boundary", () => {
  it("exposes no professional registration route or profile entry from the APP", () => {
    expect(read("navigation/routes.ts")).not.toContain("ProviderRegistration");
    expect(read("navigation/types.ts")).not.toContain("ProviderRegistration");
    expect(read("navigation/navigators/AccountStackNavigator.tsx")).not.toContain("ProviderRegistrationScreen");
    expect(read("features/account/screens/ProfileHomeScreen.tsx")).not.toContain("ProviderRegistration");
  });

  it("does not call the professional registration API outside dormant feature files", () => {
    const sources = [
      "navigation/routes.ts",
      "navigation/types.ts",
      "navigation/navigators/AccountStackNavigator.tsx",
      "features/account/screens/ProfileHomeScreen.tsx",
      "lib/api/client.ts",
    ];
    for (const source of sources) expect(read(source)).not.toContain("/provider-registration/me");
  });
});
