const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const files = [
  "node_modules/expo-modules-autolinking/android/expo-gradle-plugin/settings.gradle.kts",
  "node_modules/expo-modules-autolinking/android/expo-gradle-plugin/expo-autolinking-plugin/build.gradle.kts",
  "node_modules/expo-modules-autolinking/android/expo-gradle-plugin/expo-autolinking-settings-plugin/build.gradle.kts",
  "node_modules/expo-modules-autolinking/android/expo-gradle-plugin/expo-max-sdk-override-plugin/build.gradle.kts",
  "node_modules/expo-dev-launcher/expo-dev-launcher-gradle-plugin/build.gradle.kts",
  "node_modules/expo-modules-core/expo-module-gradle-plugin/build.gradle.kts",
  "node_modules/@react-native/gradle-plugin/settings.gradle.kts",
  "node_modules/@react-native/gradle-plugin/react-native-gradle-plugin/build.gradle.kts",
];
const marker =
  'maven { url = uri("https://maven.aliyun.com/repository/google") }';

for (const relativePath of files) {
  const filePath = path.join(root, relativePath);
  if (!fs.existsSync(filePath)) {
    continue;
  }

  const source = fs.readFileSync(filePath, "utf8");
  const normalized = source
    .replace(
      new RegExp(
        `^  ${marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\r?\\n`,
        "gm",
      ),
      "",
    )
    .replace(/  google\(\)\r?\n/g, "")
    .replace(/repositories \{\r?\n/, `repositories {\n  ${marker}\n`);
  fs.writeFileSync(filePath, normalized);
}
