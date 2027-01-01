"use strict";

// HTML names match in any letter case, while the tree keeps the source
// spelling. The published adapter compares the spelling, so an end tag, a void
// element or an omitted end tag in another case leaves the element open.
module.exports = function mixedCase(locations) {
    function node(tag, from, to, ...content) {
        const element = { tag };
        if (locations) element.location = { start: { line: 1, column: from }, end: { line: 1, column: to } };
        if (content.length) element.content = content;
        return element;
    }

    function plaintextNode(tag, from, to, text) {
        const element = { tag };
        if (locations) element.location = { start: { line: 1, column: from }, end: { line: 1, column: to } };
        element.plaintext = true;
        element.content = [text];
        return element;
    }

    const cases = new Map();
    cases.set("<svg><foreignobject><plaintext>x</plaintext></foreignobject></svg>", [
        [node("svg", 1, 66, node("foreignobject", 6, 60, node("plaintext", 21, 44, "x")))],
        [
            node(
                "svg",
                1,
                66,
                node(
                    "foreignobject",
                    6,
                    66,
                    plaintextNode("plaintext", 21, 66, "x</plaintext></foreignobject></svg>"),
                ),
            ),
        ],
    ]);
    cases.set("<title>a</TITLE><p>b</p>", [
        [node("title", 1, 24, "a", node("p", 17, 24, "b"))],
        [node("title", 1, 16, "a"), node("p", 17, 24, "b")],
    ]);
    cases.set("<P>a<BR>b</P>", [
        [node("P", 1, 13, "a", node("BR", 5, 9, "b"))],
        [node("P", 1, 13, "a", node("BR", 5, 8), "b")],
    ]);
    cases.set("<ul><li>a<LI>b</ul>", [
        [node("ul", 1, 19, node("li", 5, 14, "a", node("LI", 10, 14, "b")))],
        [node("ul", 1, 19, node("li", 5, 9, "a"), node("LI", 10, 14, "b"))],
    ]);
    // Recorded from the htmlparser2 tests, which lowercase names by default.
    const unknown = node("sCiPt", 132, 161, node("stylee", 139, 161, node("scriptee", 147, 161, node("soo", 157, 161))));
    cases.set(
        "<tItLe><b>foo</b><title></TiTlE><sitle><b></b></sitle><ttyle><b></b></ttyle>" +
            "<sCriPT></scripter</soo</sCript><STyLE></styler</STylE><sCiPt><stylee><scriptee><soo>",
        [
            [
                node(
                    "tItLe",
                    1,
                    161,
                    "<b>foo</b><title>",
                    node("sitle", 33, 54, node("b", 40, 46)),
                    node("ttyle", 55, 76, node("b", 62, 68)),
                    node("sCriPT", 77, 161, "</scripter</soo", node("STyLE", 109, 161, "</styler", unknown)),
                ),
            ],
            [
                node("tItLe", 1, 32, "<b>foo</b><title>"),
                node("sitle", 33, 54, node("b", 40, 46)),
                node("ttyle", 55, 76, node("b", 62, 68)),
                node("sCriPT", 77, 108, "</scripter</soo"),
                node("STyLE", 109, 131, "</styler"),
                unknown,
            ],
        ],
    );
    return cases;
};
