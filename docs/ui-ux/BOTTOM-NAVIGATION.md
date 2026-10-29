# Bottom Navigation — one bar, one standard (2026-10-29)

The bottom navigation is now a single component, `src/navigation/MainTabBar.tsx`, rendered by the tab navigator for every top-level screen. Nothing above it can change its dimensions.

## 1. The original cause of the variable height (root cause, not a workaround)

`BottomTabsNavigator` used to configure the library's default bar inline:

```ts
height: Platform.OS === "ios" ? 88 : 64,
paddingBottom: Platform.OS === "ios" ? 28 : 10,
```

Two defects in three lines:

1. **The safe-area inset was baked into the content height on one platform and added on top of it on the other.** iOS got `88` *including* the home-indicator area, Android got `64` *plus* whatever the device reported — so the same screen was a different height depending on device and platform.
2. **The numbers lived in each screen's `screenOptions`.** Any screen that touched `options` could (and did) restyle the bar, which is why it looked different per screen.

There was no `useBottomTabBarHeight` consumer anywhere, and no screen rendered its own bar: the defect was entirely in that configuration, not in the screens.

## 2. What replaced it

| Concern | Owner now |
|---|---|
| Content height | `theme.layout.tabBar.height` = **64**, never device-aware |
| Safe area | `insets.bottom` from the navigator, **added on top** of the 64 and applied as `paddingBottom`; total reserved space = `64 + inset` |
| Background / divider | `background.surface` + 1pt `border.secondary` top border (`theme.borders.thin`) |
| Icon | `AppIcon` (lucide) at `TAB_ICON_SIZE = 22`, one glyph per destination in **both** states |
| Label | `captionSm` (11/16) at weight **medium**, one line, centred |
| Icon→label gap | 3pt |
| Active state | brand teal (`action.primary`) on icon **and** label; no pill, no container, no geometry change |
| Inactive state | `text.tertiary` |
| Distribution | `flex: 1` per item, `MAIN_TAB_BAR_DIRECTION` mirrors for RTL, `paddingHorizontal: 8` |
| Badge | unread count on the home destination, Persian numerals, on the destination (not the icon) so it survives the wordmark |
| Keyboard | the bar hides by **translating out** (150ms) instead of resizing — the space the navigator reserves never changes, so content above cannot reflow |

The declaration of destinations stays in `src/navigation/mainTabs.ts` (one source of truth for routes, labels, icons and order). The icons moved from the Ionicons filled/outline pair to lucide, because the filled variant changed the icon's optical geometry on every tab press.

## 3. Home destination: the YARA wordmark

`MAIN_TABS[0]` (`امروز`) now sets `wordmark: true`, so the bar renders `YaraWordmark` — «یارا» in Estedad — instead of the calendar icon plus «امروز».

**Honest limitation:** this repository has no YARA logo file. `assets/images/icon.png` is the legacy **«Salamat Coach»** mark (dark red, a different product) and the panel's `logo512.png` is the untouched Create-React-App atom. Shipping either would have put a foreign or placeholder mark in the navigation, and drawing a new symbol would have invented branding. The wordmark is therefore typographic, in the app's own font — and it is isolated in `src/components/brand/YaraWordmark.tsx`, so replacing the body of that one component with the real artwork is the whole migration.

The destination keeps the name «امروز» for assistive tech (`accessibilityLabel`), deep links and dev menus; only the surface changed.

## 4. Popup fixed: the sheet was anchoring to the top

The «چه چیزی را اضافه می‌کنید؟» sheet rendered at the **top** of the screen. Cause: `Sheet`'s bottom-anchoring container used

```ts
flexEnd: { justifyContent: "flex-end" }
```

with no `flex: 1`. Without it the container takes its content's height, `justify-content` has no free space to distribute, and the sheet sits at the top of the modal. Fixed in the canonical component, so every sheet in the app (options, pickers, confirmations) is anchored to the bottom again — one fix, all consumers.

## 5. Today's week strip

- **The swipe now commits.** Two causes: the vertical fail window was ±12pt (a real thumb swipe almost always drifts more, so the pan was cancelled and the strip looked like it bounced back), and the release always ran the settle animation — the outgoing content sprang home *across* the incoming page. Now: activation ±10pt, vertical tolerance ±28pt, commit at 40pt **or** 300pt/s, and on commit the pager resets with `duration: 0` (the parent re-renders the new week instantly) so nothing travels back.
- **«رفتن به امروز» moved below the strip** — it is a footer of the week, followed by the single hairline that closes today's frame. Locked by a document-order test.
- Day cells keep `radius.lg`; the arrows stay removed, with `accessibilityActions` preserving previous/next for screen readers.

## 6. Verification

- `npx tsc --noEmit` → **0 errors**
- `npx eslint --quiet` on every changed file → **0 errors** (the 8 `Sheet.tsx` diagnostics and the 5 `*RecipientScreen` ones are pre-existing at `326892a`, confirmed by stashing)
- `npm run lint:ui` → **1 violation, pre-existing** (`medicationManagementShared.tsx:199`, other screen)
- `npx jest --silent` → **161/161 suites, 1422/1422 tests**
- New `src/navigation/MainTabBar.test.tsx` locks: four destinations in declared order; height = 64 with **no** inset and 64+34 **with** a 34pt inset (inset never baked in); only the router-active destination is `selected`; wordmark replaces «امروز» on the surface while the a11y label keeps it; one 22pt icon size.
- `bottomTabsNavigator.test.tsx` updated: the bar's order is now compared on what it *renders* (wordmark for home, labels for the rest) and the badge is asserted in Persian numerals plus its accessible label. These assert the same product rules; none were weakened.

Not executed (cannot be, from here): a real-device pass at multiple insets/sizes and a screenshot comparison across screens.
