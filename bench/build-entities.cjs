"use strict";

// Derives the compact lookup table from the upstream WHATWG snapshot.
//   node bench/build-entities.cjs
// The source file is kept verbatim so its digest can be verified against
// https://html.spec.whatwg.org/entities.json at any time.
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const source = path.join(__dirname, "../src/engine/entities.source.json");
const target = path.join(__dirname, "../src/engine/entities.json");
const digest = "d741d877ac77c4194c4ad526b5b4a19aef8dfe411ab840a466891cdbb9f362e6";

const bytes = fs.readFileSync(source);
if (crypto.createHash("sha256").update(bytes).digest("hex") !== digest) {
    throw new Error("entities.source.json does not match the pinned WHATWG snapshot");
}
const table = JSON.parse(bytes);
const flat = {};
for (const [name, { characters }] of Object.entries(table)) flat[name] = characters;
fs.writeFileSync(target, JSON.stringify(flat) + "\n");
console.log(`Wrote ${Object.keys(flat).length} references (${fs.statSync(target).size} bytes) to ${path.relative(process.cwd(), target)}`);
