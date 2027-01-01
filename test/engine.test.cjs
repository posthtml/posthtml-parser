"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const path = require("node:path");
const entry = require.resolve(process.env.POSTHTML_PARSER_PACKAGE || "..");
const { parser } = require(entry);
const names = require(path.join(path.dirname(entry), "entities.json"));
const { difference } = require("../bench/inputs.cjs");
const impliedClosures = require("./fixtures/implied-closures.cjs");
const selectContent = require("./fixtures/select-content.cjs");
const cdataSections = require("./fixtures/cdata-sections.cjs");
const foreignSelfClosing = require("./fixtures/foreign-self-closing.cjs");
const mixedCase = require("./fixtures/mixed-case.cjs");

test("a deep miss does not corrupt repeated names, forms or foreign contexts", () => {
    const depth = 4000;
    const html =
        "<svg><foreignObject><form>" +
        "<div>".repeat(depth) +
        "</missing><form>".repeat(depth) +
        "<i>x</i>" +
        "</div>".repeat(depth) +
        "</form></foreignObject><path/></svg><script><b>text</b></script>";
    const [svg, script] = parser(html);
    let node = svg.content[0].content[0];
    assert.equal(node.tag, "form");
    for (let i = 0; i < depth; i++) {
        assert.equal(node.content.length, 1);
        node = node.content[0];
        assert.equal(node.tag, "div");
    }
    assert.deepEqual(node.content, [{ tag: "i", content: ["x"] }]);
    assert.deepEqual(svg.content[1], { tag: "path" });
    assert.deepEqual(script, { tag: "script", content: ["<b>text</b>"] });
});

test("HTML named references match the complete WHATWG table as text and attributes", () => {
    const source = require("../src/engine/entities.source.json");
    assert.equal(Object.keys(names).length, 2231);
    for (const [name, characters] of Object.entries(names)) {
        assert.equal(source[name].characters, characters, name);
        const [node] = parser(`<b title="${name}">${name}</b>`, { decodeEntities: true });
        assert.equal(node.attrs.title, characters, name);
        assert.deepEqual(node.content, [characters], name);
    }
});

test("the compact entity table is a faithful projection of the WHATWG snapshot", () => {
    const source = require("../src/engine/entities.source.json");
    assert.deepEqual(Object.keys(names), Object.keys(source));
    for (const [name, entry] of Object.entries(source)) assert.equal(names[name], entry.characters, name);
    // `codepoints` are deliberately not shipped: the engine never reads them.
    assert.ok(Object.values(names).every((value) => typeof value === "string"));
});

test("top-level entity boundaries, legacy suffixes and XML references", () => {
    const decodeEntities = true;
    assert.deepEqual(parser("a&Afr;&#x1D504;&acE;", { decodeEntities }), ["a", "\ud835", "\udd04", "𝔄", "∾", "̳"]);
    const html = '<x a="&copy=1 &ampx &copy!">&copycat &#128; &#0; &#xD800; &#1114112;</x>';
    assert.deepEqual(parser(html, { decodeEntities }), [
        { tag: "x", attrs: { a: "&copy=1 &ampx ©!" }, content: ["©cat € � � �"] },
    ]);
    assert.deepEqual(parser("&amp;&amp &#128; &copy;", { decodeEntities, xmlMode: true }), [
        "&",
        "&amp ",
        "\x80",
        " &copy;",
    ]);
    assert.deepEqual(parser("<title><&copy &copy;</title><script>&copy;</script>", { decodeEntities }), [
        { tag: "title", content: ["<&copy ©"] },
        { tag: "script", content: ["&copy;"] },
    ]);
});

test("attribute scanning keeps duplicate, slash and equals rules separate", () => {
    assert.deepEqual(parser('<a =x //id="one" id="two" href=/a/b/>'), [
        { tag: "a", attrs: { "=x": "", id: "one", href: "/a/b/" } },
    ]);
    assert.deepEqual(
        parser('<input A="no" a b="" __proto__="x">', {
            lowerCaseAttributeNames: true,
            recognizeNoValueAttribute: true,
        }),
        [{ tag: "input", attrs: { a: true, b: "" } }],
    );
});

