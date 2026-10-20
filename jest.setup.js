/* Jest global setup — keep minimal; jest-expo mocks RN internals. */
// Silence the noisy axios console.log in apiClient during tests.
// (kept intentionally light — no heavy polyfills needed for the tested
//  units: stores, pure engines, and screen renders.)

// P2-15 — the canonical Sheet now hosts a GestureDetector; gesture-handler's
// official jest setup mocks the native module so render tests can mount it.
require("react-native-gesture-handler/jestSetup");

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
