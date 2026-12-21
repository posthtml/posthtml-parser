"use strict";

// Outside foreign content browsers turn `<![CDATA[` into a bogus comment that
// ends at the next '>'. The published adapter ends it at ']]>' and swallows the
// markup in between. In foreign content and inside an HTML integration point
// itself a section is text, closed or not. For each input the first tree of a
// pair is the published adapter's; browsers and the prototype build the second.
// One pair per `recognizeCDATA` setting; a pair may agree where the setting
// makes no difference.
module.exports = function cdataSections(locations, recognized) {
    const cases = [
        [
            "<![CDATA[x><b>",
            // recognizeCDATA: false
            [
                ["<!--[CDATA[x><b>-->"],
                [
                    "<!--[CDATA[x-->",
                    { tag: "b", location: { start: { line: 1, column: 12 }, end: { line: 1, column: 14 } } },
                ],
            ],
            // recognizeCDATA: true
            [
                ["<!--[CDATA[x><b>-->"],
                ["x><b>"],
            ],
        ],
        [
            "<![CDATA[foo]bar]>baz]]>",
            // recognizeCDATA: false
            [
                ["<!--[CDATA[foo]bar]>baz]]-->"],
                ["<!--[CDATA[foo]bar]-->", "baz]]>"],
            ],
            // recognizeCDATA: true
            [
                ["foo]bar]>baz"],
                ["foo]bar]>baz"],
            ],
        ],
        [
            "<tag><![CDATA[ asdf ><asdf></adsf><> fo]]></tag><![CD>",
            // recognizeCDATA: false
            [
                [
                    {
                        tag: "tag",
                        location: { start: { line: 1, column: 1 }, end: { line: 1, column: 48 } },
                        content: ["<!--[CDATA[ asdf ><asdf></adsf><> fo]]-->"],
                    },
                ],
                [
                    {
                        tag: "tag",
                        location: { start: { line: 1, column: 1 }, end: { line: 1, column: 48 } },
                        content: [
                            "<!--[CDATA[ asdf -->",
                            {
                                tag: "asdf",
                                location: { start: { line: 1, column: 22 }, end: { line: 1, column: 42 } },
                                content: ["<> fo]]>"],
                            },
                        ],
                    },
                ],
            ],
            // recognizeCDATA: true
            [
                [
                    {
                        tag: "tag",
                        location: { start: { line: 1, column: 1 }, end: { line: 1, column: 48 } },
                        content: [" asdf ><asdf></adsf><> fo"],
                    },
                ],
                [
                    {
                        tag: "tag",
                        location: { start: { line: 1, column: 1 }, end: { line: 1, column: 48 } },
                        content: [" asdf ><asdf></adsf><> fo"],
                    },
                ],
            ],
        ],
        [
            "<svg><![CDATA[x><b>",
            // recognizeCDATA: false
            [
                [
                    {
                        tag: "svg",
                        location: { start: { line: 1, column: 1 }, end: { line: 1, column: 20 } },
                        content: ["<!--[CDATA[x><b>-->"],
                    },
                ],
                [
                    {
                        tag: "svg",
                        location: { start: { line: 1, column: 1 }, end: { line: 1, column: 20 } },
                        content: ["<![CDATA[x><b>]]>"],
                    },
                ],
            ],
            // recognizeCDATA: true
            [
                [
                    {
                        tag: "svg",
                        location: { start: { line: 1, column: 1 }, end: { line: 1, column: 20 } },
                        content: ["<!--[CDATA[x><b>-->"],
                    },
                ],
                [
                    {
                        tag: "svg",
                        location: { start: { line: 1, column: 1 }, end: { line: 1, column: 20 } },
                        content: ["x><b>"],
                    },
                ],
            ],
        ],
        [
            "<svg><![CDATA[<![CDATA[x",
            // recognizeCDATA: false
            [
                [
                    {
                        tag: "svg",
                        location: { start: { line: 1, column: 1 }, end: { line: 1, column: 25 } },
                        content: ["<!--[CDATA[<![CDATA[x-->"],
                    },
                ],
                [
                    {
                        tag: "svg",
                        location: { start: { line: 1, column: 1 }, end: { line: 1, column: 25 } },
                        content: ["<![CDATA[x"],
                    },
                ],
            ],
            // recognizeCDATA: true
            [
                [
                    {
                        tag: "svg",
                        location: { start: { line: 1, column: 1 }, end: { line: 1, column: 25 } },
                        content: ["<!--[CDATA[<![CDATA[x-->"],
                    },
                ],
                [
                    {
                        tag: "svg",
                        location: { start: { line: 1, column: 1 }, end: { line: 1, column: 25 } },
                        content: ["<![CDATA[x"],
                    },
                ],
            ],
        ],
        [
            "<![CDATA[>",
            // recognizeCDATA: false
            [
                ["<!--[CDATA[>-->"],
                ["<!--[CDATA[-->"],
            ],
            // recognizeCDATA: true
            [
                ["<!--[CDATA[>-->"],
                [">"],
            ],
        ],
        [
            "<![CDATA[",
            // recognizeCDATA: false
            [
                ["<!--[CDATA[-->"],
                ["<!--[CDATA[-->"],
            ],
            // recognizeCDATA: true
            [
                ["<!--[CDATA[-->"],
                [],
            ],
        ],
        [
            "<![CDATA[foo",
            // recognizeCDATA: false
            [
                ["<!--[CDATA[foo-->"],
                ["<!--[CDATA[foo-->"],
            ],
            // recognizeCDATA: true
            [
                ["<!--[CDATA[foo-->"],
                ["foo"],
            ],
        ],
        [
            "<![CDATA><![CDATA[[]]sdaf]]><![CDATA[foo",
            // recognizeCDATA: false
            [
                ["<!--[CDATA[[]]sdaf]]-->", "<!--[CDATA[foo-->"],
                ["<!--[CDATA[[]]sdaf]]-->", "<!--[CDATA[foo-->"],
            ],
            // recognizeCDATA: true
            [
                ["[]]sdaf", "<!--[CDATA[foo-->"],
                ["[]]sdaf", "foo"],
            ],
        ],
        [
            "<math><mi><![CDATA[x<y]]></mi></math>",
            // recognizeCDATA: false
            [
                [
                    {
                        tag: "math",
                        location: { start: { line: 1, column: 1 }, end: { line: 1, column: 37 } },
                        content: [
                            {
                                tag: "mi",
                                location: { start: { line: 1, column: 7 }, end: { line: 1, column: 30 } },
                                content: ["<!--[CDATA[x<y]]-->"],
                            },
                        ],
                    },
                ],
                [
                    {
                        tag: "math",
                        location: { start: { line: 1, column: 1 }, end: { line: 1, column: 37 } },
                        content: [
                            {
                                tag: "mi",
                                location: { start: { line: 1, column: 7 }, end: { line: 1, column: 30 } },
                                content: ["<![CDATA[x<y]]>"],
                            },
                        ],
                    },
                ],
            ],
            // recognizeCDATA: true
            [
                [
                    {
                        tag: "math",
                        location: { start: { line: 1, column: 1 }, end: { line: 1, column: 37 } },
                        content: [
                            {
                                tag: "mi",
                                location: { start: { line: 1, column: 7 }, end: { line: 1, column: 30 } },
                                content: ["x<y"],
                            },
                        ],
                    },
                ],
                [
                    {
                        tag: "math",
                        location: { start: { line: 1, column: 1 }, end: { line: 1, column: 37 } },
                        content: [
                            {
                                tag: "mi",
                                location: { start: { line: 1, column: 7 }, end: { line: 1, column: 30 } },
                                content: ["x<y"],
                            },
                        ],
                    },
                ],
            ],
        ],
        [
            "<svg><foreignObject><![CDATA[x><b>]]></foreignObject></svg>",
            // recognizeCDATA: false
            [
                [
                    {
                        tag: "svg",
                        location: { start: { line: 1, column: 1 }, end: { line: 1, column: 59 } },
                        content: [
                            {
                                tag: "foreignObject",
                                location: { start: { line: 1, column: 6 }, end: { line: 1, column: 53 } },
                                content: ["<!--[CDATA[x><b>]]-->"],
                            },
                        ],
                    },
                ],
                [
                    {
                        tag: "svg",
                        location: { start: { line: 1, column: 1 }, end: { line: 1, column: 59 } },
                        content: [
                            {
                                tag: "foreignObject",
                                location: { start: { line: 1, column: 6 }, end: { line: 1, column: 53 } },
                                content: ["<![CDATA[x><b>]]>"],
                            },
                        ],
                    },
                ],
            ],
            // recognizeCDATA: true
            [
                [
                    {
                        tag: "svg",
                        location: { start: { line: 1, column: 1 }, end: { line: 1, column: 59 } },
                        content: [
                            {
                                tag: "foreignObject",
                                location: { start: { line: 1, column: 6 }, end: { line: 1, column: 53 } },
                                content: ["x><b>"],
                            },
                        ],
                    },
                ],
                [
                    {
                        tag: "svg",
                        location: { start: { line: 1, column: 1 }, end: { line: 1, column: 59 } },
                        content: [
                            {
                                tag: "foreignObject",
                                location: { start: { line: 1, column: 6 }, end: { line: 1, column: 53 } },
                                content: ["x><b>"],
                            },
                        ],
                    },
                ],
            ],
        ],
        [
            "<svg><desc><![CDATA[x<y]]></desc>",
            // recognizeCDATA: false
            [
                [
                    {
                        tag: "svg",
                        location: { start: { line: 1, column: 1 }, end: { line: 1, column: 33 } },
                        content: [
                            {
                                tag: "desc",
                                location: { start: { line: 1, column: 6 }, end: { line: 1, column: 33 } },
                                content: ["<!--[CDATA[x<y]]-->"],
                            },
                        ],
                    },
                ],
                [
                    {
                        tag: "svg",
                        location: { start: { line: 1, column: 1 }, end: { line: 1, column: 33 } },
                        content: [
                            {
                                tag: "desc",
                                location: { start: { line: 1, column: 6 }, end: { line: 1, column: 33 } },
                                content: ["<![CDATA[x<y]]>"],
                            },
                        ],
                    },
                ],
            ],
            // recognizeCDATA: true
            [
                [
                    {
                        tag: "svg",
                        location: { start: { line: 1, column: 1 }, end: { line: 1, column: 33 } },
                        content: [
                            {
                                tag: "desc",
                                location: { start: { line: 1, column: 6 }, end: { line: 1, column: 33 } },
                                content: ["x<y"],
                            },
                        ],
                    },
                ],
                [
                    {
                        tag: "svg",
                        location: { start: { line: 1, column: 1 }, end: { line: 1, column: 33 } },
                        content: [
                            {
                                tag: "desc",
                                location: { start: { line: 1, column: 6 }, end: { line: 1, column: 33 } },
                                content: ["x<y"],
                            },
                        ],
                    },
                ],
            ],
        ],
        [
            "<math><mtext><![CDATA[x<y]]></mtext>",
            // recognizeCDATA: false
            [
                [
                    {
                        tag: "math",
                        location: { start: { line: 1, column: 1 }, end: { line: 1, column: 36 } },
                        content: [
                            {
                                tag: "mtext",
                                location: { start: { line: 1, column: 7 }, end: { line: 1, column: 36 } },
                                content: ["<!--[CDATA[x<y]]-->"],
                            },
                        ],
                    },
                ],
                [
                    {
                        tag: "math",
                        location: { start: { line: 1, column: 1 }, end: { line: 1, column: 36 } },
                        content: [
                            {
                                tag: "mtext",
                                location: { start: { line: 1, column: 7 }, end: { line: 1, column: 36 } },
                                content: ["<![CDATA[x<y]]>"],
                            },
                        ],
                    },
                ],
            ],
            // recognizeCDATA: true
            [
                [
                    {
                        tag: "math",
                        location: { start: { line: 1, column: 1 }, end: { line: 1, column: 36 } },
                        content: [
                            {
                                tag: "mtext",
                                location: { start: { line: 1, column: 7 }, end: { line: 1, column: 36 } },
                                content: ["x<y"],
                            },
                        ],
                    },
                ],
                [
                    {
                        tag: "math",
                        location: { start: { line: 1, column: 1 }, end: { line: 1, column: 36 } },
                        content: [
                            {
                                tag: "mtext",
                                location: { start: { line: 1, column: 7 }, end: { line: 1, column: 36 } },
                                content: ["x<y"],
                            },
                        ],
                    },
                ],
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
    const keep = (pair) => (locations ? pair : pair.map(plain));
    return new Map(cases.map(([html, plainSection, section]) => [html, keep(recognized ? section : plainSection)]));
};