test("HTML closes cells, sections and paragraphs before opening siblings; XML preserves nesting", () => {
    for (const sourceLocations of [false, true]) {
        for (const [html, [nested, siblings]] of impliedClosures(sourceLocations)) {
            assert.deepEqual(parser(html, { sourceLocations }), siblings, html);
            assert.deepEqual(parser(html, { sourceLocations, xmlMode: true }), nested, html);
        }
    }
});

test("select content and nested buttons respect enclosing elements", () => {
    for (const sourceLocations of [false, true]) {
        for (const [html, [, browser]] of selectContent(sourceLocations)) {
            assert.deepEqual(parser(html, { sourceLocations }), browser, html);
        }
    }
    // XML has no implied end tags: the second select stays open inside the first.
    assert.deepEqual(parser("<select><option>A</option><select><option>B</option>", { xmlMode: true }), [
        { tag: "select", content: [{ tag: "option", content: ["A"] }, { tag: "select", content: [{ tag: "option", content: ["B"] }] }] },
    ]);
    // A foreign root is a boundary for these rules.
    assert.deepEqual(parser("<select><svg><input>"), [{ tag: "select", content: [{ tag: "svg", content: [{ tag: "input" }] }] }]);
    assert.deepEqual(parser("<button><svg><button>A"), [{ tag: "button", content: [{ tag: "svg", content: [{ tag: "button", content: ["A"] }] }] }]);
    // Outside a select, hr leaves the option open.
    assert.deepEqual(parser("<option>A<hr>"), [{ tag: "option", content: ["A", { tag: "hr" }] }]);
    assert.deepEqual(parser("<select><option>A</option><optgroup label=g><button>B</button><option>C"), [
        { tag: "select", content: [{ tag: "option", content: ["A"] }, { tag: "optgroup", attrs: { label: "g" }, content: [{ tag: "button", content: ["B"] }, { tag: "option", content: ["C"] }] }] },
    ]);
});

test("select scope survives deep wrappers, nested buttons, and template boundaries", () => {
    const depth = 8000;
    const html = "<select>" + "<div>".repeat(depth) + "<option>x".repeat(depth) + "</div>".repeat(depth) +
        "<template><select><option>inner</select></template><button><span><input>";
    const [select, input] = parser(html);
    let wrapper = select;
    for (let i = 0; i < depth; i++) wrapper = wrapper.content[0];
    assert.equal(wrapper.content.length, depth);
    assert.deepEqual(wrapper.content.at(-1), { tag: "option", content: ["x"] });
    assert.deepEqual(select.content.slice(1), [
        { tag: "template", content: [{ tag: "select", content: [{ tag: "option", content: ["inner"] }] }] },
        { tag: "button", content: [{ tag: "span" }] },
    ]);
    assert.deepEqual(input, { tag: "input" });
});

