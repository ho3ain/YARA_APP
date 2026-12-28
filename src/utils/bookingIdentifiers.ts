/**
 * Generates a purely numeric 12-digit appointment booking number.
 * Format: YYMMDD (6 digits UTC) + 6 random digits.
 * Example: '261109102482'
 */
export function generateNumericBookingNumber(): string {
  const now = new Date();
  const yy = String(now.getUTCFullYear()).slice(-2);
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(now.getUTCDate()).padStart(2, '0');
  const randNum = Math.floor(100000 + Math.random() * 900000);
  return `${yy}${mm}${dd}${randNum}`;
}

/**
 * Generates a purely numeric 12-digit tracking code / payment reference.
 * Prefix standard:
 *  - '1': Direct Bank Gateway (Shaparak / Shetab)
 *  - '2': YARA Health Wallet
 *  - '3': Refund / Reversal
 *  - '9': Online Gateway Authority Token / Error
 * Format: [Prefix (1 digit)] + [YYMMDD (6 digits UTC)] + [Random (5 digits)] = 12 digits.
 * Example: '126110948201' or '226110984920'
 */
export function generateNumericTrackingCode(
  type: 'gateway' | 'wallet' | 'refund' | 'authority' | 'error' = 'gateway',
): string {
  const prefixMap: Record<string, string> = {
    gateway: '1',
    wallet: '2',
    refund: '3',
    authority: '9',
    error: '9',
  };
  const prefix = prefixMap[type] || '1';
  const now = new Date();
  const yy = String(now.getUTCFullYear()).slice(-2);
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(now.getUTCDate()).padStart(2, '0');
  const randNum = Math.floor(10000 + Math.random() * 90000);
  return `${prefix}${yy}${mm}${dd}${randNum}`;
}
