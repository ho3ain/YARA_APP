/**
 * Patient wallet presentation configuration.
 *
 * Amounts in this file are IRR (`*_minor`), never toman. The screen accepts an
 * optional config override, so a product owner can change the bounds and
 * preset suggestions without editing the screen. These are client-side UI
 * defaults, not a claim that the backend has published a top-up policy.
 */

import type { WalletTopUpConfig } from "./types";

export const WALLET_TOP_UP_CONFIG: WalletTopUpConfig = {
  // Initial UI bounds mirror the previously used preset range. Replace these
  // when the owner publishes separate numeric limits; the server remains
  // authoritative for the actual financial operation.
  minMinor: 1_000_000,
  maxMinor: 10_000_000,
  presets: [1_000_000, 2_500_000, 5_000_000, 10_000_000],
};
