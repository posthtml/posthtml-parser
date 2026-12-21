"use strict";

const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { parseArgs } = require("node:util");
const { devDependencies } = require("../package.json");

const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { types: { type: "boolean" }, node: { type: "string" } },
});
assert.equal(positionals.length, 1, "Usage: npm run test:packed -- <parser.tgz> [--types] [--node /path/to/node]");
assert.ok(process.env.npm_execpath, "Run this helper through npm run test:packed");
const archive = path.resolve(positionals[0]);
assert.ok(fs.statSync(archive).isFile());
const runtime = values.node ? path.resolve(values.node) : process.execPath;
const work = fs.mkdtempSync(path.join(process.env.POSTHTML_TEST_TMP || os.tmpdir(), "posthtml-parser-"));
const consumer = path.join(work, "consumer");
const reference = path.join(work, "reference");

function install(dir, dependencies) {
    fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ private: true, dependencies }));
    execFileSync(process.execPath, [process.env.npm_execpath, "install", "--ignore-scripts", "--omit=dev", "--no-audit", "--no-fund"], {
        cwd: dir,
        stdio: "inherit",
    });
}

let passed = false;
try {
    install(consumer, { "posthtml-parser": `file:${archive}` });
    const modules = path.join(consumer, "node_modules");
    const entry = path.join(modules, "posthtml-parser");
    const installed = require(path.join(entry, "package.json"));
    assert.equal(installed.name, "posthtml-parser");
    assert.ok(!installed.private, "Expected the public package");
    assert.deepEqual(Object.keys(installed.dependencies ?? {}), [], "Unexpected runtime dependency");
    assert.deepEqual(fs.readdirSync(modules).filter((name) => !name.startsWith(".")), ["posthtml-parser"]);
    assert.equal(fs.existsSync(path.join(entry, "dist")), false);
    assert.equal(fs.existsSync(path.join(entry, "src/engine/entities.source.json")), false);
    // Resolve the package by its public name under both loaders.
    fs.copyFileSync(path.join(__dirname, "package.cjs"), path.join(consumer, "package.cjs"));
    execFileSync(runtime, ["package.cjs", "posthtml-parser"], { cwd: consumer, stdio: "inherit" });
    if (values.types) {
        const types = path.join(__dirname, "types");
        const files = fs.readdirSync(types).filter((name) => /\.(c|m)ts$/.test(name));
        for (const file of files) fs.copyFileSync(path.join(types, file), path.join(consumer, file));
        const config = JSON.parse(fs.readFileSync(path.join(types, "tsconfig.json"), "utf8"));
        delete config.compilerOptions.paths;
        fs.writeFileSync(path.join(consumer, "tsconfig.json"), JSON.stringify(config));
        execFileSync(process.execPath, [require.resolve("typescript/bin/tsc"), "--noEmit"], { cwd: consumer, stdio: "inherit" });
        execFileSync(process.execPath, [process.env.npm_execpath, "exec", "--yes", "--package=typescript@5.3.3", "--", "tsc", "--noEmit"], {
            cwd: consumer,
            stdio: "inherit",
        });
    }

    // Keep the published adapter and its dependencies outside the consumer.
    install(reference, {
        "posthtml-parser-reference": devDependencies["posthtml-parser-reference"],
        htmlparser2: devDependencies.htmlparser2,
    });
    const env = {
        ...process.env,
        POSTHTML_PARSER_PACKAGE: entry,
        POSTHTML_PARSER_REFERENCE: path.join(reference, "node_modules/posthtml-parser-reference"),
    };
    for (const args of [
        ["--test", "test/core.test.cjs", "test/engine.test.cjs"],
        ["bench/diff.cjs", "--matrix"],
    ]) {
        execFileSync(runtime, args, { env, stdio: "inherit" });
    }
    passed = true;
} finally {
    if (passed) fs.rmSync(work, { recursive: true, force: true });
    else console.error(`Failed consumer preserved at ${work}`);
}
