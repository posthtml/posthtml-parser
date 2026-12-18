"use strict";

// Test-only reference for the extended alphabet. Adjust selected
// events on one parser instance, then let the adapter build the entire tree.
// Never read the prototype's code or output to decide what to expect.
const { Tokenizer } = require("htmlparser2");
const { parser } = require("../dist");
const paragraphBreaks = new Set("center dialog dir hgroup listing menu plaintext search summary xmp li dd dt".split(" "));

class Replay extends Tokenizer {
    constructor(options, backend) {
        super(options, backend);
        const callbacks = backend.cbs;

        // Supply the close-before-open events missing from the published
        // backend. Let its own stack and location callbacks build the tree.
        if (!options.xmlMode) {
            const emit = backend.emitOpenTag.bind(backend);
            backend.emitOpenTag = (name) => {
                if (backend.stack[0] === "p" && paragraphBreaks.has(name)) backend.popElement(true);
                if (name === "th" && backend.stack[0] === "td") backend.popElement(true);
                if (/^t(head|body|foot)$/.test(name)) {
                    while (/^t([dhr]|head|body|foot)$/.test(backend.stack[0])) backend.popElement(true);
                }
                emit(name);
            };
        }

        // Match actual SVG/MathML tag names case-insensitively, without
        // rewriting markup in attributes, raw text, comments or XML.
        if (!options.xmlMode && !options.lowerCaseTags) {
            const read = backend.readTagName.bind(backend);
            const open = callbacks.onopentag;
            let spelling;
            backend.readTagName = (start, end) => {
                spelling = read(start, end);
                return /^(svg|math)$/i.test(spelling) ? spelling.toLowerCase() : spelling;
            };
            callbacks.onopentag = (name, attrs) => open(name === "svg" || name === "math" ? spelling : name, attrs);
        }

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
