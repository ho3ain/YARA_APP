import { Linking } from "react-native";
import { getJalaliMonthLabel, isoDateToCalendarDate } from "@/src/shared/calendar/jalaliDate";
import { toPersianDigits } from "@/src/lib/settings/format";

/**
 * How an article body is turned into something this app can render safely.
 *
 * The backend stores the editorial body as **plain text** (`ContentArticle.body` is a
 * `text` column with no format flag) — paragraph breaks are `\n\n`. So the default path
 * is: split on blank lines, render each as an RTL paragraph, and change nothing else.
 *
 * But an editor pasting from a document can leave markup in that text, and a reader's
 * device must never be the place where untrusted HTML is decided about. Therefore, if —
 * and only if — the body really looks like HTML, it is *parsed into blocks* and rendered
 * as native elements. There is no WebView anywhere, no `dangerouslySetInnerHTML`, and no
 * "strip tags and hope": tags outside the allowlist are dropped while their text is kept,
 * attributes are dropped except the few that carry meaning, and a link survives only with
 * an http(s) host it can be shown as.
 *
 * The result is a data structure, so the component layer decides how a heading looks; the
 * model never returns markup to be rendered by someone else.
 */

export type ContentInline =
  | { text: string; bold?: boolean; italic?: boolean }
  | { text: string; href: string };

export type ContentBlock =
  | { type: "paragraph"; runs: ContentInline[] }
  | { type: "heading"; level: 2 | 3 | 4; runs: ContentInline[] }
  | { type: "list"; ordered: boolean; items: ContentInline[][] }
  | { type: "quote"; runs: ContentInline[] };

const TAG_SPLIT = /<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9]*)([^>]*)>/g;
/** Everything a body may legally express, and nothing else. */
const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "div",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "a",
  "h1",
  "h2",
  "h3",
  "h4",
  "ul",
  "ol",
  "li",
  "blockquote",
]);
/** Never rendered, and their contents are dropped with them: no scripts, no styles, no embeds. */
const DROPPED_WITH_CONTENT = new Set(["script", "style", "iframe", "object", "embed", "noscript", "svg", "img"]);

export function looksLikeHtml(text: string): boolean {
  return /<\s*\/?\s*[a-zA-Z][a-zA-Z0-9]*[^>]*>/.test(text);
}

