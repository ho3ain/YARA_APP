// The module imports AsyncStorage at top level — stub the native module for
// the pure-logic tests (the known jest pattern for native-backed imports).
import {
  pushRecentSearch,
  RECENT_SEARCHES_LIMIT,
} from "./recentSearches";
import { STORAGE_KEYS } from "./keys";

jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined) },
}));

/** §24/A — pure list logic: dedupe (most-recent wins), trim, cap. */
describe("pushRecentSearch (§24/A)", () => {
  it("adds the newest term first", () => {
    expect(pushRecentSearch(["قدیمی", "تر"], "تازه")).toEqual(["تازه", "قدیمی", "تر"]);
  });

  it("trims and drops empty terms", () => {
    expect(pushRecentSearch(["الف"], "   ")).toEqual(["الف"]);
    expect(pushRecentSearch(["الف"], "  فشار خون  ")).toEqual(["فشار خون", "الف"]);
  });

  it("moves a repeat to the front instead of duplicating it", () => {
    const next = pushRecentSearch(["الف", "ب", "ج"], "ب");
    expect(next).toEqual(["ب", "الف", "ج"]);
  });

  it("caps the list", () => {
    let list: string[] = [];
    for (let i = 0; i < RECENT_SEARCHES_LIMIT + 3; i++) {
      list = pushRecentSearch(list, `عبارت ${i}`);
    }
    expect(list).toHaveLength(RECENT_SEARCHES_LIMIT);
    expect(list[0]).toBe(`عبارت ${RECENT_SEARCHES_LIMIT + 2}`);
  });
});
