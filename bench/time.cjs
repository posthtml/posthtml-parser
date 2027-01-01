"use strict";

const path = require("node:path");
const { parseArgs } = require("node:util");
const { Parser } = require("htmlparser2");
const { corpus, difference, fixtures, htmlnano } = require("./inputs.cjs");
const { parser: parse } = require(process.env.POSTHTML_PARSER_PACKAGE || "..");
const { parser } = require("posthtml-parser-reference");

const { values } = parseArgs({
    options: {
        corpus: { type: "string" },
        htmlnano: { type: "string" },
        rounds: { type: "string" },
        core: { type: "string" },
    },
});
if (values.corpus && values.htmlnano) throw new Error("Choose either --corpus or --htmlnano");
const rounds = Number(values.rounds ?? (values.htmlnano ? 21 : 9));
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

function report(label, samples, bytes, count) {
    const reference = median(samples.reference);
    const engine = median(samples.engine);
    const raw = samples.bare ? ` bare=${median(samples.bare).toFixed(3)}` : "";
    const rate = (ms) => (bytes / (ms * 1000)).toFixed(1);
    console.log(
        `${label.padEnd(24)} n=${count} bytes=${bytes} reference=${reference.toFixed(3)} engine=${engine.toFixed(3)}${raw} ms ${(reference / engine).toFixed(2)}x (${rate(reference)} -> ${rate(engine)} MB/s)`,
    );
}

// Archived pages where the candidate intentionally differs from the published
// adapter: an uppercase <BR> is a void element instead of swallowing its
// siblings. They are timed, but not compared; every other input must match.
const htmlnanoKnownDifferences = new Set(["edri.org.html", "un.org_en_.html"]);

let sink = 0;
function measure(label, inputs, repeat, { pipelineMode = false, names } = {}) {
    if (!inputs.length) throw new Error(`Empty group: ${label}`);
    const variants = pipelineMode
        ? { reference: pipeline(parser), engine: pipeline(parse) }
        : { reference: parser, engine: parse, bare };
    for (const [index, input] of inputs.entries()) {
        const name = names?.[index];
        if (name && htmlnanoKnownDifferences.has(name)) continue;
        const problem = difference(variants.reference(input), variants.engine(input));
        if (problem) throw new Error(`${name ?? label}: ${problem}`);
    }

    const bytes = inputs.reduce((sum, html) => sum + Buffer.byteLength(html), 0);
    const order = Object.keys(variants);
    const emptySamples = () => Object.fromEntries(order.map((name) => [name, []]));
    const samples = emptySamples();
    const perFile = names?.map(emptySamples);
    // Time named files separately; retain whole-pass timing for the external
    // corpus and synthetic groups so their historical results stay comparable.
    const batches = names ? inputs.map((input) => [input]) : [inputs];
    for (let round = -3; round < rounds; round++) {
        const offset = (round % batches.length + batches.length) % batches.length;
        for (const name of order) {
            const fn = variants[name];
            let total = 0;
            for (let i = 0; i < batches.length; i++) {
                const index = (i + offset) % batches.length;
                const batch = batches[index];
                const start = performance.now();
                for (let count = 0; count < repeat; count++) {
                    for (const input of batch) {
                        const output = fn(input);
                        sink += typeof output === "number" ? output : output.length;
                    }
                }
                const ms = (performance.now() - start) / repeat;
                if (round >= 0 && perFile) perFile[index][name].push(ms);
                total += ms;
            }
            if (round >= 0) samples[name].push(total);
        }
        order.push(order.shift());
    }

    perFile?.forEach((row, i) => report(names[i], row, Buffer.byteLength(inputs[i]), 1));
    report(label, samples, bytes, inputs.length);
}

console.log(`${process.version} ${process.platform}/${process.arch}, median of ${rounds} rounds (ms per group)`);
console.log("reference = posthtml-parser 0.13.2, engine = candidate, bare = htmlparser2 without a tree");
if (values.corpus) {
    for (const set of ["dev", "holdout", "all"]) {
        for (const [name, group] of Object.entries(corpus(values.corpus, set))) {
            const inputs = group.map((row) => row.html);
            const repeat = name === "pages" ? 1 : 100;
            measure(`${name}/${set}`, inputs, repeat);
            if (core && set === "all") measure(`${name}/pipeline`, inputs, repeat, { pipelineMode: true });
        }
    }
} else {
    const group = values.htmlnano ? "htmlnano" : "fixtures";
    const files = values.htmlnano ? htmlnano(values.htmlnano) : fixtures();
    const inputs = files.map(({ html }) => html);
    const repeat = values.htmlnano ? 1 : 500;
    measure(`${group}/all`, inputs, repeat, { names: files.map(({ name }) => name) });
    if (core) measure(`${group}/pipeline`, inputs, repeat, { pipelineMode: true });
}

if (!values.htmlnano) {
    for (const depth of [500, 4000]) {
        const start = "<div>".repeat(depth);
        measure(`nested ${depth}`, [start + "</div>".repeat(depth)], 4);
        measure(`stray end tags ${depth}`, [start + "</span>".repeat(depth)], 4);
        measure(`select options ${depth}`, ["<select>" + start + "<option>x".repeat(depth) + "</select>"], 2);
    }
    const link = '<a href="/docs" id="a" class="link" data-x="1" data-y="2" title="Mail &quot;x&quot;" rel="next" hidden>x</a>';
    measure("attributes", [link.repeat(4000)], 1);
    measure("raw text", ["<script>" + "const x = a < b && b > c;\n".repeat(20000) + "</script>"], 2);
    measure('text with "<"', ["a < b && c > d\n".repeat(12000)], 2);
    measure("comments", ["<!-- comment -->".repeat(12000)], 2);
}
if (!Number.isFinite(sink)) throw new Error("Invalid benchmark output");
