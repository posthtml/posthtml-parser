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
  "foreignobject",
  "desc",
  "title",
]);
// HTML start tags that close foreign (SVG/MathML) content in browsers.
// <font> only does so when it has a color, face or size attribute.
const foreignBreakoutTags = new Set(
  (
    "b big blockquote body br center code dd div dl dt em embed h1 h2 h3 h4 h5 h6 head hr i img " +
    "li listing menu meta nobr ol p pre ruby s small span strong strike sub sup table tt u ul var"
  ).split(" "),
);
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

for (const group of ["a", "rt rp"]) endOn(group);
endOn("p li", "li");
endOn("p dd dt", "dd dt");
// Content of a select follows the "in body" rules of the standard. An input
// ends the enclosing select through whatever is open inside it, and a select
// inside a select only does that. Inside a select a new option, optgroup or hr
// also ends the open list items and paragraphs above it. A button ends the
// nearest open button in the same way, across anything but a boundary.
const items = "dd dt li optgroup option p rb rp rt rtc";
const names = (value) => new Set(value.split(" "));
function endsInScope(name, target, ignored = false) {
  implicit.set(name, { target, ignored });
}
function selectContent(name, elsewhere, inside) {
  implicit.set(name, { elsewhere: names(elsewhere), inside: names(inside) });
}
endsInScope("button", "button");
endsInScope("input", "select");
endsInScope("select", "select", true);
selectContent("option", "option", items.replace("optgroup ", ""));
selectContent("optgroup", "option", items);
selectContent("hr", "p", items);
// An element in scope has none of these between it and the current node.
const scope = new Set([
  "mi",
  "mo",
  "mn",
  "ms",
  "mtext",
  "annotation-xml",
  "foreignObject",
  "desc",
  "title",
  "applet",
  "caption",
  "html",
  "table",
  "td",
  "th",
  "marquee",
  "object",
  "template",
]);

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
    "hgroup listing main menu nav ol p plaintext pre search section summary table ul xmp",
);

const rawEnds = new Map();
for (const name of ["iframe", "noembed", "noframes", "script", "style", "title", "textarea", "xmp"]) {
  rawEnds.set(name, new RegExp(`</${name}(?=[\\t\\n\\f\\r />])`, "gi"));
}

module.exports = { foreignBreakoutTags, implicit, integrationPoints, rawEnds, scope, svgNames, voidTags };
