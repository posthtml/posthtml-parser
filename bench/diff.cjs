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
const closures = impliedClosures(false);
const locatedClosures = impliedClosures(true);
const selectContent = require("../test/fixtures/select-content.cjs");
const selects = selectContent(false);
const locatedSelects = selectContent(true);
// Inputs whose HTML trees must differ between the adapter and the prototype.
const pinned = [new Map([...closures, ...selects]), new Map([...locatedClosures, ...locatedSelects])];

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
    const counts = { matched: 0, known: 0, unsupported: 0, failed: 0 };
    for (const { html, name, options = defaults } of inputs) {
        if (values.filter && !html.includes(values.filter)) continue;
        const expected = parser(html, options);
        let problem;
        try {
            const actual = parse(html, options);
            // These inputs must diverge in HTML. A regression back to the
            // adapter's nesting must fail even if the two trees now agree.
            const pair = !options?.xmlMode && pinned[options?.sourceLocations ? 1 : 0].get(html);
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
// Select cases are not part of the recorded inputs; replay them in every mode.
const groups = { fixtures: fixtures(), selects: [...selects.keys()].map((html) => ({ html })) };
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
