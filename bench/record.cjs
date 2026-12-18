"use strict";

// Loaded through POSTHTML_PARSER_PACKAGE by the regular test run: forwards to
// the current parser and records every (html, options) pair for bench/diff.cjs.
const fs = require("node:fs");

const real = require(process.env.POSTHTML_RECORD_ADAPTER);
const seen = new Set();
const serialize = (pair) =>
    JSON.stringify(pair, (key, value) =>
        value instanceof RegExp ? { $regexp: value.source, $flags: value.flags } : value,
    );

process.on("exit", () => {
    fs.writeFileSync(process.env.POSTHTML_RECORD_FILE, JSON.stringify([...seen].map((pair) => JSON.parse(pair))));
});

module.exports = {
    parser(html, options) {
        seen.add(serialize([html, options ?? {}]));
        return real.parser(html, options);
    },
};
