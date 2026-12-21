"use strict";

// Content of a select and nested buttons follow browsers, not the published
// adapter: a button stays inside the select and only ends an open button. For
// each input the first tree is the published adapter's; Chrome 159 and the
// prototype build the second.
module.exports = function selectContent(locations) {
    const cases = [
        [
            "<select><button><selectedcontent></selectedcontent></button><option value=\"pokeball\">Pokeball</option></select>",
            // the published adapter
            [
                { tag: "select", location: { start: { line: 1, column: 1 }, end: { line: 1, column: 8 } } },
                {
                    tag: "button",
                    location: { start: { line: 1, column: 9 }, end: { line: 1, column: 60 } },
                    content: [
                        { tag: "selectedcontent", location: { start: { line: 1, column: 17 }, end: { line: 1, column: 51 } } },
                    ],
                },
                {
                    tag: "option",
                    location: { start: { line: 1, column: 61 }, end: { line: 1, column: 102 } },
                    attrs: { value: "pokeball" },
                    content: ["Pokeball"],
                },
            ],
            // Chrome 159 and the prototype
            [
                {
                    tag: "select",
                    location: { start: { line: 1, column: 1 }, end: { line: 1, column: 111 } },
                    content: [
                        {
                            tag: "button",
                            location: { start: { line: 1, column: 9 }, end: { line: 1, column: 60 } },
                            content: [
                                { tag: "selectedcontent", location: { start: { line: 1, column: 17 }, end: { line: 1, column: 51 } } },
                            ],
                        },
                        {
                            tag: "option",
                            location: { start: { line: 1, column: 61 }, end: { line: 1, column: 102 } },
                            attrs: { value: "pokeball" },
                            content: ["Pokeball"],
                        },
                    ],
                },
            ],
        ],
        [
            "<select><option>A<button>B</button></select>",
            // the published adapter
            [
                {
                    tag: "select",
                    location: { start: { line: 1, column: 1 }, end: { line: 1, column: 17 } },
                    content: [
                        {
                            tag: "option",
                            location: { start: { line: 1, column: 9 }, end: { line: 1, column: 17 } },
                            content: ["A"],
                        },
                    ],
                },
                {
                    tag: "button",
                    location: { start: { line: 1, column: 18 }, end: { line: 1, column: 35 } },
                    content: ["B"],
                },
            ],
            // Chrome 159 and the prototype
            [
                {
                    tag: "select",
                    location: { start: { line: 1, column: 1 }, end: { line: 1, column: 44 } },
                    content: [
                        {
                            tag: "option",
                            location: { start: { line: 1, column: 9 }, end: { line: 1, column: 35 } },
                            content: [
                                "A",
                                {
                                    tag: "button",
                                    location: { start: { line: 1, column: 18 }, end: { line: 1, column: 35 } },
                                    content: ["B"],
                                },
                            ],
                        },
                    ],
                },
            ],
        ],
        [
            "<select><button>A<button>B</button>",
            // the published adapter
            [
                { tag: "select", location: { start: { line: 1, column: 1 }, end: { line: 1, column: 8 } } },
                {
                    tag: "button",
                    location: { start: { line: 1, column: 9 }, end: { line: 1, column: 17 } },
                    content: ["A"],
                },
                {
                    tag: "button",
                    location: { start: { line: 1, column: 18 }, end: { line: 1, column: 35 } },
                    content: ["B"],
                },
            ],
            // Chrome 159 and the prototype
            [
                {
                    tag: "select",
                    location: { start: { line: 1, column: 1 }, end: { line: 1, column: 35 } },
                    content: [
                        {
                            tag: "button",
                            location: { start: { line: 1, column: 9 }, end: { line: 1, column: 17 } },
                            content: ["A"],
                        },
                        {
                            tag: "button",
                            location: { start: { line: 1, column: 18 }, end: { line: 1, column: 35 } },
                            content: ["B"],
                        },
                    ],
                },
            ],
        ],
        [
            "<select><div><option>A</option><input>",
            // the published adapter
            [
                {
                    tag: "select",
                    location: { start: { line: 1, column: 1 }, end: { line: 1, column: 38 } },
                    content: [
                        {
                            tag: "div",
                            location: { start: { line: 1, column: 9 }, end: { line: 1, column: 38 } },
                            content: [
                                {
                                    tag: "option",
                                    location: { start: { line: 1, column: 14 }, end: { line: 1, column: 31 } },
                                    content: ["A"],
                                },
                                { tag: "input", location: { start: { line: 1, column: 32 }, end: { line: 1, column: 38 } } },
                            ],
                        },
                    ],
                },
            ],
            // Chrome 159 and the prototype
            [
                {
                    tag: "select",
                    location: { start: { line: 1, column: 1 }, end: { line: 1, column: 31 } },
                    content: [
                        {
                            tag: "div",
                            location: { start: { line: 1, column: 9 }, end: { line: 1, column: 31 } },
                            content: [
                                {
                                    tag: "option",
                                    location: { start: { line: 1, column: 14 }, end: { line: 1, column: 31 } },
                                    content: ["A"],
                                },
                            ],
                        },
                    ],
                },
                { tag: "input", location: { start: { line: 1, column: 32 }, end: { line: 1, column: 38 } } },
            ],
        ],
        [
            "<select><option>A<p>P<option>B",
            // the published adapter
            [
                {
                    tag: "select",
                    location: { start: { line: 1, column: 1 }, end: { line: 1, column: 30 } },
                    content: [
                        {
                            tag: "option",
                            location: { start: { line: 1, column: 9 }, end: { line: 1, column: 30 } },
                            content: [
                                "A",
                                {
                                    tag: "p",
                                    location: { start: { line: 1, column: 18 }, end: { line: 1, column: 30 } },
                                    content: [
                                        "P",
                                        {
                                            tag: "option",
                                            location: { start: { line: 1, column: 22 }, end: { line: 1, column: 30 } },
                                            content: ["B"],
                                        },
                                    ],
                                },
                            ],
                        },
                    ],
                },
            ],
            // Chrome 159 and the prototype
            [
                {
                    tag: "select",
                    location: { start: { line: 1, column: 1 }, end: { line: 1, column: 30 } },
                    content: [
                        {
                            tag: "option",
                            location: { start: { line: 1, column: 9 }, end: { line: 1, column: 21 } },
                            content: [
                                "A",
                                {
                                    tag: "p",
                                    location: { start: { line: 1, column: 18 }, end: { line: 1, column: 21 } },
                                    content: ["P"],
                                },
                            ],
                        },
                        {
                            tag: "option",
                            location: { start: { line: 1, column: 22 }, end: { line: 1, column: 30 } },
                            content: ["B"],
                        },
                    ],
                },
            ],
        ],
        [
            "<select><optgroup label=g><option>A<hr>",
            // the published adapter
            [
                {
                    tag: "select",
                    location: { start: { line: 1, column: 1 }, end: { line: 1, column: 39 } },
                    content: [
                        {
                            tag: "optgroup",
                            location: { start: { line: 1, column: 9 }, end: { line: 1, column: 39 } },
                            attrs: { label: "g" },
                            content: [
                                {
                                    tag: "option",
                                    location: { start: { line: 1, column: 27 }, end: { line: 1, column: 39 } },
                                    content: [
                                        "A",
                                        { tag: "hr", location: { start: { line: 1, column: 36 }, end: { line: 1, column: 39 } } },
                                    ],
                                },
                            ],
                        },
                    ],
                },
            ],
            // Chrome 159 and the prototype
            [
                {
                    tag: "select",
                    location: { start: { line: 1, column: 1 }, end: { line: 1, column: 39 } },
                    content: [
                        {
                            tag: "optgroup",
                            location: { start: { line: 1, column: 9 }, end: { line: 1, column: 35 } },
                            attrs: { label: "g" },
                            content: [
                                {
                                    tag: "option",
                                    location: { start: { line: 1, column: 27 }, end: { line: 1, column: 35 } },
                                    content: ["A"],
                                },
                            ],
                        },
                        { tag: "hr", location: { start: { line: 1, column: 36 }, end: { line: 1, column: 39 } } },
                    ],
                },
            ],
        ],
        [
            "<button><div><button>A</button></div>",
            // the published adapter
            [
                {
                    tag: "button",
                    location: { start: { line: 1, column: 1 }, end: { line: 1, column: 37 } },
                    content: [
                        {
                            tag: "div",
                            location: { start: { line: 1, column: 9 }, end: { line: 1, column: 37 } },
                            content: [
                                {
                                    tag: "button",
                                    location: { start: { line: 1, column: 14 }, end: { line: 1, column: 31 } },
                                    content: ["A"],
                                },
                            ],
                        },
                    ],
                },
            ],
            // Chrome 159 and the prototype
            [
                {
                    tag: "button",
                    location: { start: { line: 1, column: 1 }, end: { line: 1, column: 13 } },
                    content: [
                        { tag: "div", location: { start: { line: 1, column: 9 }, end: { line: 1, column: 13 } } },
                    ],
                },
                {
                    tag: "button",
                    location: { start: { line: 1, column: 14 }, end: { line: 1, column: 31 } },
                    content: ["A"],
                },
            ],
        ],
        [
            "<select><option>A</option><select><option>B</option>",
            // the published adapter
            [
                {
                    tag: "select",
                    location: { start: { line: 1, column: 1 }, end: { line: 1, column: 26 } },
                    content: [
                        {
                            tag: "option",
                            location: { start: { line: 1, column: 9 }, end: { line: 1, column: 26 } },
                            content: ["A"],
                        },
                    ],
                },
                {
                    tag: "select",
                    location: { start: { line: 1, column: 27 }, end: { line: 1, column: 52 } },
                    content: [
                        {
                            tag: "option",
                            location: { start: { line: 1, column: 35 }, end: { line: 1, column: 52 } },
                            content: ["B"],
                        },
                    ],
                },
            ],
            // Chrome 159 and the prototype
            [
                {
                    tag: "select",
                    location: { start: { line: 1, column: 1 }, end: { line: 1, column: 26 } },
                    content: [
                        {
                            tag: "option",
                            location: { start: { line: 1, column: 9 }, end: { line: 1, column: 26 } },
                            content: ["A"],
                        },
                    ],
                },
                {
                    tag: "option",
                    location: { start: { line: 1, column: 35 }, end: { line: 1, column: 52 } },
                    content: ["B"],
                },
            ],
        ],
    ];
    // Without locations the nodes keep their key order.
    const plain = (value) => {
        if (typeof value === "string") return value;
        if (Array.isArray(value)) return value.map(plain);
        const node = { ...value };
        delete node.location;
        if (node.content) node.content = plain(node.content);
        return node;
    };
    return new Map(cases.map(([html, adapter, browser]) => [html, locations ? [adapter, browser] : [plain(adapter), plain(browser)]]));
};
