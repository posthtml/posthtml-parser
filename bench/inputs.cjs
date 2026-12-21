"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");

function fixtures() {
    const dir = path.join(__dirname, "fixtures");
    const files = fs.readdirSync(dir).filter((file) => file.endsWith(".html")).sort();
    if (!files.length) throw new Error(`No benchmark fixtures in ${dir}`);
    return files.map((name) => {
        const html = fs.readFileSync(path.join(dir, name), "utf8");
        if (!html.trim()) throw new Error(`Empty benchmark fixture: ${name}`);
        return { name, html };
    });
}

// The upstream artifact also contains minified versions of the same files.
// Only use the original documents, in the order of the recorded benchmark.
function htmlnano(dir) {
    const hashes = require("./results/2026-12-15-htmlnano-inputs.json");
    return Object.entries(hashes).map(([name, expected]) => {
        const file = path.join(dir, name);
        if (!fs.existsSync(file)) throw new Error(`Missing ${file}. See bench/README.md for the htmlnano inputs.`);
        const bytes = fs.readFileSync(file);
        if (createHash("sha256").update(bytes).digest("hex") !== expected) {
            throw new Error(`SHA-256 mismatch for ${file}: expected the December 2026 htmlnano snapshot`);
        }
        return { name, html: bytes.toString("utf8") };
    });
}

// Keep the same split in correctness and timing runs. Index each repository
// separately so adding the expressions corpus cannot change the include split.
function corpus(root, set) {
    if (!["all", "dev", "holdout"].includes(set)) throw new Error("Expected --set dev, holdout or all");
    function read(dir) {
        const folder = path.join(root, dir);
        const files = fs
            .readdirSync(folder, { recursive: true })
            .filter((f) => f.endsWith(".html"))
            .sort();
        if (!files.length) throw new Error(`No HTML inputs in ${folder}`);
        return files
            .filter((_, i) => set === "all" || (i % 2 ? "holdout" : "dev") === set)
            .map((file) => ({ name: `${dir}/${file}`, html: fs.readFileSync(path.join(folder, file), "utf8") }));
    }
    return {
        pages: read("corpus/files"),
        templates: [...read("include/test/fixtures"), ...read("expressions/test/fixtures")],
    };
}

// Avoid recursion limits and lossy serialization on deep trees. In particular
// an omitted field, an undefined field and an empty array are different.
function difference(expected, actual) {
    const pending = [[expected, actual, "root"]];
    while (pending.length) {
        const [a, b, where] = pending.pop();
        if (Object.is(a, b)) continue;
        if (!a || !b || typeof a !== "object" || typeof b !== "object") {
            return `${where}: expected ${show(a)}, got ${show(b)}`;
        }
        if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return `${where}: different prototypes`;
        if (Array.isArray(a) && a.length !== b.length) return `${where}: length ${a.length} vs ${b.length}`;
        const keys = Object.keys(a);
        const other = Object.keys(b);
        if (keys.length !== other.length) return `${where}: keys ${show(keys)} vs ${show(other)}`;
        for (let i = keys.length - 1; i >= 0; i--) {
            const key = keys[i];
            if (!Object.hasOwn(b, key)) return `${where}: missing ${key}`;
            if (key !== other[i]) {
                const kind = where.endsWith(".attrs") ? "attribute" : "key";
                return `${where}: different ${kind} order (${key} vs ${other[i]})`;
            }
            pending.push([a[key], b[key], `${where}.${key}`]);
        }
    }
}

function show(value) {
    if (typeof value === "string") return JSON.stringify(value.slice(0, 100));
    if (value && typeof value === "object") return Array.isArray(value) ? `array(${value.length})` : "object";
    return String(value);
}

module.exports = { corpus, difference, fixtures, htmlnano };
