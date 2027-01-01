## Unreleased

### Bug Fixes

* Treat `foreignObject` as an HTML integration point in any letter case, matching browsers and preserving mixed-case source names.
* Close open SVG and MathML elements when an HTML breakout start tag such as `img`, `br` or `p` is encountered inside foreign content in HTML mode, matching browsers. Integration points keep parsing their children as HTML.
* Match HTML tag names regardless of letter case, also without `lowerCaseTags`. `</TITLE>` closes `<title>`, `<BR>` is a void element and `<LI>` ends an open `<li>`. The tree keeps the source spelling and XML stays case-sensitive.

## 1.0.1 (2026-12-29)

### Bug Fixes

* Close self-closing HTML integration points (`title`, `desc`, `foreignObject`, `mi`, `mo`, `mn`, `ms`, `mtext`, `annotation-xml`) inside SVG and MathML in HTML mode, matching browsers and keeping the enclosing element in foreign content.
* Include the closing `>` in source locations when an end tag has trailing whitespace, so the next element starts at the correct position.

## 1.0.0 (2026-12-23)

* No changes since 1.0.0-rc.1.

## 1.0.0-rc.1 (2026-12-21)

### Breaking Changes

* The package now parses complete strings directly with no runtime dependencies. Import the named `parser` from the package root. The old `dist/` paths and custom `Tokenizer` hook are no longer supported. See [migration notes](readme.md#migrating-from-013).
* In HTML mode, mixed-case SVG and MathML roots establish foreign content. CDATA directly inside an integration point such as `<mi>` or `<foreignObject>` now stays text with markers. In ordinary HTML content the comment ends at the first `>`, exposing subsequent markup. Unclosed sections in foreign content or with `recognizeCDATA` run to EOF as text.
* Keep `<button>` inside a customizable `<select>` ([#408](https://github.com/posthtml/posthtml/issues/408)). An input closes the enclosing select, a nested select only ends the open one, and options, groups and separators close preceding items. Close adjacent table cells and sections, and end paragraphs before list items and additional block elements. XML keeps its nesting.
* Discard incomplete tag fragments at EOF. Preserve source positions on implied closures and handle directives after end tags with extra data.

### Development

* Ship JavaScript and standalone declarations directly. Verify the production tarball on every supported Node.js runtime and run [differential fuzzing](bench/README.md#differential-fuzzing) against the published 0.13.2 reference.
* On the [20-page htmlnano benchmark](bench/results/2026-12-15-htmlnano.md), the initial prototype built the same trees as 0.13.2 in 111.40 ms instead of 205.23 ms (1.84× as fast). Both minification profiles produced byte-identical output for every page. HTML-only minification took 5.95% less time; the full `max` preset showed no consistent speedup.

## 0.13.2 (2026-12-13)

### Bug Fixes

* Mark `<plaintext>` in HTML mode outside SVG/MathML with `plaintext: true`. Everything up to the end of the source is the element's text content, including text that looks like an end tag. `posthtml-render` 3.1.2 uses the flag to reproduce the source instead of appending `</plaintext>` and other closing tags. Trees from earlier parsers have no flag and keep their behavior.

## 0.13.1 (2026-12-03)

### Bug Fixes

* Keep `<![CDATA[...]]>` markers inside SVG in HTML mode. With htmlparser2 12 the markers were dropped, so `<svg><style><![CDATA[a{}]]></style></svg>` rendered as `<svg><style>a{}</style></svg>` and CDATA in SVG `<text>` lost its wrapper. CDATA outside foreign content is still a comment, and `xmlMode`/`recognizeCDATA` still expose plain text.

## 0.13.0 (2026-10-28)

### Breaking Changes

* Upgrade `htmlparser2` from version 9 to version 12.
* Require Node.js `^20.19.0 || >=22.12.0` for synchronous loading of the ESM-only backend.
* Require TypeScript 5.3 or later for the published type declarations.

### Compatibility

* Preserve HTML directives and custom declarations, including PHP instructions, with the updated parser callbacks.
* Preserve XML processing-instruction delimiters and verify native CommonJS/ESM loading and consumer types.
* Preserve source locations immediately after XML instructions and the `lowerCaseTags` option for SVG elements.

### Changed

* With `decodeEntities: true`, entities in `textarea` content are now decoded, consistent with other text content. Previously `htmlparser2` left them encoded in this case.

### Development

* Use the built-in Node.js test runner and assertions, with c8 for source coverage.
* Compile JavaScript, declarations, and source maps directly with TypeScript.
* Update ESLint to flat config and document contributing and releases in `.github`.
* Remove local Git hooks, commit-message linting, and changelog generation dependencies; maintain release notes by hand.
* Store coverage reports as GitHub Actions artifacts.
* Build and check on Node.js 24, then run the full test suite against an installed npm tarball on every supported runtime.
* Run the full check before publishing.

## <small>0.12.1 (2024-09-19)</small>

* build(deps-dev): bump braces from 3.0.2 to 3.0.3 ([5faad33](https://github.com/posthtml/posthtml-parser/commit/5faad33))
* build(deps-dev): bump vite from 4.5.0 to 5.0.12 ([3a9b449](https://github.com/posthtml/posthtml-parser/commit/3a9b449))
* build(deps-dev): bump vite from 5.0.12 to 5.2.8 ([b4a5619](https://github.com/posthtml/posthtml-parser/commit/b4a5619))
* build(deps): bump vite from 5.2.8 to 5.4.6 ([76ecd34](https://github.com/posthtml/posthtml-parser/commit/76ecd34))
* docs: update readme.md ([965792d](https://github.com/posthtml/posthtml-parser/commit/965792d))
* ci: update github workflow ([10aa89e](https://github.com/posthtml/posthtml-parser/commit/10aa89e))



## 0.12.0 (2023-10-25)

* 0.12.0 ([5a63bdd](https://github.com/posthtml/posthtml-parser/commit/5a63bdd))
* style: add prettier config ([40020ea](https://github.com/posthtml/posthtml-parser/commit/40020ea))
* style: after lint ([4a25b30](https://github.com/posthtml/posthtml-parser/commit/4a25b30))
* style: format ts ([18f3949](https://github.com/posthtml/posthtml-parser/commit/18f3949))
* style: format ts ([b98a3e0](https://github.com/posthtml/posthtml-parser/commit/b98a3e0))
* style: xo to eslint & updat edep dev & update husky ([016c1ec](https://github.com/posthtml/posthtml-parser/commit/016c1ec))
* perf: drop support old nodejs ([6284a1d](https://github.com/posthtml/posthtml-parser/commit/6284a1d))
* build: remove clinton ([1aca332](https://github.com/posthtml/posthtml-parser/commit/1aca332))
* build: remove clinton config ([33961ca](https://github.com/posthtml/posthtml-parser/commit/33961ca))
* build: remove unuset pkg ([6931aee](https://github.com/posthtml/posthtml-parser/commit/6931aee))
* test: migrate to vitest ([b41b243](https://github.com/posthtml/posthtml-parser/commit/b41b243))



## 0.11.0 (2022-02-25)

* 0.11.0 ([0db4129](https://github.com/posthtml/posthtml-parser/commit/0db4129))
* build: update deps ([d1cdcc6](https://github.com/posthtml/posthtml-parser/commit/d1cdcc6))
* test: add tests for `recognizeNoValueAttribute` option ([a2a2aa3](https://github.com/posthtml/posthtml-parser/commit/a2a2aa3))
* docs: add description for `recognizeNoValueAttribute` option ([f9b165d](https://github.com/posthtml/posthtml-parser/commit/f9b165d))
* feat: add `recognizeNoValueAttribute` option for issue #75 ([b992f28](https://github.com/posthtml/posthtml-parser/commit/b992f28)), closes [#75](https://github.com/posthtml/posthtml-parser/issues/75)



## <small>0.10.2 (2022-01-17)</small>

* 0.10.2 ([8dffdba](https://github.com/posthtml/posthtml-parser/commit/8dffdba))
* Decrease package size ([20d81a8](https://github.com/posthtml/posthtml-parser/commit/20d81a8)), closes [#85](https://github.com/posthtml/posthtml-parser/issues/85)



## <small>0.10.1 (2021-08-30)</small>

* 0.10.1 ([c6fff56](https://github.com/posthtml/posthtml-parser/commit/c6fff56))
* Force in something that works ([fb96d68](https://github.com/posthtml/posthtml-parser/commit/fb96d68))
* Linting ([5166475](https://github.com/posthtml/posthtml-parser/commit/5166475))
* Try and record previous indicies and rewrite if needed ([667ccf6](https://github.com/posthtml/posthtml-parser/commit/667ccf6))
* Use isImplied ([4847a08](https://github.com/posthtml/posthtml-parser/commit/4847a08))
* Use patched version ([c9fde63](https://github.com/posthtml/posthtml-parser/commit/c9fde63))
* Use patched version ([1bd6633](https://github.com/posthtml/posthtml-parser/commit/1bd6633))
* Use release ([2c53321](https://github.com/posthtml/posthtml-parser/commit/2c53321))
* Use release ([4f00e5c](https://github.com/posthtml/posthtml-parser/commit/4f00e5c))
* Use updated patched version ([4184539](https://github.com/posthtml/posthtml-parser/commit/4184539))
* test: break test to demonstrate bug ([74c165c](https://github.com/posthtml/posthtml-parser/commit/74c165c))
* build(deps): bump path-parse from 1.0.6 to 1.0.7 ([4f4ab7e](https://github.com/posthtml/posthtml-parser/commit/4f4ab7e))
* docs: update import ([53bee3d](https://github.com/posthtml/posthtml-parser/commit/53bee3d))



## 0.10.0 (2021-07-28)

* 0.10.0 ([b569e1a](https://github.com/posthtml/posthtml-parser/commit/b569e1a))
* refactor: parse now export not default ([f8ae42d](https://github.com/posthtml/posthtml-parser/commit/f8ae42d))
* perf: resolve types ([9ed9bd0](https://github.com/posthtml/posthtml-parser/commit/9ed9bd0))



## <small>0.9.1 (2021-07-26)</small>

* 0.9.1 ([a03017e](https://github.com/posthtml/posthtml-parser/commit/a03017e))
* Update readme.md ([7081062](https://github.com/posthtml/posthtml-parser/commit/7081062))
* test: dom nest parsing issues #76 ([fdfe82e](https://github.com/posthtml/posthtml-parser/commit/fdfe82e)), closes [#76](https://github.com/posthtml/posthtml-parser/issues/76)
* test: remove only ([78b7fc7](https://github.com/posthtml/posthtml-parser/commit/78b7fc7))
* style: after prettier ([ccbfd69](https://github.com/posthtml/posthtml-parser/commit/ccbfd69))
* style: after prettier ([72f2092](https://github.com/posthtml/posthtml-parser/commit/72f2092))
* build: set object-curly-spacing always ([47dceb6](https://github.com/posthtml/posthtml-parser/commit/47dceb6))
* build(deps): bump handlebars from 4.7.6 to 4.7.7 ([e6bc6cd](https://github.com/posthtml/posthtml-parser/commit/e6bc6cd))
* build(deps): bump hosted-git-info from 2.8.8 to 2.8.9 ([2137591](https://github.com/posthtml/posthtml-parser/commit/2137591))
* build(deps): bump lodash from 4.17.20 to 4.17.21 ([e9b8d04](https://github.com/posthtml/posthtml-parser/commit/e9b8d04))
* build(deps): bump normalize-url from 4.5.0 to 4.5.1 ([9e0d1f9](https://github.com/posthtml/posthtml-parser/commit/9e0d1f9))
* perf: type for replace ([94ebb8d](https://github.com/posthtml/posthtml-parser/commit/94ebb8d))



## 0.9.0 (2021-05-11)

* 0.9.0 ([d725e83](https://github.com/posthtml/posthtml-parser/commit/d725e83))
* Add description to docs ([d61007b](https://github.com/posthtml/posthtml-parser/commit/d61007b))
* Move location tracker to a separate file and refactor into class ([7d6f76b](https://github.com/posthtml/posthtml-parser/commit/7d6f76b))
* feat: add optional support for source locations ([6faf50d](https://github.com/posthtml/posthtml-parser/commit/6faf50d))



## <small>0.8.5 (2021-05-06)</small>

* 0.8.5 ([14d353e](https://github.com/posthtml/posthtml-parser/commit/14d353e))
* perf: content two dimensional array ([8373816](https://github.com/posthtml/posthtml-parser/commit/8373816))



## <small>0.8.4 (2021-05-06)</small>

* 0.8.4 ([aaa0b3e](https://github.com/posthtml/posthtml-parser/commit/aaa0b3e))
* perf: attr value as number ([3d08ec5](https://github.com/posthtml/posthtml-parser/commit/3d08ec5))



## <small>0.8.3 (2021-05-06)</small>

* 0.8.3 ([80e07ca](https://github.com/posthtml/posthtml-parser/commit/80e07ca))
* perf: attr value as boolean ([d143dbb](https://github.com/posthtml/posthtml-parser/commit/d143dbb))



## <small>0.8.2 (2021-05-06)</small>

* 0.8.2 ([f57d7ed](https://github.com/posthtml/posthtml-parser/commit/f57d7ed))
* perf: type node text as number ([bf2fb73](https://github.com/posthtml/posthtml-parser/commit/bf2fb73))



## <small>0.8.1 (2021-05-05)</small>

* 0.8.1 ([67a337b](https://github.com/posthtml/posthtml-parser/commit/67a337b))
* ci: add node 16 ([58c6740](https://github.com/posthtml/posthtml-parser/commit/58c6740))
* perf: types content ([e9f59a2](https://github.com/posthtml/posthtml-parser/commit/e9f59a2))
* perf: types content ([87b2a82](https://github.com/posthtml/posthtml-parser/commit/87b2a82))



## 0.8.0 (2021-04-16)

* 0.8.0 ([9676edd](https://github.com/posthtml/posthtml-parser/commit/9676edd))
* ci: drop support for node 10 (found not to be working) ([585d552](https://github.com/posthtml/posthtml-parser/commit/585d552))
* build: add prepare script ([1dc46fc](https://github.com/posthtml/posthtml-parser/commit/1dc46fc))



## <small>0.7.2 (2021-04-12)</small>

* 0.7.2 ([7beaee9](https://github.com/posthtml/posthtml-parser/commit/7beaee9))
* fix: correctly parse text content after comments ([818e2f5](https://github.com/posthtml/posthtml-parser/commit/818e2f5))
* build(deps): bump y18n from 4.0.0 to 4.0.1 ([6b52ac1](https://github.com/posthtml/posthtml-parser/commit/6b52ac1))



## <small>0.7.1 (2021-02-15)</small>

* 0.7.1 ([86a7954](https://github.com/posthtml/posthtml-parser/commit/86a7954))
* perf: tag name type ([60ec0c1](https://github.com/posthtml/posthtml-parser/commit/60ec0c1))



## 0.7.0 (2021-02-09)

* 0.7.0 ([5887ed4](https://github.com/posthtml/posthtml-parser/commit/5887ed4))
* build: default build cjs ([41b7b25](https://github.com/posthtml/posthtml-parser/commit/41b7b25))
* build: not generate dts ([662f8d9](https://github.com/posthtml/posthtml-parser/commit/662f8d9))
* build: perf config for ts ([a3b5bc4](https://github.com/posthtml/posthtml-parser/commit/a3b5bc4))
* build: refactor builder/lint/test system ([baa7bcc](https://github.com/posthtml/posthtml-parser/commit/baa7bcc))
* build(deps): bump ini from 1.3.5 to 1.3.8 ([471a77f](https://github.com/posthtml/posthtml-parser/commit/471a77f))
* docs: default import description ([c824343](https://github.com/posthtml/posthtml-parser/commit/c824343))
* perf: export default declare ([eb63940](https://github.com/posthtml/posthtml-parser/commit/eb63940))
* perf: target to node 10 ([3f0a707](https://github.com/posthtml/posthtml-parser/commit/3f0a707))
* style: after update xo ([dc66abe](https://github.com/posthtml/posthtml-parser/commit/dc66abe))
* test: rewrite to typscript ([63a3415](https://github.com/posthtml/posthtml-parser/commit/63a3415))
* refactor: rewrite to typscript ([b1450a8](https://github.com/posthtml/posthtml-parser/commit/b1450a8))



## 0.6.0 (2020-11-13)

* 0.6.0 ([cf98487](https://github.com/posthtml/posthtml-parser/commit/cf98487))
* refactor: update htmlparser2 to version 5 ([58258b4](https://github.com/posthtml/posthtml-parser/commit/58258b4))



## <small>0.5.3 (2020-11-13)</small>

* 0.5.3 ([88475c2](https://github.com/posthtml/posthtml-parser/commit/88475c2))
* build: down grade xo is broken ([9631e7d](https://github.com/posthtml/posthtml-parser/commit/9631e7d))
* fix: downgrade htmlpareser2 to 3* version, issue #53 ([7353f6b](https://github.com/posthtml/posthtml-parser/commit/7353f6b)), closes [#53](https://github.com/posthtml/posthtml-parser/issues/53)



## <small>0.5.2 (2020-10-30)</small>

* 0.5.2 ([c8641cd](https://github.com/posthtml/posthtml-parser/commit/c8641cd))
* fix: converting html entity name, close #51 ([4a8be73](https://github.com/posthtml/posthtml-parser/commit/4a8be73)), closes [#51](https://github.com/posthtml/posthtml-parser/issues/51)
* test: converting html entity name, issue #51 ([6bd5975](https://github.com/posthtml/posthtml-parser/commit/6bd5975)), closes [#51](https://github.com/posthtml/posthtml-parser/issues/51)



## <small>0.5.1 (2020-10-27)</small>

* 0.5.1 ([b6b4a8b](https://github.com/posthtml/posthtml-parser/commit/b6b4a8b))
* style: 2 space, close issue #33 ([cdd7dbd](https://github.com/posthtml/posthtml-parser/commit/cdd7dbd)), closes [#33](https://github.com/posthtml/posthtml-parser/issues/33)
* style: after lint ([23dd2a0](https://github.com/posthtml/posthtml-parser/commit/23dd2a0))
* build: change eslint to xo ([5233a43](https://github.com/posthtml/posthtml-parser/commit/5233a43))
* build: change lint to eslint ([f6eef50](https://github.com/posthtml/posthtml-parser/commit/f6eef50))
* build: update bump version script ([7b7cfbf](https://github.com/posthtml/posthtml-parser/commit/7b7cfbf))
* build: update dep dev ([8601e40](https://github.com/posthtml/posthtml-parser/commit/8601e40))
* perf: concate with prev content string ([fe7ddb0](https://github.com/posthtml/posthtml-parser/commit/fe7ddb0))
* perf: downgrade code for old node ([b160b9d](https://github.com/posthtml/posthtml-parser/commit/b160b9d))
* perf: migrate to parser v5 ([c2349ad](https://github.com/posthtml/posthtml-parser/commit/c2349ad))
* ci: change nyc to c8 ([1638a07](https://github.com/posthtml/posthtml-parser/commit/1638a07))
* ci: forgot config for c8 ([ba45ba6](https://github.com/posthtml/posthtml-parser/commit/ba45ba6))
* ci: migrate to github action from travis ([05e3768](https://github.com/posthtml/posthtml-parser/commit/05e3768))
* test: contents are split with '<' in comment, issue #18 ([cbeb319](https://github.com/posthtml/posthtml-parser/commit/cbeb319)), closes [#18](https://github.com/posthtml/posthtml-parser/issues/18)
* test: contents are split with '<' in comment, issue #45 ([74169cd](https://github.com/posthtml/posthtml-parser/commit/74169cd)), closes [#45](https://github.com/posthtml/posthtml-parser/issues/45)
* fix: contents are split with '<' in comment, close #18, close #45 ([8e64082](https://github.com/posthtml/posthtml-parser/commit/8e64082)), closes [#18](https://github.com/posthtml/posthtml-parser/issues/18) [#45](https://github.com/posthtml/posthtml-parser/issues/45)
* refactor: migrate to es-next syntax ([d89bf85](https://github.com/posthtml/posthtml-parser/commit/d89bf85))
* docs: simple update ([0c10d9d](https://github.com/posthtml/posthtml-parser/commit/0c10d9d))



## 0.5.0 (2020-08-22)

* 0.5.0 ([be05a9f](https://github.com/posthtml/posthtml-parser/commit/be05a9f))
* build: forgot conventional-changelog-cli ([8ff437a](https://github.com/posthtml/posthtml-parser/commit/8ff437a))
* build: update changelog ([d0a07dc](https://github.com/posthtml/posthtml-parser/commit/d0a07dc))
* build: update dep dev ([f8efe55](https://github.com/posthtml/posthtml-parser/commit/f8efe55))
* build: update lint/build system ([54adc49](https://github.com/posthtml/posthtml-parser/commit/54adc49))
* build(deps): bump handlebars from 4.0.11 to 4.5.3 ([8773f14](https://github.com/posthtml/posthtml-parser/commit/8773f14))
* revert: incorrect changes ([0601fbd](https://github.com/posthtml/posthtml-parser/commit/0601fbd))
* style: lintstage lint update ([43398d5](https://github.com/posthtml/posthtml-parser/commit/43398d5))
* ci: drop old node support ([cf95d62](https://github.com/posthtml/posthtml-parser/commit/cf95d62))
* ci: drop support old node ([d415fb9](https://github.com/posthtml/posthtml-parser/commit/d415fb9))
* fix: incorrect merge defaultOptions, close #47 ([11ba7fb](https://github.com/posthtml/posthtml-parser/commit/11ba7fb)), closes [#47](https://github.com/posthtml/posthtml-parser/issues/47)
* test: update for, #41 ([3cfc5c6](https://github.com/posthtml/posthtml-parser/commit/3cfc5c6)), closes [#41](https://github.com/posthtml/posthtml-parser/issues/41)



## <small>0.4.2 (2019-11-08)</small>

* 0.4.2 ([f8a63ab](https://github.com/posthtml/posthtml-parser/commit/f8a63ab))
* fix: version pkg ([d531970](https://github.com/posthtml/posthtml-parser/commit/d531970))
* perf: remove objectAssign polyfill ([8083f07](https://github.com/posthtml/posthtml-parser/commit/8083f07))
* build: update depDev ([df66e8d](https://github.com/posthtml/posthtml-parser/commit/df66e8d))
* ci(.travis): update Node.js versions ([b6f4b50](https://github.com/posthtml/posthtml-parser/commit/b6f4b50))
* feat: introduce TypeScript definitions ([100adc1](https://github.com/posthtml/posthtml-parser/commit/100adc1))
* style: fix indent ([47cb744](https://github.com/posthtml/posthtml-parser/commit/47cb744))
* docs: update options ([e771ac6](https://github.com/posthtml/posthtml-parser/commit/e771ac6))



## <small>0.4.1 (2018-02-16)</small>

* remove isobject module ([49a0ee6](https://github.com/posthtml/posthtml-parser/commit/49a0ee6))
* v0.4.1 ([b8e5dff](https://github.com/posthtml/posthtml-parser/commit/b8e5dff))
* fix: improve readablity ([222aa79](https://github.com/posthtml/posthtml-parser/commit/222aa79))



## 0.4.0 (2018-01-23)

* build RegEx from RegEx.source ([4bc2807](https://github.com/posthtml/posthtml-parser/commit/4bc2807))
* fix code style ([01f8cad](https://github.com/posthtml/posthtml-parser/commit/01f8cad))
* lowercase and reassign 'name' var ([6f046c8](https://github.com/posthtml/posthtml-parser/commit/6f046c8))
* refactor directive parser ([f7d296c](https://github.com/posthtml/posthtml-parser/commit/f7d296c))
* split directive checking per condition ([1b800f7](https://github.com/posthtml/posthtml-parser/commit/1b800f7))
* v0.4.0 ([3bad693](https://github.com/posthtml/posthtml-parser/commit/3bad693))
* directive: add support for regular expression custom directive. ([9403660](https://github.com/posthtml/posthtml-parser/commit/9403660))



## <small>0.3.3 (2018-01-19)</small>

* v0.3.3 ([137aa45](https://github.com/posthtml/posthtml-parser/commit/137aa45))
* fix: icorrect concat directives ([b17f7c0](https://github.com/posthtml/posthtml-parser/commit/b17f7c0))



## <small>0.3.2 (2018-01-18)</small>

* 0.3.1 ([dd11797](https://github.com/posthtml/posthtml-parser/commit/dd11797))
* revert default value for option ([8b9e4ed](https://github.com/posthtml/posthtml-parser/commit/8b9e4ed))
* use `htmlparser2/lib/Parser` directly ([24c5e4e](https://github.com/posthtml/posthtml-parser/commit/24c5e4e))
* v0.3.2 ([21d117d](https://github.com/posthtml/posthtml-parser/commit/21d117d))
* test: fix test ([cad515c](https://github.com/posthtml/posthtml-parser/commit/cad515c))
* fix: incoming options not merge with default options ([8eaa928](https://github.com/posthtml/posthtml-parser/commit/8eaa928))



## <small>0.3.1 (2017-12-27)</small>

* fix: if directive in content ([5e1650a](https://github.com/posthtml/posthtml-parser/commit/5e1650a))
* fix: try fix for old node ([3086a08](https://github.com/posthtml/posthtml-parser/commit/3086a08))
* fix(index): parse obj in attrs, close #22 ([7e32484](https://github.com/posthtml/posthtml-parser/commit/7e32484)), closes [#22](https://github.com/posthtml/posthtml-parser/issues/22)
* revert(index): collect attrs ([7277faf](https://github.com/posthtml/posthtml-parser/commit/7277faf))
* style: fix lint error ([6d1a2d5](https://github.com/posthtml/posthtml-parser/commit/6d1a2d5))
* style(test): update title ([17b0c04](https://github.com/posthtml/posthtml-parser/commit/17b0c04))
* test: for custom process directive ([db31f89](https://github.com/posthtml/posthtml-parser/commit/db31f89))
* test: for directives and tag ([0b0f098](https://github.com/posthtml/posthtml-parser/commit/0b0f098))
* test: update test for custom directives ([25ba6d0](https://github.com/posthtml/posthtml-parser/commit/25ba6d0))
* test(test): add test for issue #11 ([aa8d0e3](https://github.com/posthtml/posthtml-parser/commit/aa8d0e3)), closes [#11](https://github.com/posthtml/posthtml-parser/issues/11)
* test(test): for issue #22 ([a44f4fe](https://github.com/posthtml/posthtml-parser/commit/a44f4fe)), closes [#22](https://github.com/posthtml/posthtml-parser/issues/22)
* chore: bump ([6abbc6d](https://github.com/posthtml/posthtml-parser/commit/6abbc6d))
* chore(index): update htmlparser2 ([b3e4c2d](https://github.com/posthtml/posthtml-parser/commit/b3e4c2d))
* chore(package): fix htmlparse2 version ([67edc28](https://github.com/posthtml/posthtml-parser/commit/67edc28))
* perf: for loop directives ([3d7ef5a](https://github.com/posthtml/posthtml-parser/commit/3d7ef5a))
* perf: forgot export default directives ([924cfca](https://github.com/posthtml/posthtml-parser/commit/924cfca))
* feat: parse directives according incoming options ([7e8e624](https://github.com/posthtml/posthtml-parser/commit/7e8e624))
* docs: desctiption for option directives ([12c0db9](https://github.com/posthtml/posthtml-parser/commit/12c0db9))



## <small>0.2.1 (2017-02-14)</small>

* Bump version to 0.2.1 ([00b41b0](https://github.com/posthtml/posthtml-parser/commit/00b41b0))
* Disable lowerCaseAttributeNames option by default ([2145089](https://github.com/posthtml/posthtml-parser/commit/2145089))



## 0.2.0 (2016-07-19)

* 0.2.0 ([bf7395e](https://github.com/posthtml/posthtml-parser/commit/bf7395e))
* add strict mode ([6980b91](https://github.com/posthtml/posthtml-parser/commit/6980b91))
* Allow pass options to parser ([2cdc3e6](https://github.com/posthtml/posthtml-parser/commit/2cdc3e6)), closes [posthtml/posthtml/pull/150#issuecomment-232707133](https://github.com/posthtml/posthtml/pull/150/issues/issuecomment-232707133)
* Create MAINTAINERS ([df024a4](https://github.com/posthtml/posthtml-parser/commit/df024a4))
* document PostHTML AST ([65ee207](https://github.com/posthtml/posthtml-parser/commit/65ee207))
* drop isEmpty helper ([10fc685](https://github.com/posthtml/posthtml-parser/commit/10fc685))
* minor improvements ([fcfc1e9](https://github.com/posthtml/posthtml-parser/commit/fcfc1e9))
* use if statement ([b867a45](https://github.com/posthtml/posthtml-parser/commit/b867a45))
* use repository shortcut syntax ([878bd17](https://github.com/posthtml/posthtml-parser/commit/878bd17))



## <small>0.1.3 (2016-03-04)</small>

* 0.1.3 ([cf3927e](https://github.com/posthtml/posthtml-parser/commit/cf3927e))
* Update index.js ([ea645e5](https://github.com/posthtml/posthtml-parser/commit/ea645e5))
* Update index.js ([9a15925](https://github.com/posthtml/posthtml-parser/commit/9a15925))
* Update index.js ([a327a5d](https://github.com/posthtml/posthtml-parser/commit/a327a5d))
* Update index.js ([532cdf8](https://github.com/posthtml/posthtml-parser/commit/532cdf8))
* Update index.js ([b1c6b5b](https://github.com/posthtml/posthtml-parser/commit/b1c6b5b))
* Update index.js ([1dea63b](https://github.com/posthtml/posthtml-parser/commit/1dea63b))
* Update test.js ([729ec64](https://github.com/posthtml/posthtml-parser/commit/729ec64))
* Update test.js ([5e691b4](https://github.com/posthtml/posthtml-parser/commit/5e691b4))
* Update test.js ([d1847c7](https://github.com/posthtml/posthtml-parser/commit/d1847c7))



## <small>0.1.2 (2016-03-03)</small>

* 0.1.2 ([906fa7e](https://github.com/posthtml/posthtml-parser/commit/906fa7e))
* add more about PostHTML link ([ca1ff66](https://github.com/posthtml/posthtml-parser/commit/ca1ff66))
* add PostHTML link ([e18ee18](https://github.com/posthtml/posthtml-parser/commit/e18ee18))
* add test for camelCase tag name ([550755e](https://github.com/posthtml/posthtml-parser/commit/550755e))
* Update index.js ([ab07822](https://github.com/posthtml/posthtml-parser/commit/ab07822))



## <small>0.1.1 (2015-11-02)</small>

* add npm scripts ([b4b6571](https://github.com/posthtml/posthtml-parser/commit/b4b6571))
* doctype test ([d829aaa](https://github.com/posthtml/posthtml-parser/commit/d829aaa))
* fix test texts & add test tag ([43ab5da](https://github.com/posthtml/posthtml-parser/commit/43ab5da))
* Release 0.1.1 ([41b6b3a](https://github.com/posthtml/posthtml-parser/commit/41b6b3a))
* test a not single nodes ([0360f87](https://github.com/posthtml/posthtml-parser/commit/0360f87))
* test comments ([ca86fba](https://github.com/posthtml/posthtml-parser/commit/ca86fba))
* tests for texts ([dc40c7c](https://github.com/posthtml/posthtml-parser/commit/dc40c7c))
* upd Readme ([c8e9c29](https://github.com/posthtml/posthtml-parser/commit/c8e9c29))



## 0.1.0 (2015-10-20)

* add package.json ([3daf4bc](https://github.com/posthtml/posthtml-parser/commit/3daf4bc))
* basic ([2e38720](https://github.com/posthtml/posthtml-parser/commit/2e38720))
* Initial commit ([285d87f](https://github.com/posthtml/posthtml-parser/commit/285d87f))
