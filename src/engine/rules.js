"use strict";

// HTML void elements plus obsolete names recognized in older templates.
const voidTags = new Set("area base br col embed hr img input link meta source track wbr".split(" "));
for (const name of ["basefont", "command", "frame", "isindex", "keygen", "param"]) voidTags.add(name);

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

// PostHTML only closes consecutive matching parents at the top of the
// stack. Index their end conditions by incoming name for the hot path.
const implicit = new Map();
function endOn(parents, starts = parents) {
  const targets = new Set(parents.split(" "));
  for (const name of starts.split(" ")) implicit.set(name, targets);
}

for (const group of ["a", "li", "dd dt", "rt rp", "option", "th"]) endOn(group);
endOn("option optgroup", "optgroup");
endOn("button datalist option optgroup select textarea", "button datalist input output select textarea");
endOn("head script", "body");
endOn("thead tbody", "tbody tfoot");
endOn("td th tr", "tr");
endOn("td th thead", "td");

const headings = "h1 h2 h3 h4 h5 h6";
endOn(`p ${headings}`, headings);
endOn(
  "p",
  "address article aside blockquote details div dl fieldset figcaption figure footer form header hr main nav ol p pre section table ul",
);

const rawEnds = new Map();
for (const name of ["iframe", "noembed", "noframes", "script", "style", "title", "textarea", "xmp"]) {
  rawEnds.set(name, new RegExp(`</${name}(?=[\\t\\n\\f\\r />])`, "gi"));
}

module.exports = { implicit, integrationPoints, rawEnds, svgNames, voidTags };
