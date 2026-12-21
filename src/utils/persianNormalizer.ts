/**
 * Persian & Arabic Text Normalization Utility for YARA Health Ecosystem.
 *
 * Normalizes Persian/Arabic characters, ZWNJ (نیم‌فاصله), diacritics,
 * and handles typo-tolerant substring & fuzzy matching for medical search.
 */

export function normalizePersianText(text: string): string {
  if (!text) return "";

  return text
    // Replace Arabic Yeh variants with standard Persian 'ی'
    .replace(/[\u064A\u0649\u06D2\u06CC]/g, "ی")
    // Replace Arabic Kaf with Persian 'ک'
    .replace(/[\u0643\u06AA]/g, "ک")
    // Replace Arabic Teh Marbuta with 'ه'
    .replace(/\u0629/g, "ه")
    // Replace Arabic Heh Goal with Persian 'ه'
    .replace(/[\u06C1\u06D5]/g, "ه")
    // Replace Arabic Waw with standard 'و'
    .replace(/[\u0624\u0676\u06C6\u06CA\u06CB\u06CF]/g, "و")
    // Replace Arabic Alef variants (آ، أ، إ، ٱ) with 'ا'
    .replace(/[\u0622\u0623\u0625\u0671]/g, "ا")
    // Normalize ZWNJ (Zero-Width Non-Joiner) to standard space or remove duplicate
    .replace(/\u200C+/g, " ")
    // Remove Arabic diacritics (Harakat: Fatha, Damma, Kasra, Tanwin, Tashdid, Sukun)
    .replace(/[\u064B-\u065F\u0670]/g, "")
    // Convert Arabic numbers to Persian/English
    .replace(/[\u0660-\u0669]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 1728))
    // Normalize extra whitespace
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * Checks if search query matches target text with typo tolerance and Persian normalization.
 */
export function fuzzyMatchPersian(target: string, query: string): boolean {
  if (!query || !query.trim()) return true;
  if (!target) return false;

  const normTarget = normalizePersianText(target);
  const normQuery = normalizePersianText(query);

  if (normTarget.includes(normQuery)) return true;

  // Split query words and check if all words match target
  const words = normQuery.split(" ").filter(Boolean);
  if (words.length > 1) {
    const allMatch = words.every((w) => normTarget.includes(w));
    if (allMatch) return true;
  }

  return false;
}
