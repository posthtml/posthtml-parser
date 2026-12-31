"use strict";

const { inspect, parseArgs } = require("node:util");
const { parser } = require("posthtml-parser-reference");
const { parser: parse } = require(process.env.POSTHTML_PARSER_PACKAGE || "..");
const { difference } = require("./inputs.cjs");
const extended = require("./fuzz-reference.cjs");

const { values } = parseArgs({
    options: {
        seed: { type: "string", multiple: true },
        runs: { type: "string", default: "7200" },
    },
});
const seeds = values.seed ? values.seed.map(Number) : [0x51ed270b, 0x1b56c4e9];
const runs = Number(values.runs);
if (!Number.isSafeInteger(runs) || runs < 1) throw new Error("Expected a positive integer --runs");
for (const seed of seeds) {
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new Error("Expected a uint32 --seed");
}

const strict = [
    ...("div a span b li ul table tr td h1 h2 form dl dd dt ol " +
        "rt rp label pre blockquote section html head body frameset foreignObject " +
        "title desc mi text annotation-xml mo script style plaintext xmp iframe noembed noframes " +
        "br img link meta frame basefont isindex command keygen menuitem image wbr source track embed " +
        "param col area base figure h3").split(" ").map((name) => `<${name}>`),
    ...("div p a b tr form svg math foreignObject title script style xmp iframe")
        .split(" ").map((name) => `</${name}>`),
    "<g/>", "<path/>", "<rect/>", "<script/>", "<style/>", "<plaintext/>", "<br/>", "<img/>",
    "<script >", '<script type="x">', "<script\n>", "<img src=x>",
    "<!DOCTYPE html>", "<!doctype html>", "<!--c-->", "<!-->", "<!--->", "<!--a--!>", "<!--a-",
    "]]>", "<?pi?>", "<?php echo 1; ?>", "<?x", "<!e", "<!->", "<!>", "<!ENTITY x>", "<!DOCTYPE",
    "<!doctype", "<!--", "-->", "--!>", "?>", '<!DOCTYPE html PUBLIC "x">', "<!doctype html [ <!ENTITY y 'z'> ]>",
    "<div a=1>", "<div a>", '<div a="1" a="2">', "<div a=1/>", "<div/>", "<div / >", "<div//x>", "<div =x>",
    "<div a=b/c>", "<div a = 'x' b=\"y\">", "<div a==b>", "<div _x Y=Z>", '<div data-q="{&quot;a&quot;:1}">',
    '<div title="&quot;">', "<div a=`x`>", "<div a=<b>>", '<div a=">', "<div \t\n a >",
    "<div __proto__=1 constructor=x>", "<div toString>", "<div a b c>", '<div A="1" a>', "<div a=&#65;>",
    '<div a="&amp;">', "<div a=&amp;>", "<div a='&copy;'>", '<div a="x" a>', '<div a="">', "<div a= >", "<div />",
    "&amp;", "&copy;", "&copy", "&#65;", "&#x41;", "&#X61;", "&#0;", "&#xD800;", "&#1114112;", "&#128;", "&#x80;",
    "&notit;", "&lt", "&gt;", "&nbsp;", "&nbsp", "&timesbar;&timesbar", "&;", "&", "&#;", "&#x;", "&#xG;",
    "&#999999999999;", "&amp;lt;", "&#x1F600;", "&Colon;", "&colone;", "&copy=1", "&copy1",
    "text", "123", "é", "😀", "\0", "\ud800", "\udfff", "\ufeff", "\u00a0", "\u2028", "\f", "\r\n", "\n", "\t",
    " ", ">", "'", '"', "=", "a < b", "]]", "--", "-", "!", "?", "`", "<\n", "< ", "x",
    "<1>", "<_x>", "<:x>", "</>", "</ x>", "</3>", "<x\ty>", "<x\n>", "<x%>", "<x.y>", "<x:y>", "<x-y>", "<x§>",
    "<table><tr><td>A</td></tr></table>", "<p>text</p>", '<p><div a=">',
];
const full = strict.concat([
    // HTML names match in any letter case. The published adapter compares the spelling.
    ...("BR STYLE Title PLAINTEXT DIV SPAN FIGURE LI UL A H3 TD TR TABLE FORM Xmp Iframe " +
        "foreignobject ForeignObject TITLE Desc").split(" ").map((name) => `<${name}>`),
    ...("SCRIPT TITLE DIV P BR UL A TD FORM Select FOREIGNOBJECT Desc").split(" ").map((name) => `</${name}>`),
    "<IMG SRC=X>", "<P>text</P>",
    // Only A-Z fold: these names differ. \u212a is the Kelvin sign.
    "<x-Ä>", "<x-ä>", "<X-Ä>", "</x-Ä>", "</x-ä>", "<lin\u212a>", "</lin\u212a>", "<bloc\u212aquote>", "</blockquote>",
    // Select content and buttons: implied ends that the published adapter lacks.
    "<button>", "<select>", "<option>", "<optgroup>", "<textarea>", "<datalist>", "<output>", "<input>", "<hr>",
    "<BUTTON>", "<SELECT>", "<OPTION>", "<INPUT A=1>", "</select>", "</option>", "</button>", "</optgroup>",
    "<select><option>A", "<select><button>", "<select><option>A<p>P", "<select><div><option>A</option></div><input>",
    "<select><option>A<select>", "<button><div><button>A", "<button><select><button>", "<table><td><select><option>",
    "<optgroup label=g>", "<input type=hidden>",
    // In HTML content a CDATA section is a bogus comment that ends at the next '>'.
    "<![CDATA[x]]>", "<![CDATA[", "<![CDATA[x>", "<![CDATA[a>b]]>", "<![CDATA[<div>", "<![CDATA[>", "<svg><![CDATA[x",
    "<mi><![CDATA[x", "<desc><![CDATA[x",
    // HTML integration points are foreign elements themselves and close on `/>`.
    "<title/>", "<desc/>", "<foreignObject/>", "<mi/>", "<annotation-xml/>",
    // Foreign roots enter SVG/MathML mode where HTML breakout tags close them.
    "<svg>", "<math>",
    "<p>", "<P>", "<center>", "<dialog>", "<dir>", "<hgroup>", "<listing>", "<menu>", "<search>", "<summary>",
    "<ul><li><p>a<li>b", "<dl><dt><p>c<dd>d", "<p>text<hgroup>", "<p>text<listing>",
    "<thead>", "<tbody>", "<tfoot>", "<th>", "<TH>", "<TBODY>", "</table>", "</td>", "</th>", "</tbody>",
    // An unfinished instruction can consume the opening <table>, leaving
    // even a balanced fragment's <thead> to close a preceding cell.
    "<table><thead><tr><th>H</th></tr></thead></table>", "<td><?x<table><thead>",
    "<tr><td>A<th>B", "<tfoot><tr><td>F<tbody>", "<tbody><tr><td>B<thead>", "<thead><tr><th>H<tfoot>",
    "<", "<<", "/", "<!", "<?", "</x", "<x", "<x ", "<x a", "<x a=", '<x a="', '<x a="v', "<x a=b", "<div a='>'",
    "<x/", "</x/", "</x ", "<scr", "<script", "<Svg>", "<sVg>", "<MATH>", "<MaTh>", "</SVG>", "</Math>", "<SVg/>",
    "</x/<!y>", "</x <!y>", "</x/<?y?>", "</x >", "</script >", "</x a=b>", "</b/<!->", "<!y>", "<?y?>",
    "&Afr;", "&acE;", "&NotEqualTilde;", "&acE;<![CDATA[", "<![CDATA[</b>",
]);

