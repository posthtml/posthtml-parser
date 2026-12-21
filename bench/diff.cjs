"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { parseArgs } = require("node:util");
const { corpus, difference, fixtures } = require("./inputs.cjs");
const { parse, Unsupported } = require(process.env.POSTHTML_ENGINE_PACKAGE || "../src/engine");
const adapter = require.resolve(process.env.POSTHTML_PARSER_PACKAGE || "../dist");
const { parser } = require(adapter);
const exceptions = require("./known-differences.json");
const impliedClosures = require("../test/fixtures/implied-closures.cjs");
const selectContent = require("../test/fixtures/select-content.cjs");
const cdataSections = require("../test/fixtures/cdata-sections.cjs");
const selects = selectContent(false);
const sections = cdataSections(false, false);
// Inputs whose HTML trees must differ between the adapter and the prototype,
// for each sourceLocations and recognizeCDATA setting.
const pinned = [false, true].map((locations) =>
    [false, true].map((recognized) =>
        new Map([...impliedClosures(locations), ...selectContent(locations), ...cdataSections(locations, recognized)]),
    ),
);

// With lowerCaseTags the trees only differ in the spelling of tag names.
const fold = (value) => {
    if (Array.isArray(value)) return value.map(fold);
    if (!value || typeof value !== "object") return value;
    const node = { ...value, tag: typeof value.tag === "string" ? value.tag.toLowerCase() : value.tag };
    if (value.content) node.content = fold(value.content);
    return node;
};

// A longer input may disagree only because it contains a pinned difference.
// Keep removing halves of it while the parsers still disagree, then require
// the exact pinned pair of trees for what is left. Anything else is unexpected.
const least = new Map();
function reducesToPinned(html, options) {
    const here = pinned[options?.sourceLocations ? 1 : 0][options?.recognizeCDATA ? 1 : 0];
    const trees = (source) => {
        try {
            return [parser(source, options), parse(source, options)];
        } catch (error) {
            if (error instanceof Unsupported) throw error;
            return null;
        }
    };
    const pinnedPair = (source) => {
        const pair = here.get(source);
        const both = pair && trees(source);
        return !!both && !difference(pair, both);
    };
    let rest = least.get(html);
    if (pinnedPair(rest)) return rest;
    rest = html;
    for (let size = rest.length >> 1; size >= 1; size >>= 1) {
        for (let at = 0; at < rest.length; ) {
            const candidate = rest.slice(0, at) + rest.slice(at + size);
            const both = candidate && trees(candidate);
            if (both && difference(both[0], both[1])) rest = candidate;
            else at += size;
        }
    }
    least.set(html, rest);
    return pinnedPair(rest) ? rest : null;
}

const { values } = parseArgs({
    options: {
        corpus: { type: "string" },
        set: { type: "string", default: "all" },
        filter: { type: "string" },
        verbose: { type: "string", default: "5" },
        strict: { type: "boolean" },
        matrix: { type: "boolean" },
    },
});

function suiteInputs() {
    const tmp = fs.mkdtempSync(path.join(process.env.POSTHTML_TEST_TMP || os.tmpdir(), "posthtml-inputs-"));
    const record = path.join(tmp, "inputs.json");
    try {
        const env = {
            ...process.env,
            POSTHTML_PARSER_PACKAGE: path.join(__dirname, "record.cjs"),
            POSTHTML_RECORD_ADAPTER: adapter,
            POSTHTML_RECORD_FILE: record,
        };
        execFileSync(process.execPath, ["--test", path.join(__dirname, "../test/core.test.cjs")], { env });
        const revive = (_, v) => (typeof v?.$regexp === "string" ? new RegExp(v.$regexp, v.$flags) : v);
        return JSON.parse(fs.readFileSync(record, "utf8"), revive).map(([html, options]) => ({ html, options }));
    } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
    }
}

const totals = { matched: 0, known: 0, unsupported: 0, failed: 0 };
const modes = {
    default: {},
    locations: { sourceLocations: true },
    xml: { xmlMode: true },
    lower: { lowerCaseTags: true, lowerCaseAttributeNames: true },
    boolean: { recognizeNoValueAttribute: true },
    selfClosing: { recognizeSelfClosing: true },
    cdata: { recognizeCDATA: true },
    entities: { decodeEntities: true },
};

function check(label, inputs, defaults) {
    const counts = { matched: 0, known: 0, unsupported: 0, failed: 0, reduced: 0 };
    for (const { html, name, options = defaults } of inputs) {
        if (values.filter && !html.includes(values.filter)) continue;
        const expected = parser(html, options);
        let problem;
        try {
            const actual = parse(html, options);
            // These inputs must diverge in HTML. A regression back to the
            // adapter's nesting must fail even if the two trees now agree.
            const mode = options ?? {};
            let pair = !mode.xmlMode && pinned[mode.sourceLocations ? 1 : 0][mode.recognizeCDATA ? 1 : 0].get(html);
            // The option only lowercases tag names in the same trees.
            if (pair && mode.lowerCaseTags) pair = pair.map(fold);
            problem = pair ? difference(pair, [expected, actual]) : difference(expected, actual);
            if (!problem) {
                if (pair) counts.known++;
                else counts.matched++;
                continue;
            }
            // Only accept the exact pair of trees for each truncated tag.
            if (Object.hasOwn(exceptions, html) && !difference(exceptions[html], [expected, actual])) {
                counts.known++;
                continue;
            }
            // Or because it contains a pinned difference somewhere.
            const rest = mode.xmlMode ? null : reducesToPinned(html, options);
            if (rest) {
                if (counts.reduced++ < Number(values.verbose)) {
                    console.error(label, name || JSON.stringify(html.slice(0, 60)), "reduces to", JSON.stringify(rest));
                }
                counts.known++;
                continue;
            }
        } catch (error) {
            if (error instanceof Unsupported) {
                counts.unsupported++;
                continue;
            }
            problem = error.stack;
        }
        if (counts.failed++ < Number(values.verbose)) {
            console.error(label, name || JSON.stringify(html.slice(0, 100)), options, problem);
        }
    }
    for (const key of Object.keys(totals)) totals[key] += counts[key];
    console.log(label, counts);
}

check("PostHTML", suiteInputs());
// Select and CDATA cases are not all recorded inputs; replay them in every mode.
const groups = {
    fixtures: fixtures(),
    selects: [...selects.keys()].map((html) => ({ html })),
    sections: [...sections.keys()].map((html) => ({ html })),
};
for (const revision of ["12.0.0", "133f4c6e"]) {
    const { inputs, events } = require(`../test/fixtures/upstream-${revision}.json`);
    groups[revision] = inputs.map((html) => ({ html }));
    // The upstream parser lowercases HTML and decodes entities by default.
    // Replay these option combinations in addition to the PostHTML defaults.
    check(
        `${revision}/event inputs`,
        events.map(({ index, options }) => ({
            html: inputs[index],
            options: {
                lowerCaseTags: !options.xmlMode,
                lowerCaseAttributeNames: !options.xmlMode,
                decodeEntities: true,
                ...options,
            },
        })),
    );
}
if (values.corpus) Object.assign(groups, corpus(values.corpus, values.set));
for (const [label, inputs] of Object.entries(groups)) {
    for (const [mode, opts] of Object.entries(modes)) {
        if (mode === "default" || values.matrix) check(`${label}/${mode}`, inputs, opts);
    }
}
const total = Object.values(totals).reduce((a, b) => a + b, 0);
console.log(`Total ${total}`, totals);
if (!total || totals.failed || totals.unsupported || (values.strict && totals.known)) process.exitCode = 1;
