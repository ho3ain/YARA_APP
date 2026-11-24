/* Jest global setup — keep minimal; jest-expo mocks RN internals. */
// Silence the noisy axios console.log in apiClient during tests.
// (kept intentionally light — no heavy polyfills needed for the tested
//  units: stores, pure engines, and screen renders.)

// P2-15 — the canonical Sheet now hosts a GestureDetector; gesture-handler's
// official jest setup mocks the native module so render tests can mount it.
require("react-native-gesture-handler/jestSetup");

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

// TanStack Query arms long GC/stale timers even for test-only clients that
// keep the library defaults. In Node those referenced timers can hold a Jest
// worker open for five minutes after its assertions finish. Unref only
// TanStack's timers: they still fire while Jest is running, but they do not
// keep the worker process alive at shutdown. Wrapper functions deliberately
// call the globals at invocation time so Jest fake timers remain effective.
const { timeoutManager } = require("@tanstack/react-query");
const unrefTimer = (timer) => {
  if (timer && typeof timer.unref === "function") timer.unref();
  return timer;
};
timeoutManager.setTimeoutProvider({
  setTimeout: (callback, delay) => unrefTimer(setTimeout(callback, delay)),
  clearTimeout: (timer) => clearTimeout(timer),
  setInterval: (callback, delay) => unrefTimer(setInterval(callback, delay)),
  clearInterval: (timer) => clearInterval(timer),
});

// P2-11 — Reanimated under Jest: jest-expo + the worklets resolver
// (jest.config.js `resolver`) run Reanimated 4 with its jest-safe worklets
// implementation; setUpTests registers the animated matchers. Animations
// become timer-driven, so behavioral tests exercise component logic without
// a UI thread. (The old `react-native-reanimated/mock` module-mock is NOT
// compatible with Reanimated 4 — it crashes on NativeWorklets.)
require("react-native-reanimated").setUpTests();

// Raw-text guard — Fabric parity for Jest (regression net for the
// IntroScreen startup crash, 2026-10-25).
//
// On device (Fabric), a string/number rendered outside a <Text> ancestor
// logs "Text strings must be rendered within a <Text> component" and shows
// the red box. Jest's react-test-renderer does NOT enforce that rule, so
// render tests stayed green while the first screen crashed on a real phone:
// same-line spaces before a closing tag (`<El/>        </View>`) are emitted
// by JSX as a literal "        " child of the <View>.
//
// This guard wraps the JSX runtime: whenever an element of a known RN host
// component (View, Pressable, ScrollView, ...) is created with a non-empty
// string or a number in `children`, the violation is recorded with its
// creation stack, and the running test fails in afterEach. Only violations
// created from app source under /src/ (excluding test files, which may
// deliberately probe the rule) fail the suite; library internals are ignored.
// React itself drops "" children entirely, so empty strings are not flagged.
try {
  // The host set is resolved LAZILY on first JSX creation, never at setup:
  // requiring react-native here would eagerly load real RN modules before
  // a test file's hoisted jest.mock() registrations run, which silently
  // disables deep-path mocks (e.g. 'react-native/Libraries/Linking/Linking'
  // in supportScreen.test.tsx) because Jest serves the already-loaded real
  // module instead of the mock.
  let hostComponents = null;
  const getHostComponents = () => {
    if (hostComponents) return hostComponents;
    const RN = require("react-native");
    hostComponents = new Set(
      [
        RN.View,
        RN.ScrollView,
        RN.Pressable,
        RN.TouchableOpacity,
        RN.TouchableHighlight,
        RN.TouchableWithoutFeedback,
        RN.FlatList,
        RN.SectionList,
        RN.VirtualizedList,
        RN.Modal,
        RN.Image,
        RN.ImageBackground,
        RN.KeyboardAvoidingView,
        RN.TextInput,
        RN.Animated && RN.Animated.View,
        RN.Animated && RN.Animated.ScrollView,
      ].filter(Boolean),
    );
    return hostComponents;
  };

  let rawTextViolations = [];

  const flattenChildren = (children, out) => {
    if (Array.isArray(children)) children.forEach((c) => flattenChildren(c, out));
    else out.push(children);
    return out;
  };

  // First stack frame outside this setup file = where the element was created.
  const creatorFrameOf = (stack) => {
    const lines = String(stack || "").split("\n");
    return lines.find((l) => l.includes("at ") && !l.includes("jest.setup")) || "";
  };
  const isAppSourceFrame = (frame) =>
    frame.includes("/src/") &&
    !/\.test\.[tj]sx?/.test(frame) &&
    !frame.includes("/__tests__/");

  const inspectJsxChildren = (type, config) => {
    try {
      if (!config || !getHostComponents().has(type)) return;
      const children = flattenChildren(config.children, []);
      for (const child of children) {
        const isRawText =
          (typeof child === "string" && child !== "") || typeof child === "number";
        if (!isRawText) continue;
        const frame = creatorFrameOf(new Error().stack);
        if (!isAppSourceFrame(frame)) continue;
        rawTextViolations.push({
          host: (type && (type.displayName || type.name)) || String(type),
          text: String(child).slice(0, 60),
          frame: frame.trim(),
        });
      }
    } catch {
      // The guard must never break a render it is only observing.
    }
  };

  const patchJsxRuntime = (mod, names) => {
    for (const name of names) {
      const original = mod[name];
      if (typeof original !== "function") continue;
      mod[name] = function patchedJsx(type, config, ...rest) {
        inspectJsxChildren(type, config);
        return original.call(this, type, config, ...rest);
      };
    }
  };
  patchJsxRuntime(require("react/jsx-runtime"), ["jsx", "jsxs"]);
  try {
    patchJsxRuntime(require("react/jsx-dev-runtime"), ["jsxDEV"]);
  } catch {}

  if (typeof beforeEach === "function" && typeof afterEach === "function") {
    beforeEach(() => {
      rawTextViolations = [];
    });
    afterEach(() => {
      if (rawTextViolations.length === 0) return;
      const details = rawTextViolations
        .map((v) => `  <${v.host}> received raw text child ${JSON.stringify(v.text)} — created ${v.frame}`)
        .join("\n");
      rawTextViolations = [];
      throw new Error(
        "Raw text outside <Text>: on device this is the Fabric error " +
          '\"Text strings must be rendered within a <Text> component\".\n' +
          details,
      );
    });
  }
} catch {}
