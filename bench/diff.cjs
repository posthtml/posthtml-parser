"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { parseArgs } = require("node:util");
const { corpus, difference, fixtures } = require("./inputs.cjs");
const entry = require.resolve(process.env.POSTHTML_PARSER_PACKAGE || "..");
const { parser: parse } = require(entry);
const { parser } = require(process.env.POSTHTML_PARSER_REFERENCE || "posthtml-parser-reference");
if (parse === parser) throw new Error("The candidate and reference must be separate parsers");
const exceptions = require("./known-differences.json");
const impliedClosures = require("../test/fixtures/implied-closures.cjs");
const selectContent = require("../test/fixtures/select-content.cjs");
const cdataSections = require("../test/fixtures/cdata-sections.cjs");
const foreignSelfClosing = require("../test/fixtures/foreign-self-closing.cjs");
const mixedCase = require("../test/fixtures/mixed-case.cjs");
const selects = selectContent(false);
const sections = cdataSections(false, false);
const selfClosing = foreignSelfClosing(false);
const letterCase = mixedCase(false);
// Pin both outputs, even for modes where the two parsers must agree.
const pinned = [false, true].map((locations) =>
    [false, true].map((recognized) =>
        new Map([...impliedClosures(locations), ...selectContent(locations), ...cdataSections(locations, recognized)]),
    ),
);
const pinnedSelfClosing = [false, true].map((locations) => foreignSelfClosing(locations));
// Both parsers agree on these with lowerCaseTags.
const pinnedMixedCase = [false, true].map((locations) => mixedCase(locations));

// With lowerCaseTags the trees only differ in the spelling of tag names.
const fold = (value) => {
    if (Array.isArray(value)) return value.map(fold);
    if (!value || typeof value !== "object") return value;
    const node = { ...value, tag: typeof value.tag === "string" ? value.tag.toLowerCase() : value.tag };
    if (value.content) node.content = fold(value.content);
    return node;
};

// Only the first item's description changes when this feed is read as
// HTML. Compare every other node, including the rest of the same item.
const feed = require("../test/fixtures/upstream-133f4c6e.json").inputs.find((html) => html.includes("<rdf:RDF"));
function feedDifference(expected, actual, locations) {
    const description = expected[1].content[3].content[5];
    const old = ['<!--[CDATA[\nGreat test content<br>A link: <a href="http://github.com">Github</a>\n]]-->'];
    const problem = difference(old, description.content);
    if (problem) return `reference RSS description: ${problem}`;
    const link = { tag: "a" };
    if (locations) link.location = { start: { line: 29, column: 31 }, end: { line: 29, column: 68 } };
    link.attrs = { href: "http://github.com" };
    link.content = ["Github"];
    description.content = ["<!--[CDATA[\nGreat test content<br-->", "A link: ", link, "\n]]>"];
    return difference(expected, actual);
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
            POSTHTML_RECORD_PARSER: entry,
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
    const counts = { matched: 0, known: 0, unsupported: 0, failed: 0 };
    for (const { html, name, options = defaults } of inputs) {
        if (values.filter && !html.includes(values.filter)) continue;
        const expected = parser(html, options);
        let problem;
        try {
            const actual = parse(html, options);
            const mode = options ?? {};
            let pair =
                !mode.xmlMode &&
                (pinned[mode.sourceLocations ? 1 : 0][mode.recognizeCDATA ? 1 : 0].get(html) ||
                    (!mode.recognizeSelfClosing && pinnedSelfClosing[mode.sourceLocations ? 1 : 0].get(html)) ||
                    (!mode.lowerCaseTags && pinnedMixedCase[mode.sourceLocations ? 1 : 0].get(html)));
            if (pair && mode.lowerCaseTags) pair = pair.map(fold);
            if (Object.hasOwn(exceptions, html) && (!mode.xmlMode || /[ /]$/.test(html))) {
                pair = exceptions[html];
            }
            const mismatch = difference(expected, actual);
            if (html === feed && !mode.xmlMode && !mode.recognizeCDATA) {
                problem = feedDifference(expected, actual, mode.sourceLocations);
            } else {
                problem = pair ? difference(pair, [expected, actual]) : mismatch;
            }
            if (!problem) {
                if (mismatch) counts.known++;
                else counts.matched++;
                continue;
            }
        } catch (error) {
            if (error.code === "PPE_UNSUPPORTED") {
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
// Select, CDATA, self-closing integration-point and mixed-case inputs are not all recorded; replay them in every mode.
const groups = {
    fixtures: fixtures(),
    selects: [...selects.keys()].map((html) => ({ html })),
    sections: [...sections.keys()].map((html) => ({ html })),
    selfClosing: [...selfClosing.keys()].map((html) => ({ html })),
    letterCase: [...letterCase.keys()].map((html) => ({ html })),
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