test("CDATA sections in HTML content follow browsers", () => {
    for (const sourceLocations of [false, true]) {
        for (const recognizeCDATA of [false, true]) {
            for (const [html, [, browser]] of cdataSections(sourceLocations, recognizeCDATA)) {
                assert.deepEqual(parser(html, { sourceLocations, recognizeCDATA }), browser, html);
            }
        }
    }
    // An unclosed section in foreign content runs to the end and gets its delimiter back.
    assert.deepEqual(parser("<svg><![CDATA[x"), [{ tag: "svg", content: ["<![CDATA[x]]>"] }]);
    assert.deepEqual(parser("<svg><![CDATA["), [{ tag: "svg" }]);
    // With the option an unclosed section is plain text, as a closed one is.
    assert.deepEqual(parser("<b><![CDATA[x", { recognizeCDATA: true }), [{ tag: "b", content: ["x"] }]);
    // An integration point is a foreign element itself, so a section there is text.
    // Its children are HTML elements, so a section inside them is a comment.
    assert.deepEqual(parser("<math><mi><b><![CDATA[x<y]]></b></mi></math>"), [
        { tag: "math", content: [{ tag: "mi", content: [{ tag: "b", content: ["<!--[CDATA[x<y]]-->"] }] }] },
    ]);
    assert.deepEqual(parser("<svg><foreignObject><desc><![CDATA[x<y]]></desc></foreignObject></svg>"), [
        { tag: "svg", content: [{ tag: "foreignObject", content: [{ tag: "desc", content: ["<!--[CDATA[x<y]]-->"] }] }] },
    ]);
    assert.deepEqual(parser("<mi><![CDATA[x<y]]></mi>"), [{ tag: "mi", content: ["<!--[CDATA[x<y]]-->"] }]);
    assert.deepEqual(parser("<svg><title><![CDATA[x<y]]></title></svg>"), [
        { tag: "svg", content: [{ tag: "title", content: ["<![CDATA[x<y]]>"] }] },
    ]);
});

test("self-closing HTML integration points close in foreign content and keep foreign mode", () => {
    for (const sourceLocations of [false, true]) {
        for (const [html, [, browser]] of foreignSelfClosing(sourceLocations)) {
            assert.deepEqual(parser(html, { sourceLocations }), browser, html);
            assert.deepEqual(parser(html, { sourceLocations, xmlMode: true }), browser, html);
        }
    }
    // Remaining MathML text integration points and mixed-case roots.
    for (const tag of ["mo", "mn", "ms", "mtext"]) {
        assert.deepEqual(parser(`<math><${tag}/><mi>x</mi></math>`), [
            { tag: "math", content: [{ tag }, { tag: "mi", content: ["x"] }] },
        ]);
    }
    assert.deepEqual(parser("<SVG><title/><g/></SVG>"), [
        { tag: "SVG", content: [{ tag: "title" }, { tag: "g" }] },
    ]);
    assert.deepEqual(parser("<MaTh><mi/><mn>1</mn></MaTh>"), [
        { tag: "MaTh", content: [{ tag: "mi" }, { tag: "mn", content: ["1"] }] },
    ]);
    assert.deepEqual(parser("<svg><foreignObject/><TITLE/><g/></svg>", { lowerCaseTags: true }), [
        { tag: "svg", content: [{ tag: "foreignobject" }, { tag: "title" }, { tag: "g" }] },
    ]);
    // Foreign mode stays active after a self-closing integration point.
    assert.deepEqual(parser("<svg><title/><![CDATA[x]]></svg>"), [
        { tag: "svg", content: [{ tag: "title" }, "<![CDATA[x]]>"] },
    ]);
    assert.deepEqual(parser("<svg><foreignObject/><plaintext>x</plaintext></svg>"), [
        { tag: "svg", content: [{ tag: "foreignObject" }, { tag: "plaintext", content: ["x"] }] },
    ]);
    assert.deepEqual(parser("<svg><desc/><script><g/></script></svg>"), [
        { tag: "svg", content: [{ tag: "desc" }, { tag: "script", content: [{ tag: "g" }] }] },
    ]);
    // Outside foreign content, inside an open integration point, or with XML
    // self-closing disabled, the slash does not close the element.
    assert.deepEqual(parser("<title/><div></div>"), [{ tag: "title", content: ["<div></div>"] }]);
    assert.deepEqual(parser("<desc/>x"), [{ tag: "desc", content: ["x"] }]);
    assert.deepEqual(parser("<mi/>x"), [{ tag: "mi", content: ["x"] }]);
    assert.deepEqual(parser("<svg><foreignObject><title/>x</foreignObject></svg>"), [
        { tag: "svg", content: [{ tag: "foreignObject", content: [{ tag: "title", content: ["x</foreignObject></svg>"] }] }] },
    ]);
    assert.deepEqual(parser("<svg><title><div/>x</title></svg>"), [
        { tag: "svg", content: [{ tag: "title", content: [{ tag: "div", content: ["x"] }] }] },
    ]);
    assert.deepEqual(parser("<svg><title/><rect/></svg>", { xmlMode: true, recognizeSelfClosing: false }), [
        { tag: "svg", content: [{ tag: "title", content: [{ tag: "rect" }] }] },
    ]);
});

