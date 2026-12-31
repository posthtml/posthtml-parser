"use strict";

// Test-only reference for the extended alphabet. Adjust selected
// events on one parser instance, then let the adapter build the entire tree.
// Never read the candidate's code or output to decide what to expect.
const { Tokenizer } = require("htmlparser2");
const { parser } = require("posthtml-parser-reference");
const paragraphBreaks = new Set("center dialog dir hgroup listing menu plaintext search summary xmp li dd dt".split(" "));
const foreignBreakoutTags = new Set(
    (
        "b big blockquote body br center code dd div dl dt em embed h1 h2 h3 h4 h5 h6 head hr i img " +
        "li listing menu meta nobr ol p pre ruby s small span strong strike sub sup table tt u ul var"
    ).split(" "),
);
// The tokenizer does not export its state numbers. Read the two used below.
const states = [new Tokenizer({}, {}), new Tokenizer({}, {})];
states[0].write("<!x");
states[1].write("<![CDATA[");
const [BOGUS_COMMENT, SECTION] = states.map((tokenizer) => tokenizer.state);

// HTML folds only A-Z in tag names, not every letter that toLowerCase() knows.
const foldName = (name) => name.replace(/[A-Z]/g, (letter) => letter.toLowerCase());

class Replay extends Tokenizer {
    constructor(options, backend) {
        super(options, backend);
        const callbacks = backend.cbs;
        this.recognizes = !!options.recognizeCDATA;
        let closingEndTag = false;

        // Supply the close-before-open events that the published backend
        // lacks. Its own stack and location callbacks build the tree.
        if (!options.xmlMode) {
            const emit = backend.emitOpenTag.bind(backend);
            const items = "dd dt li optgroup option p rb rp rt rtc";
            const list = (value) => new Set(value ? value.split(" ") : []);
            const boundaries = new Set(
                (
                    "applet caption html table td th marquee object template mi mo mn ms mtext annotation-xml " +
                    "foreignObject desc title"
                ).split(" "),
            );
            const rules = new Map([
                ["button", { target: "button" }],
                ["input", { target: "select" }],
                ["select", { target: "select", drop: true }],
                ["textarea", {}],
                ["datalist", {}],
                ["output", {}],
                ["option", { outside: "option", inside: items.replace("optgroup ", "") }],
                ["optgroup", { outside: "option", inside: items }],
                ["hr", { outside: "p", inside: items }],
            ]);
            // Distance from the top of the stack to the nearest element with
            // this name, or -1 when a boundary, a foreign root or, for a
            // button, a select is nearer.
            const distance = (name) => {
                const stack = backend.stack;
                for (let i = 0; i < stack.length; i++) {
                    if (stack[i] === name) return i;
                    if (boundaries.has(stack[i]) || /^(svg|math)$/i.test(stack[i])) return -1;
                    if (name === "button" && stack[i] === "select") return -1;
                }
                return -1;
            };
            const closeTop = (targets) => {
                while (targets.has(backend.stack[0])) backend.popElement(true);
            };
            // Open the element without the backend's own table of implied ends.
            // Its loop only inspects the top of the stack, so hide that entry.
            const open = (name) => {
                const top = backend.stack[0];
                if (top !== undefined) backend.stack[0] = "\u0000";
                emit(name);
                const at = backend.stack.indexOf("\u0000");
                if (at !== -1) backend.stack[at] = top;
            };

            backend.emitOpenTag = (name) => {
                if (
                    !this.xmlMode &&
                    !closingEndTag &&
                    foreignBreakoutTags.has(foldName(name)) &&
                    foreignNode[0] === true &&
                    backend.isInForeignContext()
                ) {
                    while (foreignNode[0] === true && backend.isInForeignContext()) backend.popElement(true);
                }
                if (backend.stack[0] === "p" && paragraphBreaks.has(name)) backend.popElement(true);
                if (name === "th" && backend.stack[0] === "td") backend.popElement(true);
                if (/^t(head|body|foot)$/.test(name)) {
                    while (/^t([dhr]|head|body|foot)$/.test(backend.stack[0])) backend.popElement(true);
                }
                const rule = rules.get(name);
                if (!rule) return emit(name);

                if (rule.target) {
                    if (distance(rule.target) === -1) return open(name);
                    while (backend.stack[0] !== rule.target) backend.popElement(true);
                    backend.popElement(true);
                } else if (rule.inside && distance("select") !== -1) closeTop(list(rule.inside));
                else if (rule.outside) closeTop(list(rule.outside));
                open(name);
                if (rule.drop) {
                    // A select inside a select only ends the open one.
                    backend.stack.shift();
                    backend.attribs = null;
                    backend.tagname = "";
                }
            };
        }

        // Match HTML tag names case-insensitively, without rewriting markup in
        // attributes, raw text, comments or XML. The tree keeps the spelling.
        if (!options.xmlMode && !options.lowerCaseTags) {
            const read = backend.readTagName.bind(backend);
            const open = callbacks.onopentag;
            let spelling;
            backend.readTagName = (start, end) => {
                spelling = read(start, end);
                const name = foldName(spelling);
                if (name !== "foreignobject") return name;
                // Only the canonical start tag is an integration point, but an
                // end tag closes the nearest element in either spelling.
                const canonical = closingEndTag
                    ? backend.stack.find((open) => /^foreignobject$/i.test(open)) === "foreignObject"
                    : spelling === "foreignObject";
                return canonical ? "foreignObject" : name;
            };
            callbacks.onopentag = (_, attrs) => open(spelling, attrs);
        }

        // htmlparser2 shares one index for the name and the close event.
        // Keep the original name while reporting the complete end tag.
        const close = backend.onclosetag.bind(backend);
        const readName = backend.readTagName.bind(backend);
        let nameEnd;
        backend.readTagName = (start, end) => readName(start, nameEnd ?? end);
        backend.onclosetag = (start, end) => {
            const tail = /^[\t\n\f\r ]+>/.exec(this.buffer.slice(end));
            nameEnd = end;
            closingEndTag = true;
            try {
                close(start, tail ? end + tail[0].length - 1 : end);
            } finally {
                closingEndTag = false;
                nameEnd = undefined;
            }
        };

        // Browsers read a section wherever the current node is not an HTML
        // element, so inside an HTML integration point itself as well.
        // The backend's context stack does not say which namespace the current
        // node has. Follow the element stack instead: inside foreign content a
        // new element is foreign too; around HTML only the svg and math roots are.
        const foreignNode = [false];
        const unshift = backend.stack.unshift.bind(backend.stack);
        backend.stack.unshift = (name) => {
            const inForeign = backend.foreignContext[0] !== 0;
            foreignNode.unshift(inForeign || /^(svg|math)$/.test(name));
            return unshift(name);
        };
        const shift = backend.stack.shift.bind(backend.stack);
        backend.stack.shift = () => {
            foreignNode.shift();
            return shift();
        };
        this.foreignNode = () => foreignNode[0] === true;
        const oncdata = backend.oncdata.bind(backend);
        backend.oncdata = (start, endIndex, offset) => {
            if (this.xmlMode || this.recognizes || !this.foreignNode()) return oncdata(start, endIndex, offset);
            backend.endIndex = endIndex;
            backend.cbs.ontext(backend.getSlice(start, endIndex - offset));
            backend.startIndex = endIndex + 1;
        };
        // Integration points are foreign elements themselves, so `/>` closes
        // them too, even though `foreignContext[0]` has already switched to HTML.
        const onselfclosingtag = backend.onselfclosingtag.bind(backend);
        backend.onselfclosingtag = (endIndex) => {
            if (!this.xmlMode && this.foreignNode() && !backend.isInForeignContext()) {
                backend.endIndex = endIndex;
                backend.closeCurrentTag(false);
                backend.startIndex = endIndex + 1;
                return;
            }
            onselfclosingtag(endIndex);
        };

        // At EOF the tokenizer can emit a final character from index -1,
        // or a partial name while matching the opening of a text-only tag.
        // Preserve the reported position, but discard that text event.
        const text = backend.ontext.bind(backend);
        backend.ontext = (start, end) => {
            const partialName = this.isSpecial && this.buffer[start - 1] === "<";
            if (end === this.buffer.length && (start === -1 || partialName)) {
                backend.startIndex = end;
            } else {
                text(start, end);
            }
        };

        // The second unit of a named reference belongs to the same source
        // span as the first, not to a CDATA section immediately after it.
        const entity = backend.ontextentity.bind(backend);
        let previousEnd;
        backend.ontextentity = (cp, end) => {
            if (previousEnd === end) backend.startIndex = this.buffer.lastIndexOf("&", end - 1);
            previousEnd = end;
            entity(cp, end);
        };

        // The adapter inspects the source at startIndex in these two
        // callbacks. Skip end-tag junk for that inspection only; don't
        // change the location contract for opening or closing elements.
        for (const key of ["oncomment", "ontext"]) {
            const emit = callbacks[key];
            callbacks[key] = (data) => {
                if (backend.startIndex === this.afterName) backend.startIndex = this.afterTag;
                emit(data);
            };
        }
    }

