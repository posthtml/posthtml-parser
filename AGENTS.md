# Working on posthtml-parser

## Scope and workspace

This repository builds the PostHTML AST directly from a complete string. Read `.github/CONTRIBUTING.md` and `package.json` before editing. Inspect Git status and preserve existing work.

For changes spanning the three packages, also read `../posthtml/AGENTS.md` when that sibling checkout exists. The shared guide is published at `https://github.com/posthtml/posthtml/blob/master/AGENTS.md`. Each package is a separate Git repository; keep its branch and commits separate.

## Commands and files

Use Node.js 24 from `.nvmrc`:

```sh
npm ci
npm run check
```

- `src/engine/index.js`, `rules.js` and `decode.js`: the dependency-free parser.
- `src/engine/index.d.ts`: hand-maintained public types.
- `test/core.test.cjs` and `test/engine.test.cjs`: public contract and regressions.
- `test/package.cjs`: CommonJS/native ESM checks.
- `test/types`: CJS/ESM consumer declarations, including the minimum supported compiler.

No build is required. `npm test` collects coverage; `npm run test:unit` runs the two native suites. `npm run test:engine` also checks CJS/ESM and the differential matrix. Keep 100% statements/functions/lines and at least 95% branches. Use `node bench/build-entities.cjs` to regenerate the compact entity table. Keep the source snapshot outside the package.

## Compatibility rules

Verify both minimum Node.js branches and both CJS/ESM entrypoints when changing the parser. Keep `posthtml-parser-reference` (the published 0.13.2 adapter) and `htmlparser2` confined to development. Neither belongs in the runtime path.

Preserve case and entity defaults, comments/directives as strings, custom directive delimiters, XML instructions, valueless attributes and exact source locations. Backend callback changes can affect these even when simple HTML still parses. Add regression tests before adjusting the adapter; do not update expectations merely to accept an accidental backend change.

The source-location and XML-instruction compatibility code is intentional. Check adjacent instructions, a following tag without whitespace, and implied EOF closure before simplifying it.

Keep the public declarations self-contained and run consumer fixtures with both the current and minimum supported TypeScript versions.

## Cross-package validation and releases

After checks, pack with `npm pack --ignore-scripts` and run `npm run test:packed -- <parser.tgz> --types`. From the core repository, run `npm run test:packed -- <core.tgz> --parser <parser.tgz>`; add `--render <render.tgz>` when testing a renderer candidate too.

Coordinate AST/declaration changes with `posthtml-render`, whose types are structural and self-contained. Confirm parser/render/core round trips for directives, entities, SVG/XML, boolean attributes and source locations.

Maintain changelog notes by hand. Do not commit generated output or caches. Follow the release PR/tag/publication procedure in `.github/CONTRIBUTING.md`; publishing requires an explicit request and a verified npm result. Release the parser before a core version that depends on it.
