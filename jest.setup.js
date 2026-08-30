/* Jest global setup — keep minimal; jest-expo mocks RN internals. */
// Silence the noisy axios console.log in apiClient during tests.
// (kept intentionally light — no heavy polyfills needed for the tested
//  units: stores, pure engines, and screen renders.)
