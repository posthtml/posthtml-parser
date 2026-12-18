"use strict";

// Make a private test substitute for the parser, not a release artifact.
// The version satisfies the existing core range; the tarball lives in its
// own directory so it cannot overwrite the normal package of the same name.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { name, version, engines, license } = require("../package.json");

const target = path.resolve(__dirname, "../artifacts/engine");
fs.mkdirSync(target, { recursive: true });
const pkg = fs.mkdtempSync(path.join(target, "private-"));
try {
    fs.cpSync(path.resolve(__dirname, "../src/engine"), pkg, {
        recursive: true,
        // Only the generated table ships; the verbatim WHATWG snapshot is
        // a build input for bench/build-entities.cjs and the projection test.
        filter: (file) => path.basename(file) !== "entities.source.json",
    });
    fs.copyFileSync(path.resolve(__dirname, "../license"), path.join(pkg, "license"));
    fs.writeFileSync(
        path.join(pkg, "package.json"),
        JSON.stringify({
            name,
            version,
            private: true,
            main: "index.js",
            types: "index.d.ts",
            engines,
            license,
        }),
    );
    execFileSync(
        process.execPath,
        [process.env.npm_execpath, "pack", pkg, "--ignore-scripts", "--pack-destination", target],
        { stdio: "inherit" },
    );
} finally {
    fs.rmSync(pkg, { recursive: true, force: true });
}