test("HTML breakout start tags close foreign content like browsers", () => {
    assert.deepEqual(parser("<svg><g/><img/></svg>"), [
        { tag: "svg", content: [{ tag: "g" }] },
        { tag: "img" },
    ]);
    assert.deepEqual(parser("<svg><g/><p>x</p></svg>"), [
        { tag: "svg", content: [{ tag: "g" }] },
        { tag: "p", content: ["x"] },
    ]);
    assert.deepEqual(parser("<svg><br/></svg>"), [{ tag: "svg" }, { tag: "br" }]);
    assert.deepEqual(parser("<math><mi/><b>x</b></math>"), [
        { tag: "math", content: [{ tag: "mi" }] },
        { tag: "b", content: ["x"] },
    ]);
    assert.deepEqual(parser("<svg><g><span>x</span></g></svg>"), [
        { tag: "svg", content: [{ tag: "g" }] },
        { tag: "span", content: ["x"] },
    ]);
    // Nested foreign roots are all closed before the HTML tag is reopened.
    assert.deepEqual(parser("<svg><g><math><mrow><i>x</i></mrow></math></g></svg>"), [
        { tag: "svg", content: [{ tag: "g", content: [{ tag: "math", content: [{ tag: "mrow" }] }] }] },
        { tag: "i", content: ["x"] },
    ]);
    // Only <font> with a color, face or size attribute breaks out.
    assert.deepEqual(parser("<svg><font color=red>x</font></svg>"), [
        { tag: "svg" },
        { tag: "font", attrs: { color: "red" }, content: ["x"] },
    ]);
    assert.deepEqual(parser("<svg><font size=4>x</font></svg>"), [
        { tag: "svg" },
        { tag: "font", attrs: { size: "4" }, content: ["x"] },
    ]);
    assert.deepEqual(parser("<svg><font>x</font></svg>"), [
        { tag: "svg", content: [{ tag: "font", content: ["x"] }] },
    ]);
    // Content inside an integration point is already parsed as HTML.
    assert.deepEqual(parser("<math><mi><b>x</b></mi></math>"), [
        { tag: "math", content: [{ tag: "mi", content: [{ tag: "b", content: ["x"] }] }] },
    ]);
    assert.deepEqual(parser("<svg><foreignObject><div>x</div></foreignObject></svg>"), [
        { tag: "svg", content: [{ tag: "foreignObject", content: [{ tag: "div", content: ["x"] }] }] },
    ]);
    assert.deepEqual(parser("<svg><g/><IMG/></svg>", { lowerCaseTags: true }), [
        { tag: "svg", content: [{ tag: "g" }] },
        { tag: "img" },
    ]);
    assert.deepEqual(parser("<svg><g/><img/></svg>", { sourceLocations: true }), [
        {
            tag: "svg",
            location: { start: { line: 1, column: 1 }, end: { line: 1, column: 9 } },
            content: [{ tag: "g", location: { start: { line: 1, column: 6 }, end: { line: 1, column: 9 } } }],
        },
        { tag: "img", location: { start: { line: 1, column: 10 }, end: { line: 1, column: 15 } } },
    ]);
});

