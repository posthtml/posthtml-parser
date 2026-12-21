"use strict";

// HTML numeric references in the C1 range use the Windows-1252 mapping.
const c1 = "€\x81‚ƒ„…†‡ˆ‰Š‹Œ\x8dŽ\x8f\x90‘’“”•–—˜™š›œ\x9džŸ";
const xmlNames = { "&lt;": "<", "&gt;": ">", "&amp;": "&", "&quot;": '"', "&apos;": "'" };
// Generated from entities.source.json by bench/build-entities.cjs. A plain
// object of 2231 keys lives in V8's dictionary mode; lookups take ~8 ns.
let htmlNames;

function numeric(digits, xml) {
  const hex = digits[0] === "x" || digits[0] === "X";
  const cp = hex ? parseInt(digits.slice(1), 16) : parseInt(digits, 10);
  if (cp === 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) return "\ufffd";
  if (!xml && cp >= 128 && cp < 160) return c1[cp - 128];
  return String.fromCodePoint(cp);
}

// Top-level text keeps the adapter's event boundaries. A named reference
// emits UTF-16 units separately, a numeric one emits a single code point.
function decode(source, xml, emit, rawTag) {
  const refs = /&(?:#(?:[xX][\da-fA-F]+|\d+)|[a-zA-Z][a-zA-Z0-9]{0,30});?/g;
  let result = "";
  let offset = 0;
  let match;
  while ((match = refs.exec(source))) {
    // In RCDATA an ampersand that interrupts a partial </title or
    // </textarea match is consumed literally by the reference tokenizer.
    if (rawTag) {
      const before = source.slice(Math.max(0, match.index - rawTag.length - 1), match.index);
      const lt = before.lastIndexOf("<");
      if (lt >= 0 && `</${rawTag}`.startsWith(before.slice(lt).toLowerCase())) continue;
    }
    const raw = match[0];
    if (xml && !raw.endsWith(";")) continue;
    let value;
    if (raw[1] === "#") {
      value = numeric(raw.slice(2), xml);
    } else {
      if (!xml) htmlNames ??= require("./entities.json");
      value = xml ? xmlNames[raw] : htmlNames[raw];
      if (value === undefined && !xml) {
        // The longest legacy name is six characters.
        for (let size = Math.min(7, raw.length - 1); size >= 3; size--) {
          value = htmlNames[raw.slice(0, size)];
          if (value !== undefined) {
            refs.lastIndex = match.index + size;
            break;
          }
        }
      }
      if (value === undefined) continue;
      // In attributes a following letter, digit or '=' blocks legacy names.
      if (!emit && source[refs.lastIndex - 1] !== ";" && /[a-zA-Z0-9=]/.test(source[refs.lastIndex] || "")) continue;
    }

    const prefix = source.slice(offset, match.index);
    if (emit) {
      if (prefix) emit(prefix);
      if (raw[1] === "#") emit(value);
      else for (let i = 0; i < value.length; i++) emit(value[i]);
    } else {
      result += prefix + value;
    }
    offset = refs.lastIndex;
  }
  if (!emit) return result + source.slice(offset);
  if (offset < source.length) emit(source.slice(offset));
}

module.exports = decode;
