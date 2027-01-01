# PostHTML parser verification and benchmarks

`src/engine` is the package entry point. The tests compare it with
`posthtml-parser-reference`, an npm alias for `posthtml-parser@0.13.2`.
The reference and `htmlparser2@12.0.0` are development dependencies.

Use Node.js 24 and run `npm ci` in this repository. No build is required:

```js
const {parser} = require('.')
const tree = parser('<Component checked />', {xmlMode: true, recognizeNoValueAttribute: true})
// [{tag: 'Component', attrs: {checked: true}}]
```

In the processor, pass the function as `posthtml(plugins).process(html, {parser})`.
The parser accepts the nine documented options. A custom `Tokenizer` throws
an error with code `PPE_UNSUPPORTED`. It does not implement htmlparser2's
streaming, event, DOM or feed APIs.

The [standalone declarations](../src/engine/index.d.ts) describe the public
API. `npm run test:packed -- <parser.tgz> --types` checks the real tarball,
including its declarations, in an isolated consumer. For a coordinated
release, follow the [candidate checklist](#release-candidate-checklist).

## Checks

```sh
npm run check
npm run test:engine
npm run test:fuzz
npm run test:fuzz -- --seed 12345 --runs 1000
node bench/diff.cjs --verbose 3
node bench/shrink.cjs /path/to/failing.html
```

`check` includes `test:engine` and `test:fuzz`.
`test:engine` runs the public contract and engine regressions, checks CommonJS
and ESM and runs the differential matrix. CI repeats this against separate
production installs of the reference and the candidate on every runtime.
On Node 24, `test:coverage` measures the engine. `coverage/` must
report 100% statements, functions and lines
and at least 95% branches before fuzzing starts.

The differential check replays the PostHTML suite's captured `(html, options)`
pairs and the strings in `test/fixtures/upstream-*.json`. It checks actual tree
shape, including node and attribute key order, text boundaries and locations,
before rendering. `--matrix` adds XML, positions, lowercasing,
valueless attributes, self-closing tags, CDATA and entity decoding separately.
Unexpected mismatches, unsupported inputs or an empty selection fail the run.
`--strict` also fails on known differences.

`known-differences.json` pins exact `[adapter, candidate]` outputs for 17
truncated inputs from the development suite. Version 12.0.0 emits part of an
unfinished tag as text. The new parser discards it, like the newer tokenizer.
This list does not suppress other inputs ending in a partial tag.

For six more upstream inputs, [implied-closures.cjs](../test/fixtures/implied-closures.cjs)
pins both the published adapter's nested trees and the expected sibling
trees, including source positions. In each HTML mode, returning to the old
nesting fails the check even if the two parsers agree. XML keeps the nesting.
[select-content.cjs](../test/fixtures/select-content.cjs) does the same for
eight select and button inputs, [cdata-sections.cjs](../test/fixtures/cdata-sections.cjs)
for thirteen CDATA inputs, with one pair of trees per `recognizeCDATA` setting,
[foreign-self-closing.cjs](../test/fixtures/foreign-self-closing.cjs) for
six self-closing foreign integration-point inputs, and
[mixed-case.cjs](../test/fixtures/mixed-case.cjs) for four inputs with mixed
letter case. The matrix replays these inputs in every mode.

For the recorded RSS feed in HTML mode, the matrix checks the original
description before replacing that one expectation with the recovered comment,
link and text. It compares the entire tree. Use `bench/shrink.cjs` only to
diagnose a failure. The `known` count includes only differing trees.

### Differential fuzzing

On Node 24, two fixed seeds each generate 7,200 strings per alphabet. Each
string runs with 33 option sets, for 950,400 tree comparisons. The first
failure prints the seed, iteration, input, options and error. To reproduce it,
pass the reported seed and iteration as `--seed` and `--runs`.

- **Strict** compares directly with the unmodified adapter.
- **Full** adds omitted end tags, select content, nested buttons, mixed-case
  tags, truncated tags and combinations that expose adapter bugs. A
  [test-only tokenizer](fuzz-reference.cjs) adjusts events on the reference
  side before the adapter builds its tree. The expected tree is independent of
  the candidate. Both modes compare the entire original input, with no
  skipped cases or matching by substring.

The differences proposed for PostHTML 1.0 are:

1. In HTML, `<SVG>` and `<MaTh>` establish foreign content while preserving
   spelling. This affects the whole subtree: `/>` closes elements, `<script>`
   and `<plaintext>` allow child elements, and CDATA retains its delimiters.
   XML remains case-sensitive by default.
2. Incomplete tags such as `<scr` and `<x/` do not leak trailing text. Open
   ancestors retain the end positions reported by the adapter.
3. With entity decoding, `&Afr;<![CDATA[x]]>` no longer wraps the second
   UTF-16 unit of the reference in an extra CDATA section.
4. Skipped end-tag data cannot disguise the next comment, directive or text.
   For example, `</x/<!y><!--c-->` preserves `<!--c-->` and `</x ><?php x?>`
   honors a configured PHP directive. Existing element positions are preserved.
5. In HTML, `<th>` closes an open `<td>`. Starting a new `<thead>`, `<tbody>`
   or `<tfoot>` closes the preceding cell, row and section at the top of the
   stack. A nested table is a boundary.
6. A paragraph ends before additional block starts such as `<hgroup>` and
   `<listing>`. A new `<li>`, `<dt>` or `<dd>` can close both the paragraph
   and the preceding item.
7. Select content follows current browsers. A `<button>` stays inside an open
   `<select>` and ends only the nearest open `<button>`, across other elements
   up to a table, a cell, a foreign root or a select. An `<input>` ends the
   enclosing select through whatever is open inside it, and a `<select>`
   inside a `<select>` only does that. Inside a select, `<option>`,
   `<optgroup>` and `<hr>` end the open list items and paragraphs above them.
   `<textarea>`, `<datalist>` and `<output>` no longer close a select.
8. In HTML content `<![CDATA[` is a bogus comment that ends at the next `>`,
   as in browsers. The published adapter ends it at `]]>` and swallows the
   markup in between; the link in a recorded RSS description became part of
   the comment. In SVG and MathML an unclosed section is text up to the end of
   the source, not a comment.

9. Inside an HTML integration point (`mi`, `mo`, `mn`, `ms`, `mtext`,
   `annotation-xml`, `foreignObject`, `desc`, `title`) a section is text,
   as in browsers: the integration point is a foreign element itself. Its
   children are HTML elements, so a section inside them is a comment. The
   published adapter reports a comment in both places. Before 0.13, every
   section in HTML mode was a comment, and 0.13.1 kept that for integration
   points after making sections inside SVG text. The AST changes from a
   comment string to text with markers; the rendered markup is the source
   again instead of a comment.
10. Self-closing HTML integration points (`title`, `desc`, `foreignObject`,
    `mi`, `mo`, `mn`, `ms`, `mtext`, `annotation-xml`) inside SVG and MathML
    close on `/>`, as in browsers, leaving the enclosing foreign element in
    foreign content. The published adapter switches to HTML before checking
    `/>`, leaving the integration point open and swallowing following siblings.

11. Source locations include the final `>` in an end tag with trailing
    whitespace. The published adapter stops at the first whitespace and
    starts a following element inside the preceding end tag.
12. In HTML, all tag names match regardless of letter case, not only the
    foreign roots. `</TITLE>` closes `<title>`, `<BR>` is a void element and
    `<LI>` ends an open `<li>`. The tree keeps the source spelling. The
    published adapter only does this with `lowerCaseTags`.

The select tests check the source tree. Browsers can insert table rows and
sections, reconstruct formatting, move misplaced table content and populate
`selectedcontent` at runtime. PostHTML leaves these operations to the browser.

One quirk of the adapter is kept: after an ignored `</>` the markers of a
following section are not restored.

Only the fuzz reference uses tokenizer internals. Review it when changing
the adapter dependency; the fixed corpus always uses the unmodified adapter.

### Upstream fixtures

The two pinned [htmlparser2](https://github.com/fb55/htmlparser2) checkouts:

| Checkout | Commit | Upstream tests | Distinct nonempty strings | Event inputs with options |
| --- | --- | ---: | ---: | ---: |
| `htmlparser2` | `c73fec0c0586647cd1269d2598e2ba4203d0207f` | 184 | 231 | 92 |
| `htmlparser2-head` | `133f4c6e6b9a6e7a8b7881da7fd23cbf4a09bad4` | 222 | 298 | 95 |

Set `STUDY` to an absolute directory containing those checkouts and install
their development dependencies. To reproduce the fixtures:

```sh
node bench/record-upstream-inputs.cjs "$STUDY/htmlparser2" test/fixtures/upstream-12.0.0.json
node bench/record-upstream-inputs.cjs "$STUDY/htmlparser2-head" test/fixtures/upstream-133f4c6e.json
```

The recorder captures inputs, not the upstream assertions. The six cases
above separately check that the new element is a sibling of the one just
closed. The recorder runs Vitest on htmlparser2 itself. It records individual
nonempty strings, including
fragments from streaming tests, and removes duplicates within each revision.
It also records the full `parseComplete` inputs in `Parser.events.spec.ts`
with their options. The differential check applies htmlparser2's implicit
case and entity defaults to those inputs. It compares the resulting PostHTML
trees, not event indices, chunk boundaries or lifecycle assertions.

PostHTML applies HTML recovery rules to consecutive matching parents and, for
buttons and select content, up to the nearest scope boundary. It keeps legacy
void elements for compatibility. It does not implement a browser's full
tree-construction algorithm. Character references come from the
[WHATWG named character reference table](https://html.spec.whatwg.org/entities.json)
([license](../src/engine/LICENSE-WHATWG)). `src/engine/entities.source.json` is
that snapshot verbatim (SHA-256
`d741d877ac77c4194c4ad526b5b4a19aef8dfe411ab840a466891cdbb9f362e6`). The
engine loads `entities.json`, a flat `name → characters` projection generated
by `node bench/build-entities.cjs` (39 KB instead of 146 KB; `codepoints` are
never read). A test verifies the projection against the source. The generator
refuses to run if the snapshot digest changes. The table is loaded on demand,
not downloaded at install time.

## Run the speed benchmark

After `npm ci`, the default benchmark runs offline from the repository root:

```sh
npm run bench
npm run bench -- --rounds 21
npm run bench -- --core ../posthtml
```

The [HTML fixtures](fixtures/) cover multilingual prose, attribute-heavy
catalog markup, a table-based email, SVG/MathML, raw text and a PostHTML
template. Add a UTF-8 `.html` file there to include it in both the benchmark
and the eight-mode AST comparison in `npm run test:engine`. CI checks the
trees, not elapsed time. The default benchmark also runs synthetic stress
cases for nesting, stray closing tags, attributes, raw text and comments.

Each row gives median milliseconds, the adapter-to-candidate speed ratio
and their throughput in decimal MB/s. `bare` is htmlparser2 with the same
case/entity options and only an end callback, **without building a tree**.
The benchmark fails before timing a group if the two trees differ.
`--core` adds a synchronous `process()` with an identity walk and `.html`
access; it needs a working PostHTML checkout with dependencies installed.

There are three warmups. Each round rotates the variant order and the
starting file for named inputs. Small fixtures are parsed 500 times per
batch, with the time divided by 500. The `all` row is the median of the
round totals, not the sum of the per-file medians.

### Archived htmlnano pages

To compare parser speed on the [20 historical documents](results/2026-12-15-htmlnano.md),
use the original HTML files at the root of the `build` artifact. While the
artifact is available, GitHub CLI can extract it:

```sh
gh run download 49350197879 -R maltsev/html-minifiers-benchmark -n build -D artifacts/htmlnano
npm run bench:htmlnano
```

For an existing, unpacked snapshot elsewhere:

```sh
npm run bench -- --htmlnano /path/to/build
```

The runner verifies the [20 input hashes](results/2026-12-15-htmlnano-inputs.json)
before parsing. It ignores the minified subdirectories, uses 21 measured
rounds by default and reports each page plus the full set. This measures
parsing only; it does not install or run the htmlnano minifier. The snapshot
is external to Git and is not required by `npm run bench` or `npm run check`.

Two pages, `edri.org.html` and `un.org_en_.html`, contain an uppercase `<BR>`.
The candidate treats it as a void element where the published adapter lets it
swallow its siblings, so the runner skips the tree comparison for those two
pages. Every other input must still produce identical trees before it is timed.

### Extended corpus

Place the following repositories under `STUDY`. Only the HTML files are needed.

| Directory | Repository | Commit |
| --- | --- | --- |
| `corpus` | [htmlparser-benchmark](https://github.com/AndreasMadsen/htmlparser-benchmark) | `6018b732a69f8ee08dadd03dc13829fe47404584` |
| `include` | [posthtml-include](https://github.com/posthtml/posthtml-include) | `8f5da6627d04c56cdd066e43f7e86c2176b2448a` |
| `expressions` | [posthtml-expressions](https://github.com/posthtml/posthtml-expressions) | `8bd4f9204cdaa6665684ac6618fef408cb550948` |

```sh
node bench/diff.cjs --corpus "$STUDY" --set dev
node bench/diff.cjs --corpus "$STUDY" --set holdout
node bench/diff.cjs --corpus "$STUDY" --matrix
node bench/time.cjs --corpus "$STUDY" --rounds 9 --core ../posthtml
```

Each directory is sorted independently; even indices are the development
subset and odd indices the comparison subset. The latter is a fixed split,
not fresh unseen data after the first run. Template batches are repeated
100 times and divided by 100.

## Release candidate checklist

1. Run `npm ci` and `npm run check` on Node 24. Check the packed parser with
   `npm run test:packed -- <parser.tgz> --types`. Require a clean consumer
   with one package, both module loaders, both compilers, the full test suite
   and zero unexpected matrix differences on every supported runtime.
2. From the core checkout, run `npm run test:packed -- <core.tgz> --parser
   <parser.tgz> --render <render.tgz>`. Install all three archives together
   in a fresh project without overrides and verify the exact candidate versions
   with `npm ls --omit=dev --all`. Verify sync and async plugin output for
   select, CDATA, plaintext, directives, boolean attributes and templates.
3. Recheck htmlnano, Eleventy, gulp-posthtml, include, expressions and modules.
   Record each revision, lockfile, resolved parser and baseline. Keep legacy
   plugins on their declared major versions; forced substitutions are separate
   experiments. Investigate every new failure. Check the archived pages and
   review the Linux x64 benchmark artifact alongside local timings.
4. After approval, release the parser and renderer under `next`, verify their
   registry artifacts, then pin their exact prerelease versions in core.
   Verify `posthtml@next` in a fresh application and confirm `latest` is
   unchanged. Keep a candidate available for feedback for at least two weeks.
   For a blocking regression, publish a corrected candidate after repeating
   these checks and restart the observation period.
