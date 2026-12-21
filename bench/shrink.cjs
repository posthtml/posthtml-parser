"use strict";

// Reduces an input on which the engine and the current parser disagree to a
// small string that still disagrees, by removing chunks of decreasing size.
//
//   node bench/shrink.cjs <file.html>

const fs = require("node:fs");
const { difference } = require("./inputs.cjs");

const { parser: parse } = require(process.env.POSTHTML_PARSER_PACKAGE || "..");
const { parser } = require("posthtml-parser-reference");

const differs = (html) => {
    const expected = parser(html);
    try {
        return !!difference(expected, parse(html));
    } catch (error) {
        if (error.code === "PPE_UNSUPPORTED") return false;
        return true;
    }
};

let html = fs.readFileSync(process.argv[2], "utf8");
if (!differs(html)) {
    console.log("The engines agree on this input.");
    process.exit(0);
}

for (let size = Math.max(1, html.length >> 1); size >= 1; size >>= 1) {
    for (let at = 0; at < html.length; ) {
        const candidate = html.slice(0, at) + html.slice(at + size);
        if (differs(candidate)) html = candidate;
        else at += size;
    }
}

console.log(JSON.stringify(html));
console.log("0.13.2:  ", JSON.stringify(parser(html)));
console.log("candidate:", JSON.stringify(parse(html)));