test("a paragraph ends before block, list and text-only starts", () => {
    for (const tag of ["center", "dialog", "dir", "menu", "search", "summary", "dt", "xmp"]) {
        assert.deepEqual(
            parser(`<p>before<${tag}>after`),
            [{ tag: "p", content: ["before"] }, { tag, content: ["after"] }],
            tag,
        );
    }
    assert.deepEqual(parser("<p>before<plaintext><b>raw"), [
        { tag: "p", content: ["before"] },
        { tag: "plaintext", plaintext: true, content: ["<b>raw"] },
    ]);
    assert.deepEqual(parser("<p>before<summary-item>after"), [
        { tag: "p", content: ["before", { tag: "summary-item", content: ["after"] }] },
    ]);
});

test("a new section closes the preceding cell, row and section at the same source position", () => {
    const html = "<TABLE><THEAD><TR><TH>😀\nH<TFOOT id=end><TR><TD>F</TABLE>";
    const [table] = parser(html, { lowerCaseTags: true, sourceLocations: true });
    const [head, foot] = table.content;
    const [row] = head.content;
    const [cell] = row.content;
    for (const node of [head, row, cell]) assert.deepEqual(node.location.end, { line: 2, column: 1 });
    assert.deepEqual(cell.content, ["😀\nH"]);
    assert.equal(foot.tag, "tfoot");
    assert.deepEqual(foot.attrs, { id: "end" });
    assert.deepEqual(foot.location.start, { line: 2, column: 2 });
});

test("recovery in a nested table stops at that table", () => {
    const [outer] = parser("<table><tr><td>A<table><tr><td>B<tbody><tr><th>C</table>D<th>E</table>");
    const [cell, header] = outer.content[0].content;
    assert.deepEqual(cell.content, [
        "A",
        {
            tag: "table",
            content: [
                { tag: "tr", content: [{ tag: "td", content: ["B"] }] },
                { tag: "tbody", content: [{ tag: "tr", content: [{ tag: "th", content: ["C"] }] }] },
            ],
        },
        "D",
    ]);
    assert.deepEqual(header, { tag: "th", content: ["E"] });
    // The instruction consumes <table>, so there is no inner boundary.
    assert.deepEqual(parser("<td><?x<table><thead>"), [{ tag: "td" }, { tag: "thead" }]);
});

test("foreign content uses canonical SVG names for matching and lower case for output", () => {
    const tree = parser("<svg><foreignObject><p>foo</foreignObject><linearGradient/></svg>", { lowerCaseTags: true });
    assert.deepEqual(tree, [
        {
            tag: "svg",
            content: [{ tag: "foreignobject", content: [{ tag: "p", content: ["foo"] }] }, { tag: "lineargradient" }],
        },
    ]);
    assert.deepEqual(parser("<foreignObject><svg></foreignObject><path/>", { lowerCaseTags: true }), [
        { tag: "foreignobject", content: [{ tag: "svg", content: [{ tag: "path" }] }] },
    ]);
});

test("HTML recognizes mixed-case SVG and MathML without rewriting the source names", () => {
    for (const tag of ["SVG", "MaTh"]) {
        const tree = parser(`<${tag}><plaintext></plaintext><g/></${tag.toLowerCase()}><p>after</p>`);
        assert.deepEqual(tree, [
            { tag, content: [{ tag: "plaintext" }, { tag: "g" }] },
            { tag: "p", content: ["after"] },
        ]);
        assert.deepEqual(parser(`<${tag}><script><g/></script><![CDATA[x]]></${tag}>`), [
            { tag, content: [{ tag: "script", content: [{ tag: "g" }] }, "<![CDATA[x]]>"] },
        ]);
    }
    const nested = parser("<SVG><math><SvG/></MATH><path/></svg><plaintext>raw");
    assert.deepEqual(nested, [
        { tag: "SVG", content: [{ tag: "math", content: [{ tag: "SvG" }] }, { tag: "path" }] },
        { tag: "plaintext", plaintext: true, content: ["raw"] },
    ]);
    assert.deepEqual(parser("<SVG></svg><p/>", { xmlMode: true }), [{ tag: "SVG", content: [{ tag: "p" }] }]);
    assert.deepEqual(parser("<svg></Math><g/></svg>"), [{ tag: "svg", content: [{ tag: "g" }] }]);
});

