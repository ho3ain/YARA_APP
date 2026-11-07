/** Prints the LAN IPv4 addresses the phone can reach (no secrets). */
import os from "node:os";
const nets = os.networkInterfaces();
const addresses = [];
for (const [name, list] of Object.entries(nets)) {
  for (const entry of list ?? []) {
    if (entry.family === "IPv4" && !entry.internal) addresses.push({ name, address: entry.address });
  }
}
if (addresses.length === 0) {
  console.log("No LAN IPv4 found. On a simulator use http://localhost:3099, on Android emulator http://10.0.2.2:3099");
} else {
  for (const { name, address } of addresses) {
    console.log(`${name}: http://${address}:3099`);
  }
}
console.log("\nThen start Metro with the SAME address:");
console.log("EXPO_PUBLIC_API_BASE_URL=http://<LAN-IP>:3099 npx expo start --go -c");
