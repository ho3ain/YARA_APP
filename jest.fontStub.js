/**
 * Jest stub for the project's bundled font binaries (jest.config.js maps
 * only `assets/fonts/*.ttf|.otf` here). Font loading is mocked in tests;
 * the stub just satisfies the require() and records which file it served.
 */
module.exports = { __jestFontStub: true };
