"use strict";

const path = require("node:path");
const { parseArgs } = require("node:util");
const { Parser } = require("htmlparser2");
const { corpus, difference } = require("./inputs.cjs");
const { parse } = require("../src/engine");
const { parser } = require("../dist");

const { values } = parseArgs({
    options: {
        corpus: { type: "string" },
        rounds: { type: "string", default: "9" },
        core: { type: "string" },
    },
});
const rounds = Number(values.rounds);
if (!Number.isInteger(rounds) || rounds < 1) throw new Error("Expected positive --rounds");

// The no-tree reference deliberately does less work. Keep its options in
// sync with PostHTML rather than using htmlparser2's case/entity defaults.
const options = { lowerCaseTags: false, lowerCaseAttributeNames: false, decodeEntities: false };
const handler = { onend() {} };
function bare(html) {
    const p = new Parser(handler, options);
    p.end(html);
    return p.startIndex;
}

function median(times) {
    times.sort((a, b) => a - b);
    return (times[Math.floor((rounds - 1) / 2)] + times[Math.floor(rounds / 2)]) / 2;
}

const core = values.core && require(path.resolve(values.core));
function pipeline(backend) {
    return (html) => core([(tree) => tree.walk((node) => node)]).process(html, { parser: backend, sync: true }).html;
}

let sink = 0;
function measure(label, inputs, repeat, pipelineMode = false) {
    if (!inputs.length) throw new Error(`Empty group: ${label}`);
    const variants = pipelineMode
        ? { reference: pipeline(parser), engine: pipeline(parse) }
        : { reference: parser, engine: parse, bare };
    for (const input of inputs) {
        const problem = difference(variants.reference(input), variants.engine(input));
        if (problem) throw new Error(`${label}: ${problem}`);
    }

    const bytes = inputs.reduce((sum, html) => sum + Buffer.byteLength(html), 0);
    const order = Object.keys(variants);
    const samples = Object.fromEntries(order.map((name) => [name, []]));
    for (let round = -3; round < rounds; round++) {
        for (const name of order) {
            const fn = variants[name];
            const start = performance.now();
            for (let count = 0; count < repeat; count++) {
                for (const input of inputs) {
                    const output = fn(input);
                    sink += typeof output === "number" ? output : output.length;
                }
            }
            if (round >= 0) samples[name].push((performance.now() - start) / repeat);
        }
        order.push(order.shift());
    }

    const reference = median(samples.reference);
    const engine = median(samples.engine);
    const raw = pipelineMode ? "" : ` bare=${median(samples.bare).toFixed(3)}`;
    console.log(
        `${label.padEnd(22)} n=${inputs.length} bytes=${bytes} reference=${reference.toFixed(3)} engine=${engine.toFixed(3)}${raw} ms ${(reference / engine).toFixed(2)}x`,
    );
}

console.log(`${process.version} ${process.platform}/${process.arch}, median of ${rounds} rounds (ms per group)`);
if (values.corpus) {
    for (const set of ["dev", "holdout", "all"]) {
        for (const [name, group] of Object.entries(corpus(values.corpus, set))) {
            const inputs = group.map((row) => row.html);
            const repeat = name === "pages" ? 1 : 100;
            measure(`${name}/${set}`, inputs, repeat);
            if (core && set === "all") measure(`${name}/pipeline`, inputs, repeat, true);
        }
    }
}
for (const depth of [500, 4000]) {
    const start = "<div>".repeat(depth);
    measure(`nested ${depth}`, [start + "</div>".repeat(depth)], 4);
    measure(`stray end tags ${depth}`, [start + "</span>".repeat(depth)], 4);
}
measure(
    "attributes",
    [
        '<a href="/docs" id="a" class="link" data-x="1" data-y="2" title="Mail &quot;x&quot;" rel="next" hidden>x</a>'.repeat(
            4000,
        ),
    ],
    1,
);
measure("raw text", ["<script>" + "const x = a < b && b > c;\n".repeat(20000) + "</script>"], 2);
measure('text with "<"', ["a < b && c > d\n".repeat(12000)], 2);
measure("comments", ["<!-- comment -->".repeat(12000)], 2);
if (!Number.isFinite(sink)) throw new Error("Invalid benchmark output");