test("HTML matches tag names in any letter case and keeps the source spelling", () => {
    for (const sourceLocations of [false, true]) {
        for (const [html, [, expected]] of mixedCase(sourceLocations)) {
            assert.deepEqual(parser(html, { sourceLocations }), expected, html);
        }
    }
    assert.deepEqual(parser('<script src="a.js"></SCRIPT><A href="b">c</a>d'), [
        { tag: "script", attrs: { src: "a.js" } },
        { tag: "A", attrs: { href: "b" }, content: ["c"] },
        "d",
    ]);
    // The nearest element ends, not the nearest one with the same spelling.
    assert.deepEqual(parser("<DIV><div>a</DIV>b</div>c"), [
        { tag: "DIV", content: [{ tag: "div", content: ["a"] }, "b"] },
        "c",
    ]);
    assert.deepEqual(parser("<TABLE><tr><TD>a<td>b</TABLE>c"), [
        {
            tag: "TABLE",
            content: [
                {
                    tag: "tr",
                    content: [
                        { tag: "TD", content: ["a"] },
                        { tag: "td", content: ["b"] },
                    ],
                },
            ],
        },
        "c",
    ]);
    assert.deepEqual(parser("<FORM><form>a</form>b"), [{ tag: "FORM", content: ["a"] }, "b"]);
    assert.deepEqual(parser("<SELECT><Option>a<option>b<INPUT>c"), [
        {
            tag: "SELECT",
            content: [
                { tag: "Option", content: ["a"] },
                { tag: "option", content: ["b"] },
            ],
        },
        { tag: "INPUT" },
        "c",
    ]);
    assert.deepEqual(parser("a</BR>b</P>"), ["a", { tag: "BR" }, "b", { tag: "P" }]);
    assert.deepEqual(parser("<svg><TITLE>a<b>b</b></title><LinearGradient></lineargradient><g/></svg>"), [
        {
            tag: "svg",
            content: [
                { tag: "TITLE", content: ["a", { tag: "b", content: ["b"] }] },
                { tag: "LinearGradient" },
                { tag: "g" },
            ],
        },
    ]);
    // Names are also folded once a deep document uses the index.
    const depth = 200;
    assert.deepEqual(parser("<DIV>".repeat(depth) + "<i>" + "</div>".repeat(depth) + "<p>after"), [
        ...parser("<DIV>".repeat(depth) + "<i>"),
        { tag: "p", content: ["after"] },
    ]);
    // XML names are case-sensitive.
    assert.deepEqual(parser("<a><A>b</A><BR>c</BR></a>", { xmlMode: true }), [
        { tag: "a", content: [{ tag: "A", content: ["b"] }, { tag: "BR", content: ["c"] }] },
    ]);
    assert.deepEqual(parser("<a>b</A>c", { xmlMode: true }), [{ tag: "a", content: ["bc"] }]);
});

test("HTML folds only A-Z when it matches tag names", () => {
    assert.deepEqual(parser("<x-Ä>a</x-ä>b</x-Ä>"), [{ tag: "x-Ä", content: ["ab"] }]);
    assert.deepEqual(parser("<X-Ä>a</x-Ä>b"), [{ tag: "X-Ä", content: ["a"] }, "b"]);
    // The Kelvin sign is not a "k", so this is neither a void element nor an HTML breakout.
    assert.deepEqual(parser("<lin\u212a>text</lin\u212a>after"), [{ tag: "lin\u212a", content: ["text"] }, "after"]);
    assert.deepEqual(parser("<svg><bloc\u212aquote>a</svg>b"), [
        { tag: "svg", content: [{ tag: "bloc\u212aquote", content: ["a"] }] },
        "b",
    ]);
    // lowerCaseTags still rewrites every letter.
    assert.deepEqual(parser("<x-Ä>a</x-ä>b", { lowerCaseTags: true }), [{ tag: "x-ä", content: ["a"] }, "b"]);
});

