"use strict";

// The development suite asserts close-before-open event order. Pin its
// observable AST equivalent alongside the published adapter's nested trees.
module.exports = function impliedClosures(locations) {
    function node(tag, from, to, ...content) {
        const element = { tag };
        if (locations) element.location = { start: { line: 1, column: from }, end: { line: 1, column: to } };
        element.content = content;
        return element;
    }

    const cases = new Map();
    const row = (...cells) => [node("table", 1, 34, node("tr", 8, 26, ...cells))];
    const header = node("th", 17, 21, "B");
    cases.set("<table><tr><td>A<th>B</tr></table>", [
        row(node("td", 12, 21, "A", header)),
        row(node("td", 12, 16, "A"), header),
    ]);

    for (const [first, a, second, cell, b] of [
        ["tfoot", "F", "tbody", "td", "B"],
        ["tbody", "B", "thead", "th", "H"],
    ]) {
        const html = `<table><${first}><tr><td>${a}<${second}><tr><${cell}>${b}</table>`;
        const next = node(second, 24, 39, node("tr", 31, 39, node(cell, 35, 39, b)));
        const section = (end, ...content) => node(first, 8, end, node("tr", 15, end, node("td", 19, end, ...content)));
        cases.set(html, [[node("table", 1, 47, section(39, a, next))], [node("table", 1, 47, section(23, a), next)]]);
    }

    for (const [tag, html] of [
        ["listing", "<p>text<listing>inner"],
        ["hgroup", "<p>text<hgroup>inner</hgroup>"],
    ]) {
        const block = node(tag, 8, html.length, "inner");
        cases.set(html, [[node("p", 1, html.length, "text", block)], [node("p", 1, 7, "text"), block]]);
    }

    const item = node("li", 13, 17, "b");
    const definition = node("dd", 35, 39, "d");
    cases.set("<ul><li><p>a<li>b</ul><dl><dt><p>c<dd>d</dl>", [
        [
            node("ul", 1, 22, node("li", 5, 17, node("p", 9, 17, "a", item))),
            node("dl", 23, 44, node("dt", 27, 39, node("p", 31, 39, "c", definition))),
        ],
        [
            node("ul", 1, 22, node("li", 5, 12, node("p", 9, 12, "a")), item),
            node("dl", 23, 44, node("dt", 27, 34, node("p", 31, 34, "c")), definition),
        ],
    ]);
    return cases;
};
