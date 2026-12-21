# Contributing

## Development

Use Node.js 24, selected by `.nvmrc`:

```sh
nvm install
nvm use
npm ci
npm run check
```

`npm run check` runs ESLint, checks TypeScript consumers on the current and minimum supported compilers, runs tests with coverage, verifies CommonJS/native ESM loading and fuzzes the parser. The package ships JavaScript and declarations directly.

For a focused run, use `npm run test:unit`. `npm test` also compares trees with 0.13.2 and collects coverage.

```sh
mkdir -p artifacts
npm pack --ignore-scripts --pack-destination artifacts
npm run test:packed -- artifacts/posthtml-parser-<version>.tgz --types
```

Pass one exact archive. `--types` checks both TypeScript versions in a clean consumer. Use `--node /path/to/node` for another runtime. The test runner installs the reference parser separately.

## Commits and pull requests

- Keep each commit focused on one change. Use a short, imperative subject that explains the change; prefixes such as `fix:`, `docs:`, and `build:` are useful but optional.
- Include regression tests when changing parser behavior. Explain intentional AST or option changes in the pull request.
- Update `changelog.md` under `Unreleased` for user-visible changes, including Node.js or TypeScript requirements.
- Commit `package-lock.json` with dependency changes. Keep coverage reports, tarballs and temporary installs out of commits.
- Run `npm run check` before opening a pull request and describe the verification performed.

CI checks Node.js 24, packs one npm tarball and runs the full suite against an isolated install across the runtime matrix. Coverage, the Linux x64 benchmark and the tarball are workflow artifacts.

## Releases

The changelog is maintained by hand so release notes and historical entries are preserved.

1. Prepare a release pull request. Update the package and lockfile without creating a commit or tag. For example, a breaking 0.x release after `0.12.x`:

   ```sh
   npm version 0.13.0 --no-git-tag-version
   ```

2. Turn the `Unreleased` notes into a versioned, dated entry and start a new `Unreleased` section above it, keeping the previous history intact.
3. Run `npm run check` and commit the version files and changelog together.
4. After the release pull request is merged, update `master`, tag the release commit with its version (`v0.13.0` in this example), and push the tag.
5. Publish the tested checkout only after approval. Use `npm publish --tag next` for release candidates. Verify `latest` is unchanged and check the new version, Git head, integrity and a fresh registry install.
