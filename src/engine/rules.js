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

for (const group of ["a", "rt rp", "option"]) endOn(group);
endOn("p li", "li");
endOn("p dd dt", "dd dt");
endOn("option optgroup", "optgroup");
endOn("button datalist option optgroup select textarea", "button datalist input output select textarea");
endOn("head script", "body");
// A section boundary can end a cell, its row and the previous section.
// The table itself is never a target, including inside another cell.
endOn("td th tr thead tbody tfoot", "thead tbody tfoot");
endOn("td th tr", "tr");
endOn("td th", "th");
endOn("td th thead", "td");

const headings = "h1 h2 h3 h4 h5 h6";
endOn(`p ${headings}`, headings);
endOn(
  "p",
  "address article aside blockquote center details dialog dir div dl fieldset figcaption figure footer form header " +
    "hgroup hr listing main menu nav ol p plaintext pre search section summary table ul xmp",
);

const rawEnds = new Map();
for (const name of ["iframe", "noembed", "noframes", "script", "style", "title", "textarea", "xmp"]) {
  rawEnds.set(name, new RegExp(`</${name}(?=[\\t\\n\\f\\r />])`, "gi"));
}

module.exports = { implicit, integrationPoints, rawEnds, svgNames, voidTags };
