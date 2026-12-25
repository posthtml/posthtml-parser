"use strict";

// An HTML integration point in SVG or MathML is a foreign element itself, so
// browsers close it on `/>` and keep the enclosing element in foreign content.
// The published adapter switches to HTML before checking `/>`, leaving the
// integration point open and swallowing subsequent foreign siblings.
module.exports = function foreignSelfClosing(locations) {
    function node(tag, from, to, ...content) {
        const element = { tag };
        if (locations) element.location = { start: { line: 1, column: from }, end: { line: 1, column: to } };
        if (content.length) element.content = content;
        return element;
    }

    const cases = new Map();
    cases.set("<svg><title/><rect/><circle/></svg>", [
        [node("svg", 1, 35, node("title", 6, 29, node("rect", 14, 29, node("circle", 21, 29))))],
        [node("svg", 1, 35, node("title", 6, 13), node("rect", 14, 20), node("circle", 21, 29))],
    ]);
    cases.set("<svg><desc/><path/></svg>", [
        [node("svg", 1, 25, node("desc", 6, 19, node("path", 13, 19)))],
        [node("svg", 1, 25, node("desc", 6, 12), node("path", 13, 19))],
    ]);
    cases.set("<svg><foreignObject/><g/></svg>", [
        [node("svg", 1, 31, node("foreignObject", 6, 25, node("g", 22, 25)))],
        [node("svg", 1, 31, node("foreignObject", 6, 21), node("g", 22, 25))],
    ]);
    cases.set("<math><mi/><mo>+</mo><mn>1</mn></math>", [
        [node("math", 1, 38, node("mi", 7, 31, node("mo", 12, 21, "+"), node("mn", 22, 31, "1")))],
        [node("math", 1, 38, node("mi", 7, 11), node("mo", 12, 21, "+"), node("mn", 22, 31, "1"))],
    ]);
    cases.set("<math><annotation-xml/><mi>x</mi></math>", [
        [node("math", 1, 40, node("annotation-xml", 7, 33, node("mi", 24, 33, "x")))],
        [node("math", 1, 40, node("annotation-xml", 7, 23), node("mi", 24, 33, "x"))],
    ]);
    cases.set("<svg><title/>text</svg>", [
        [node("svg", 1, 23, node("title", 6, 17, "text"))],
        [node("svg", 1, 23, node("title", 6, 13), "text")],
    ]);
    return cases;
};