function isSafeExternalHref(href: string | undefined | null): href is string {
  if (typeof href !== "string") return false;
  const trimmed = href.trim();
  if (trimmed.length === 0) return false;
  // `URL` is not always present in every RN/Jest environment, and a health article must
  // still refuse a `javascript:` href when it is not: so the scheme is checked by hand
  // first and the parse is only a refinement.
  if (!/^https?:\/\//i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Open a source link, and only a real http(s) link.
 *
 * Returns false when it refused, so the caller can show the citation as text instead of
 * offering a tap that goes nowhere or opens something the app never approved.
 */
export async function openExternalContentUrl(href: string): Promise<boolean> {
  if (!isSafeExternalHref(href)) return false;
  try {
    const canOpen = await Linking.canOpenURL(href);
    if (!canOpen) return false;
    await Linking.openURL(href);
    return true;
  } catch {
    // A device with no browser configured is not an app error; the citation stays on screen.
    return false;
  }
}

export function isSafeExternalContentHref(href: string | undefined | null): boolean {
  return isSafeExternalHref(href);
}

function decodeEntities(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

function hrefFromAttributes(attrs: string): string | null {
  const match = /\bhref\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs);
  const raw = match?.[2] ?? match?.[3] ?? match?.[4] ?? null;
  if (raw == null) return null;
  const decoded = decodeEntities(raw);
  return isSafeExternalHref(decoded) ? decoded : null;
}

type Frame =
  | { kind: "block"; tag: string; level?: 2 | 3 | 4 }
  | { kind: "list"; ordered: boolean }
  | { kind: "item" }
  | { kind: "mark"; bold: boolean; italic: boolean; href: string | null };

/**
 * Parse an allowlisted subset of HTML into blocks.
 *
 * Deliberately a hand-rolled scanner rather than a dependency: it only has to survive a
 * paste from an editor, and it must fail *closed* — an unknown tag contributes its text,
 * an unknown attribute contributes nothing, and an unbalanced tag is simply ignored.
 */
export function parseContentHtml(html: string): ContentBlock[] {
  const blocks: ContentBlock[] = [];
  let currentRuns: ContentInline[] = [];
  let currentType: ContentBlock["type"] = "paragraph";
  let currentLevel: 2 | 3 | 4 = 2;
  let listBuffer: { ordered: boolean; items: ContentInline[][] } | null = null;
  let itemBuffer: ContentInline[] | null = null;

  const stack: Frame[] = [];
  const topMark = () => [...stack].reverse().find((frame) => frame.kind === "mark");

  const pushRun = (text: string) => {
    if (text.length === 0) return;
    const mark = topMark();
    const run: ContentInline =
      mark?.kind === "mark" && mark.href
        ? { text, href: mark.href }
        : {
            text,
            ...(mark?.kind === "mark" && mark.bold ? { bold: true } : {}),
            ...(mark?.kind === "mark" && mark.italic ? { italic: true } : {}),
          };
    const target = itemBuffer ?? currentRuns;
    const previous = target[target.length - 1];
    // Merge neighbours that carry the same marks, so `<b>a</b><b>b</b>` is one run.
    if (previous && !("href" in previous) && sameRunShape(previous, run)) {
      target[target.length - 1] = { ...previous, text: previous.text + run.text };
      return;
    }
    target.push(run);
  };

  const flushParagraph = () => {
    if (currentRuns.some((run) => run.text.trim().length > 0)) {
      const runs = currentRuns;
      if (currentType === "heading") {
        blocks.push({ type: "heading", level: currentLevel, runs });
      } else if (currentType === "quote") {
        blocks.push({ type: "quote", runs });
      } else {
        blocks.push({ type: "paragraph", runs });
      }
    }
    currentRuns = [];
    currentType = "paragraph";
  };

  const flushListItem = () => {
    if (!itemBuffer) return;
    if (itemBuffer.some((run) => run.text.trim().length > 0)) {
      (listBuffer?.items ?? []).push(itemBuffer);
    }
    itemBuffer = null;
  };

  const closeList = () => {
    flushListItem();
    if (listBuffer && listBuffer.items.length > 0) {
      blocks.push({ type: "list", ordered: listBuffer.ordered, items: listBuffer.items });
    }
    listBuffer = null;
  };

  let cursor = 0;
  TAG_SPLIT.lastIndex = 0;
  let match: RegExpExecArray | null;
  /**
   * Depth inside an element whose *contents* are dropped (`script`, `iframe`, …). While it
   * is above zero, text is swallowed rather than unwrapped — that is the whole difference
   * between "strip tags" (which would leave `alert(1)` as readable prose) and a sanitizer.
   */
  let droppedDepth = 0;
  while ((match = TAG_SPLIT.exec(html)) !== null) {
    const rawText = html.slice(cursor, match.index);
    cursor = TAG_SPLIT.lastIndex;

    const tagName = (match[2] ?? "").toLowerCase();
    const closing = match[1] === "/";
    const attrs = match[3] ?? "";
    const isDroppedTag = DROPPED_WITH_CONTENT.has(tagName);
    const insideDropped = droppedDepth > 0;

    // The text before this tag belongs to the surrounding content — unless we are inside a
    // dropped element, or this is the closing tag of one (then it is that element's guts).
    if (!insideDropped && !(isDroppedTag && closing)) pushRun(decodeEntities(rawText));

    if (isDroppedTag) {
      droppedDepth = Math.max(0, droppedDepth + (closing ? -1 : 1));
      continue;
    }
    if (insideDropped) continue;

    if (!ALLOWED_TAGS.has(tagName)) {
      // Unknown tag: its text was already pushed above, so the effect is unwrapping — the
      // reader keeps the sentence and loses whatever styling was attached to it.
      continue;
    }

    if (tagName === "br") {
      pushRun("\n");
      continue;
    }

    if (closing) {
      switch (tagName) {
        case "p":
        case "div":
        case "blockquote":
        case "h1":
        case "h2":
        case "h3":
        case "h4":
          // Flush first, then reset: closing `</h2>` must not turn the heading it just
          // ended into an ordinary paragraph because the flag was cleared too early.
          flushParagraph();
          currentType = "paragraph";
          break;
        case "li":
          flushListItem();
          break;
        case "ul":
        case "ol":
          closeList();
          break;
        case "strong":
        case "b":
        case "em":
        case "i":
        case "u":
        case "a":
          for (let i = stack.length - 1; i >= 0; i -= 1) {
            if (stack[i]?.kind === "mark") {
              stack.splice(i, 1);
              break;
            }
          }
          break;
      }
      continue;
    }

    switch (tagName) {
      case "p":
      case "div":
        flushParagraph();
        break;
      case "blockquote":
        flushParagraph();
        currentType = "quote";
        break;
      case "h1":
        flushParagraph();
        currentType = "heading";
        currentLevel = 2;
        break;
      case "h2":
        flushParagraph();
        currentType = "heading";
        currentLevel = 2;
        break;
      case "h3":
        flushParagraph();
        currentType = "heading";
        currentLevel = 3;
        break;
      case "h4":
        flushParagraph();
        currentType = "heading";
        currentLevel = 4;
        break;
      case "ul":
      case "ol":
        flushParagraph();
        closeList();
        listBuffer = { ordered: tagName === "ol", items: [] };
        break;
      case "li":
        flushListItem();
        itemBuffer = [];
        break;
      case "strong":
      case "b":
        stack.push({ kind: "mark", bold: true, italic: false, href: null });
        break;
      case "em":
      case "i":
      case "u":
        stack.push({ kind: "mark", bold: false, italic: true, href: null });
        break;
      case "a":
        stack.push({ kind: "mark", bold: false, italic: false, href: hrefFromAttributes(attrs) });
        break;
    }
  }

  pushRun(decodeEntities(html.slice(cursor)));
  flushListItem();
  flushParagraph();
  closeList();

  return blocks;
}

function sameRunShape(a: ContentInline, b: ContentInline): boolean {
  const aLink = "href" in a;
  const bLink = "href" in b;
  if (aLink !== bLink) return false;
  if (aLink && bLink) return a.href === b.href;
  const aBold = "bold" in a ? Boolean(a.bold) : false;
  const bBold = "bold" in b ? Boolean(b.bold) : false;
  const aItalic = "italic" in a ? Boolean(a.italic) : false;
  const bItalic = "italic" in b ? Boolean(b.italic) : false;
  return aBold === bBold && aItalic === bItalic;
}

export interface ContentParagraph {
  text: string;
  /** A single-line run the editor meant as a heading (`۲. عنوان` style lines stay text). */
  isHeading: boolean;
}

/**
 * Plain-text rendering: paragraphs on blank lines, nothing invented.
 *
 * A body of one paragraph stays one paragraph. Empty lines are dropped rather than turned
 * into vertical filler, because the article screen is read on a phone and the app has no
 * business adding space the editor did not write.
 */
export function splitContentParagraphs(body: string | null | undefined): ContentParagraph[] {
  if (typeof body !== "string") return [];
  return body
    .split(/\n\s*\n+/)
    .map((chunk) => chunk.replace(/\r\n/g, "\n").trim())
    .filter((chunk) => chunk.length > 0)
    .map((chunk) => ({
      text: chunk,
      isHeading: chunk.length <= 70 && !/[.!?۔،]$/.test(chunk) && !/^\d/.test(chunk),
    }));
}

/**
 * The one entry point the article screen uses.
 *
 * The decision "is this HTML or prose" is made here, once, and the screen only ever
 * renders native blocks — never a markup string — whichever way the body came.
 */
export function toContentBlocks(body: string | null | undefined): ContentBlock[] {
  if (typeof body !== "string" || body.trim().length === 0) return [];
  if (!looksLikeHtml(body)) {
    return splitContentParagraphs(body).map((paragraph) =>
      paragraph.isHeading
        ? { type: "heading" as const, level: 2 as const, runs: [{ text: paragraph.text }] }
        : { type: "paragraph" as const, runs: [{ text: paragraph.text }] },
    );
  }
  return parseContentHtml(body);
}

// --------------------------------------------------------------- presentation

const PERSIAN_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

/** `2026-09-06T...` → `۱۵ شهریور ۱۴۰۵`, using the app's own calendar helpers. */
export function formatPersianDate(iso: string | null | undefined): string | null {
  if (typeof iso !== "string" || iso.length === 0) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const jalali = isoDateToCalendarDate(iso.slice(0, 10));
  if (!jalali) return null;
  // The shared calendar owns the month names; the local list is only a guard for a build
  // where the constant is trimmed, and it is checked for emptiness because the helper
  // answers `""` rather than null when a month is out of range.
  const monthLabel = getJalaliMonthLabel(jalali.month) || PERSIAN_MONTHS[jalali.month - 1];
  if (!monthLabel) return null;
  return `${toPersianDigits(jalali.day)} ${monthLabel} ${toPersianDigits(jalali.year)}`;
}

/** Minutes, phrased the way a person reads about reading. */
export function formatReadingMinutes(minutes: number | null | undefined): string | null {
  if (typeof minutes !== "number" || !Number.isFinite(minutes) || minutes <= 0) return null;
  const rounded = Math.max(1, Math.round(minutes));
  return `${toPersianDigits(rounded)} دقیقه خواندن`;
}

/** How far through the article the reader has scrolled, clamped for the read signal. */
export function scrollProgress(contentHeight: number, offsetY: number, viewportHeight: number): number {
  if (!Number.isFinite(contentHeight) || contentHeight <= 0) return 0;
  const readable = contentHeight - viewportHeight;
  if (readable <= 0) return 1;
  const ratio = offsetY / readable;
  if (!Number.isFinite(ratio)) return 0;
  return Math.min(1, Math.max(0, ratio));
}

/** Debug-only: which branch the body took, so a formatting surprise is explainable. */
export function contentBodyShape(body: string | null | undefined): "empty" | "plain" | "html" {
  if (typeof body !== "string" || body.trim().length === 0) return "empty";
  return looksLikeHtml(body) ? "html" : "plain";
}
