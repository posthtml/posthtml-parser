# Direct PostHTML engine experiment

`src/engine` builds a PostHTML tree directly from a complete string. It is
plain JavaScript, has no npm dependencies and never delegates parsing to the
reference adapter. The published entry point is still `dist` (the TypeScript
adapter over htmlparser2). The experimental code is outside the npm file list.

Use Node.js 24 and run `npm ci` in this repository. For a local experiment:

```js
const {parser} = require('./src/engine')
const tree = parser('<Component checked />', {xmlMode: true, recognizeNoValueAttribute: true})
// [{tag: 'Component', attrs: {checked: true}}]
```

In the processor, pass the function as `posthtml(plugins).process(html, {parser})`.
The prototype accepts the documented string parser options. A custom
`Tokenizer` throws `Unsupported`. It does not implement htmlparser2's
streaming, event, DOM or feed APIs.

For integration testing, `npm run pack:engine` produces a **private runtime-only**
tarball under `artifacts/engine/`. It deliberately uses the current package
name and version for substitution, but has no dependency or declaration
on the adapter. Never publish it. From the core checkout, supply the absolute
path to this tarball to `npm run test:packed -- <core.tgz> --parser <engine.tgz>`,
adding `--render <render.tgz>` to test the dependency-free renderer as well.

## Checks

```sh
npm run check
npm run test:engine
node bench/diff.cjs --verbose 3
node bench/shrink.cjs /path/to/failing.html
```

`check` runs both the existing package checks and `test:engine`. The latter
executes the original PostHTML assertions against the prototype, adds engine
regressions, checks CommonJS and ESM and runs the differential matrix. Build the
reference with `npm run build` first if `npm ci` was run with `--ignore-scripts`.

The differential check replays the PostHTML suite's captured `(html, options)`
pairs and the strings in `test/fixtures/upstream-*.json`. It checks actual tree
shape, including attribute order, text boundaries and locations, before any
renderer can mutate the tree. `--matrix` adds XML, positions, lowercasing,
valueless attributes, self-closing tags, CDATA and entity decoding separately.
Unexpected mismatches, unsupported inputs or an empty selection fail the run.
`--strict` also fails on known differences.

`known-differences.json` pins exact `[adapter, prototype]` outputs for 17
truncated inputs from the development suite. Version 12.0.0 emits part of an
unfinished tag as text. The prototype discards it, like the newer tokenizer.
This list does not suppress other inputs ending in a partial tag.

One deliberate difference outside the captured inputs: in HTML mode the
prototype recognizes SVG and MathML boundaries independently of tag casing.
For example, `<SVG><plaintext></plaintext></SVG><p>after</p>` preserves `SVG`
and the following paragraph. The reference treats `</plaintext>` and the
rest of this input as literal text. XML matching remains case-sensitive.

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

These are inputs, **not a port of the upstream assertions**. The recorder runs
Vitest on htmlparser2 itself. It records individual nonempty strings, including
fragments from streaming tests, and removes duplicates within each revision.
It also records the full `parseComplete` inputs in `Parser.events.spec.ts`
with their options. The differential check applies htmlparser2's implicit
case and entity defaults to those inputs. It compares the resulting PostHTML
trees, not event indices, chunk boundaries or lifecycle assertions.

The input data and HTML recovery rules are covered by
[the upstream license](../src/engine/LICENSE-htmlparser2), which lists exactly
what was taken. Character references come from the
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

Each row gives median milliseconds, the adapter-to-prototype speed ratio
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