test("case folding, entity decoding and locations work together in XML", () => {
    const tree = parser('<?x?><Root VALUE="1 &amp; 2" flag/>', {
        xmlMode: true,
        lowerCaseTags: true,
        lowerCaseAttributeNames: true,
        sourceLocations: true,
        recognizeNoValueAttribute: true,
        decodeEntities: true,
    });
    assert.deepEqual(tree, [
        {
            tag: "root",
            attrs: { value: "1 & 2", flag: true },
            location: { start: { line: 1, column: 6 }, end: { line: 1, column: 35 } },
        },
    ]);
});

test("malformed comments and unmatched end tags preserve text boundaries", () => {
    assert.deepEqual(parser("<!-->x<!--->y<!--a--!>"), ["<!---->", "x", "<!---->", "y", "<!--a-->"]);
    assert.deepEqual(parser("a</>b</ wrong>c</"), ["a", "b", "<!-- wrong-->", "c", "</"]);
    assert.deepEqual(parser("</><?pi?>"), ["<!--?pi?-->"]);
    assert.deepEqual(parser("</><!foo>"), ["<!--foo-->"]);
    assert.deepEqual(parser("text</ broken"), ["text", "<!-- broken-->"]);
    assert.deepEqual(parser("a<!-- foo--!"), ["a", "<!-- foo-->"]);
    assert.deepEqual(parser("<a><b>content</a></p></br>"), [
        { tag: "a", content: [{ tag: "b", content: ["content"] }] },
        { tag: "p" },
        { tag: "br" },
    ]);
});

test("unterminated declarations and CDATA have separate HTML and XML recovery rules", () => {
    assert.deepEqual(parser("<x><![CDATA[unfinished"), [{ tag: "x", content: ["<!--[CDATA[unfinished-->"] }]);
    assert.deepEqual(parser("<x>text<!DOCTYPE"), [{ tag: "x", content: ["text"] }]);
    assert.deepEqual(parser("<![CDATA[multi\nline", { xmlMode: true }), ["multi\nline"]);
    assert.deepEqual(parser("<![CDATA[", { xmlMode: true }), []);
    assert.deepEqual(parser("<svg><![CDATA[<![CDATA[x]]></svg>"), [{ tag: "svg", content: ["<![CDATA[x"] }]);
    assert.deepEqual(parser("<svg></><![CDATA[x]]></svg>"), [{ tag: "svg", content: ["x"] }]);
    assert.deepEqual(parser("<?abc no end", { xmlMode: true }), ["abc no end"]);
    assert.deepEqual(parser("<!unfinished", { xmlMode: true }), ["unfinished"]);
});

test("locations count UTF-16 columns and restore HTML after a self-closing SVG", () => {
    const tree = parser("😀<svg/>\r\n<p>a<div>b", { sourceLocations: true });
    assert.deepEqual(tree[1].location, { start: { line: 1, column: 3 }, end: { line: 1, column: 8 } });
    assert.deepEqual(tree[3].location, { start: { line: 2, column: 1 }, end: { line: 2, column: 4 } });
    assert.deepEqual(tree[4].location, { start: { line: 2, column: 5 }, end: { line: 2, column: 10 } });
});

test("an opening name closes its implied parent before an unfinished attribute", () => {
    const [outer] = parser('<b><p><div a=">', { sourceLocations: true });
    assert.deepEqual(outer.location.end, { line: 1, column: 11 });
    assert.deepEqual(outer.content, [
        { tag: "p", location: { start: { line: 1, column: 4 }, end: { line: 1, column: 6 } } },
    ]);
    const [form] = parser('<form><p><form a=">', { sourceLocations: true });
    assert.deepEqual(form.content[0].location.end, form.location.end);
});

