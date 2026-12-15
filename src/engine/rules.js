"use strict";

// HTML recovery rules and tag sets.
// The implicit-close table and the void-element list are taken verbatim from
// htmlparser2's Parser.ts (MIT); the remaining sets follow the HTML standard.
// See LICENSE-htmlparser2. Names are compared after applying parser options.
const voidTags = new Set([
  "area",
  "base",
  "basefont",
  "br",
  "col",
  "command",
  "embed",
  "frame",
  "hr",
  "img",
  "input",
  "isindex",
  "keygen",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);
const integrationPoints = new Set([
  "mi",
  "mo",
  "mn",
  "ms",
  "mtext",
  "annotation-xml",
  "foreignObject",
  "desc",
  "title",
]);
// In lower-case mode SVG names still need their canonical spelling for
// matching across namespace boundaries, before exposing lower-case tags.
const svgNames = new Map(
  [
    "altGlyph",
    "altGlyphDef",
    "altGlyphItem",
    "animateColor",
    "animateMotion",
    "animateTransform",
    "clipPath",
    "feBlend",
    "feColorMatrix",
    "feComponentTransfer",
    "feComposite",
    "feConvolveMatrix",
    "feDiffuseLighting",
    "feDisplacementMap",
    "feDistantLight",
    "feDropShadow",
    "feFlood",
    "feFuncA",
    "feFuncB",
    "feFuncG",
    "feFuncR",
    "feGaussianBlur",
    "feImage",
    "feMerge",
    "feMergeNode",
    "feMorphology",
    "feOffset",
    "fePointLight",
    "feSpecularLighting",
    "feSpotLight",
    "feTile",
    "feTurbulence",
    "foreignObject",
    "glyphRef",
    "linearGradient",
    "radialGradient",
    "textPath",
  ].map((name) => [name.toLowerCase(), name]),
);

const implicit = new Map();
function closes(incoming, open) {
  const targets = new Set(open.split(" "));
  for (const tag of incoming.split(" ")) implicit.set(tag, targets);
}

closes("tr", "tr th td");
closes("th", "th");
closes("td", "thead th td");
closes("body", "head link script");
closes("a", "a");
closes("li", "li");
closes("h1 h2 h3 h4 h5 h6", "h1 h2 h3 h4 h5 h6 p");
closes("select input output button datalist textarea", "input option optgroup select button datalist textarea");
closes("option", "option");
closes("optgroup", "optgroup option");
closes("dd dt", "dd dt");
closes(
  "address article aside blockquote details div dl fieldset figcaption figure footer form header hr main nav ol p pre section table ul",
  "p",
);
closes("rt rp", "rt rp");
closes("tbody tfoot", "thead tbody");

const rawEnds = new Map();
for (const name of ["iframe", "noembed", "noframes", "script", "style", "title", "textarea", "xmp"]) {
  rawEnds.set(name, new RegExp(`</${name}(?=[\\t\\n\\f\\r />])`, "gi"));
}

module.exports = { implicit, integrationPoints, rawEnds, svgNames, voidTags };