const optionSets = [
    {}, { xmlMode: true }, { sourceLocations: true }, { lowerCaseTags: true }, { lowerCaseAttributeNames: true },
    { lowerCaseTags: true, lowerCaseAttributeNames: true }, { decodeEntities: true }, { recognizeNoValueAttribute: true },
    { recognizeSelfClosing: true }, { recognizeCDATA: true },
    { xmlMode: true, decodeEntities: true }, { xmlMode: true, sourceLocations: true }, { xmlMode: true, recognizeCDATA: false },
    { xmlMode: true, lowerCaseTags: true, lowerCaseAttributeNames: true }, { xmlMode: true, recognizeSelfClosing: false },
    { sourceLocations: true, decodeEntities: true }, { sourceLocations: true, lowerCaseTags: true },
    { sourceLocations: true, recognizeNoValueAttribute: true }, { decodeEntities: true, recognizeNoValueAttribute: true },
    { recognizeSelfClosing: true, recognizeCDATA: true }, { lowerCaseTags: true, recognizeSelfClosing: true, recognizeCDATA: true },
    { recognizeCDATA: true, decodeEntities: true }, { sourceLocations: true, recognizeSelfClosing: true, recognizeCDATA: true },
    { lowerCaseTags: true, decodeEntities: true, recognizeCDATA: true, sourceLocations: true },
    { directives: [{ name: "!custom", start: "<", end: ">" }] },
    { directives: [{ name: "?php", start: "<", end: ">" }, { name: "!entity", start: "<", end: ">" }] },
    { directives: [{ name: /^!/, start: "[", end: "]" }] },
    { directives: [{ name: "?pi", start: "", end: "" }] },
    { directives: [{ name: "!doctype", start: "<!", end: ">" }] },
    { xmlMode: true, sourceLocations: true, directives: [{ name: "?xml", start: "<", end: ">" }] },
    { xmlMode: true, decodeEntities: true, directives: [{ name: /^\?/, start: "<", end: ">" }] },
    {
        sourceLocations: true, decodeEntities: true, lowerCaseTags: true, lowerCaseAttributeNames: true,
        recognizeNoValueAttribute: true, directives: [{ name: "!doctype", start: "<", end: ">" }],
    },
    { directives: [{ name: "doctype", start: "<!", end: ">" }] },
];

function random(seed) {
    return (limit) => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return Math.floor((seed / 0x100000000) * limit);
    };
}

function run(mode, tokens, reference) {
    let matches = 0;
    for (const seed of seeds) {
        const pick = random(seed);
        for (let n = 0; n < runs; n++) {
            const parts = Array.from({ length: 1 + pick(24) }, () => tokens[pick(tokens.length)]);
            const html = parts.join("");
            for (const options of optionSets) {
                try {
                    const expected = reference(html, options);
                    const actual = parse(html, options);
                    const problem = difference(expected, actual);
                    if (problem) throw new Error(problem);
                    matches++;
                } catch (error) {
                    console.error(`${mode} seed=${seed} run=${n + 1}`, JSON.stringify(html), inspect(options));
                    throw error;
                }
            }
        }
    }
    console.log(`fuzz ${mode}: ${matches} exact, ${optionSets.length} option sets`);
}

run("strict", strict, parser);
run("full", full, extended);