test("discarded fragments preserve the end position of open ancestors", () => {
    for (const xmlMode of [false, true]) {
        const options = { sourceLocations: true, xmlMode };
        for (const tail of ["<x/", "</x a=b", "<x / "]) {
            const [node] = parser(`<b>\n<i>${tail}`, options);
            assert.deepEqual(node.location.end, { line: 2, column: 3 + tail.length }, tail);
            assert.deepEqual(node.content[1].location.end, node.location.end);
            assert.equal(node.content[1].content, undefined);
        }
    }
    const options = { sourceLocations: true };
    for (const tail of ["<x", "<SCR", "<plaintext"]) {
        assert.equal(parser(`<b>${tail}`, options)[0].location.end.column, 3 + tail.length);
    }
    assert.equal(parser("<svg><x", options)[0].location.end.column, 5);
    for (const tail of ["<x", "<!", "<?"]) {
        assert.equal(parser(`<b>${tail}`, { ...options, xmlMode: true })[0].location.end.column, 3);
    }
});

test("source locations include trailing whitespace and the closing angle bracket of end tags", () => {
    for (const xmlMode of [false, true]) {
        const [first, second] = parser("<div>Hi</div\n  ><span>ok</span >", { sourceLocations: true, xmlMode });
        assert.deepEqual(first.location.end, { line: 2, column: 3 });
        assert.deepEqual(second.location, { start: { line: 2, column: 4 }, end: { line: 2, column: 19 } });
    }
});

test("skipped end-tag data cannot reclassify the next comment, directive or text", () => {
    const directives = [{ name: "?php", start: "<", end: ">" }];
    assert.deepEqual(parser("</x/<!y><!--c-->"), ["<!--c-->"]);
    assert.deepEqual(parser("</x/<!y><!--c-->", { xmlMode: true }), ["<!--c-->"]);
    assert.deepEqual(parser("</x/<?y?></3>"), ["<!--3-->"]);
    assert.deepEqual(parser("</x/<!y><?php echo 1; ?>", { directives }), ["<?php echo 1; ?>"]);
    assert.deepEqual(parser("</x ><?php echo 1; ?>", { directives }), ["<?php echo 1; ?>"]);
    assert.deepEqual(parser("</x/<![CDATA[ignored]]>text"), ["text"]);
    assert.deepEqual(parser("<svg></x ><![CDATA[x]]>"), [{ tag: "svg", content: ["<![CDATA[x]]>"] }]);
});

test("a following CDATA section does not split a decoded character", () => {
    const options = { decodeEntities: true };
    assert.deepEqual(parser("<b>&Afr;<![CDATA[x]]></b>", options), [{ tag: "b", content: ["𝔄", "<!--[CDATA[x]]-->"] }]);
    assert.deepEqual(parser("<svg>&acE;<![CDATA[x]]></svg>", options), [{ tag: "svg", content: ["∾̳<![CDATA[x]]>"] }]);
});

test("unfinished tags do not leak fragments at EOF", () => {
    for (const [input, [, expected]] of Object.entries(require("../bench/known-differences.json"))) {
        assert.deepEqual(parser(input), expected, input);
    }
});

test("a custom tokenizer is explicitly unsupported rather than silently ignored", () => {
    assert.throws(() => parser("<p>x", { Tokenizer: class {} }), { code: "PPE_UNSUPPORTED", feature: "Tokenizer" });
});

test("comparison checks empty content and key order even in deep documents", () => {
    const a = parser("<div>".repeat(4000) + "<x a b>");
    const b = parser("<div>".repeat(4000) + "<x b a>");
    assert.match(difference(a, b), /attribute order/);
    assert.match(difference([{ tag: "x", attrs: {} }], [{ attrs: {}, tag: "x" }]), /key order/);
    assert.match(difference([{ tag: "x" }], [{ tag: "x", content: [] }]), /keys/);
});