    // Where the current node is an HTML element, browsers end the `<![CDATA[`
    // bogus comment at the next '>'. The published tokenizer ends it at ']]>'
    // and swallows markup.
    stateCDATASequence(code) {
        super.stateCDATASequence(code);
        // After the full match the tokenizer is in the section state.
        if (this.state !== SECTION || this.xmlMode || this.recognizes || this.foreignNode()) return;
        this.state = BOGUS_COMMENT;
        this.sectionStart = this.index - 6;
    }

    // In foreign content, and with recognizeCDATA, an unclosed section is text
    // to the end of the source, as in XML and in browsers.
    handleTrailingCommentLikeData(endIndex) {
        const section = this.state === SECTION && this.currentSequence.length === 3;
        const text = this.recognizes || this.cbs.foreignContext[0] !== 0 || this.foreignNode();
        if (!section || this.xmlMode || !text) return super.handleTrailingCommentLikeData(endIndex);
        if (this.sectionStart < endIndex) this.cbs.oncdata(this.sectionStart, endIndex, 0);
        return true;
    }

    stateAfterClosingTagName(code) {
        const afterName = this.cbs.startIndex;
        super.stateAfterClosingTagName(code);
        if (this.buffer[this.index] === ">" && this.index >= afterName) {
            this.afterName = afterName;
            this.afterTag = this.index + 1;
        }
    }
}

module.exports = (html, options) => parser(html, { ...options, Tokenizer: Replay });
