"use strict";

// Build the PostHTML tree directly from a complete HTML or XML string.
const { foreignBreakoutTags, implicit, integrationPoints, rawEnds, scope, svgNames, voidTags } = require("./rules");
const decode = require("./decode");

const DOCTYPE = { name: "!doctype", start: "<", end: ">" };
const COMMENT_END = /--!?>/g;
const INDEX_DEPTH = 64;

class Unsupported extends Error {
  constructor(feature) {
    super(`posthtml-parser does not support a custom ${feature}`);
    this.code = "PPE_UNSUPPORTED";
    this.feature = feature;
  }
}

function space(code) {
  return code === 32 || code === 10 || code === 9 || code === 12 || code === 13;
}

function tagStart(code, xml) {
  return xml
    ? !Number.isNaN(code) && code !== 47 && code !== 62 && !space(code)
    : (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
}

function nameEnd(html, at) {
  while (at < html.length) {
    const code = html.charCodeAt(at);
    if (code === 62 || code === 47 || space(code)) break;
    at++;
  }
  return at;
}

// HTML folds only A-Z in tag names. toLowerCase() alone would also turn the
// Kelvin sign into "k" or "x-Ä" into "x-ä", which are different names.
function foldName(name) {
  for (let i = 0; i < name.length; i++) {
    const code = name.charCodeAt(i);
    if (code >= 65 && code <= 90) {
      let folded = name.slice(0, i);
      for (let j = i; j < name.length; j++) {
        folded += name.charCodeAt(j) >= 65 && name.charCodeAt(j) <= 90 ? String.fromCharCode(name.charCodeAt(j) + 32) : name[j];
      }
      return folded;
    }
  }
  return name;
}

// Positions are inclusive, 1-based UTF-16 coordinates. The next line break
// is cached so that a long line is scanned only once, even with many nodes.
function locator(html) {
  let line = 1;
  let start = 0;
  let next = html.indexOf("\n");
  return (index) => {
    while (next !== -1 && next < index) {
      line++;
      start = next + 1;
      next = html.indexOf("\n", start);
    }
    return { line, column: index - start + 1 };
  };
}

function parse(html, options = {}) {
  if (options.Tokenizer) throw new Unsupported("Tokenizer");
  const xml = !!options.xmlMode;
  const selfClosing = options.recognizeSelfClosing ?? xml;
  const lowerTags = !!options.lowerCaseTags;
  const lowerAttrs = !!options.lowerCaseAttributeNames;
  const booleanAttrs = !!options.recognizeNoValueAttribute;
  const entities = !!options.decodeEntities;
  const directives = options.directives ? [DOCTYPE, ...options.directives] : [DOCTYPE];
  const position = options.sourceLocations ? locator(html) : null;
  const length = html.length;
  const root = [];
  const stack = [];
  // Letter case never decides whether two HTML names match. The tree keeps
  // the source spelling, so the names to compare are kept next to the stack.
  const names = [];
  const fold = !xml && !lowerTags;
  let parent;
  let counts;
  let context;
  let foreign = false;
  let cursor = 0;
  let controls;

  function attach(node) {
    if (parent) (parent.content ??= []).push(node);
    else root.push(node);
  }

  function text(value) {
    if (!parent) {
      root.push(value);
      return;
    }
    const content = (parent.content ??= []);
    const last = content[content.length - 1];
    if (typeof last === "string" && !last.startsWith("<!--")) {
      content[content.length - 1] = last + value;
    } else {
      content.push(value);
    }
  }

  function emitText(start, end, rawTag) {
    if (start >= end) return;
    const value = html.slice(start, end);
    if (entities && (!rawTag || rawTag === "title" || rawTag === "textarea") && value.includes("&")) {
      decode(value, xml, text, rawTag);
    } else {
      text(value);
    }
    cursor = end;
  }

  function directive(name, data) {
    name = name.toLowerCase();
    for (const rule of directives) {
      const matches = rule.name instanceof RegExp ? new RegExp(rule.name.source, "i").test(name) : rule.name === name;
      if (matches) {
        attach(rule.start + data + rule.end);
        if (!parent) break;
      }
    }
  }

  // The common case is a matching top element. Only index names after a
  // deep, non-local lookup. A successful search pays for the nodes it pops;
  // repeated misses (also nested forms) never rescan an unbounded stack.
  function isOpen(tag) {
    if (!counts) {
      if (stack.length <= INDEX_DEPTH) {
        for (let i = names.length - 1; i >= 0; i--) {
          if (names[i] === tag) return true;
        }
        return false;
      }
      counts = new Map();
      for (const name of names) counts.set(name, (counts.get(name) || 0) + 1);
    }
    return counts.has(tag);
  }

  function pop(end) {
    const node = stack.pop();
    const name = names.pop();
    if (controls?.depth === stack.length) controls = controls.outer;
    if (position) node.location.end = position(end);
    if (counts) {
      const n = counts.get(name);
      if (n === 1) counts.delete(name);
      else counts.set(name, n - 1);
    }
    if (lowerTags) node.tag = node.tag.toLowerCase();
    if (context && context.depth === stack.length) {
      context = context.outer;
      foreign = !!context && context.kind !== "html";
    }
    parent = stack[stack.length - 1];
  }

  function close(tag, end) {
    const name = fold ? foldName(tag) : tag;
    if (parent && names[names.length - 1] === name) {
      pop(end);
    } else if (isOpen(name)) {
      while (names[names.length - 1] !== name) pop(cursor - 1);
      pop(end);
    } else if (!xml && (name === "br" || name === "p")) {
      const node = { tag };
      if (position) node.location = { start: position(cursor), end: position(end) };
      attach(node);
    }
    cursor = end + 1;
  }

  function tagName(start, end) {
    const original = html.slice(start, end);
    if (!lowerTags) return original;
    const name = original.toLowerCase();
    if (context) {
      const adjusted = svgNames.get(name);
      if (adjusted && (context.kind === "svg" || isOpen(adjusted))) return adjusted;
    }
    return !xml && !foreign && name === "image" ? "img" : name;
  }

  // Returns the position of '>' or -1 at EOF. A slash inside an unquoted
  // value belongs to the value; a slash between attributes can close the tag.
  let slash;
  function attributes(node, at) {
    while (at < length) {
      let code = html.charCodeAt(at);
      if (code === 62) return at;
      if (space(code) || code === 47) {
        if (code === 47) slash = true;
        at++;
        continue;
      }
      slash = false;
      const start = at++;
      // Even '=' is a valid first character of an attribute name.
      while (at < length) {
        code = html.charCodeAt(at);
        if (code === 61 || code === 47 || code === 62 || space(code)) break;
        at++;
      }
      // The reference reports this position after each attribute name. It is
      // where the ancestors of an unfinished tag are closed at the end.
      if (position && at < length) cursor = start;
      let key = html.slice(start, at);
      if (lowerAttrs) key = key.toLowerCase();
      while (space(html.charCodeAt(at))) at++;
      let value = booleanAttrs ? true : "";
      if (html.charCodeAt(at) === 61) {
        at++;
        while (space(html.charCodeAt(at))) at++;
        const quote = html[at];
        if (quote === '"' || quote === "'") {
          const end = html.indexOf(quote, at + 1);
          if (end === -1) return -1;
          value = html.slice(at + 1, end);
          at = end + 1;
        } else {
          const from = at;
          while (at < length && html.charCodeAt(at) !== 62 && !space(html.charCodeAt(at))) at++;
          value = html.slice(from, at);
        }
        if (entities && value.includes("&")) value = decode(value, xml);
        if (value.includes("&quot;")) value = value.replace(/&quot;/g, '"');
      }
      if (key === "__proto__") continue;
      const attrs = (node.attrs ??= {});
      // The reference uses an ordinary object to remember valueless names.
      // Its built-in keys also count as present when this option is enabled.
      if (booleanAttrs && Object.hasOwn(Object.prototype, key)) value = true;
      // The first value wins, but a valueless occurrence sets the boolean flag.
      if (value === true || !Object.hasOwn(attrs, key)) attrs[key] = value;
    }
    return -1;
  }

  function open(start) {
    const end = nameEnd(html, start);
    if (end === length) {
      // The adapter consumed a prefix of a text-only tag as trailing text.
      // Keep its EOF position without appending the fragment to the tree.
      if (position && !xml && !foreign && length - start <= 9) {
        const prefix = html.slice(start).toLowerCase();
        if ("plaintext".startsWith(prefix) || [...rawEnds.keys()].some((name) => name.startsWith(prefix))) {
          cursor = length;
        }
      }
      return length;
    }
    const tag = tagName(start, end);
    const openStart = cursor;
    const foldedTag = xml ? "" : fold ? foldName(tag) : tag;
    const name = fold ? foldedTag : tag;
    if (!xml && foreign && foldedTag !== "font" && foreignBreakoutTags.has(foldedTag)) {
      while (foreign) pop(openStart - 1);
    }
    let ignored = !xml && name === "form" && isOpen("form");
    // A name can close its parents even if the attributes never finish.
    if (!xml && parent && !ignored) {
      const rule = implicit.get(name);
      if (rule instanceof Set) {
        while (parent && rule.has(names[names.length - 1])) pop(cursor - 1);
      } else if (rule && rule.target) {
        // Closed through whatever is open inside it, like an end tag.
        const open = controls?.[rule.target];
        if (open) {
          while (parent !== open) pop(cursor - 1);
          pop(cursor - 1);
          ignored = rule.ignored;
        }
      } else if (rule) {
        const targets = controls?.select ? rule.inside : rule.elsewhere;
        while (parent && targets.has(names[names.length - 1])) pop(cursor - 1);
      }
    }

    // Text mode is selected in the parent's namespace, before <title>
    // or another integration point changes it for the element's children.
    const node = { tag };
    // Reserve the key before attributes for consumers serializing the AST.
    if (position) node.location = undefined;
    let special;
    if (!xml && !foreign && tag.length >= 3 && tag.length <= 9) {
      special = lowerTags ? tag : tag.toLowerCase();
      if (special === "plaintext") node.plaintext = true;
    }
    slash = false;
    const gt = html.charCodeAt(end) === 62 ? end : attributes(node, end);
    if (gt === -1) {
      if (slash) cursor = length;
      return length;
    }
    const next = gt + 1;
    cursor = next;
    if (ignored) return next;
    if (
      !xml && foreign && foldedTag === "font" && node.attrs &&
      Object.keys(node.attrs).some((name) => {
        const lower = name.toLowerCase();
        return lower === "color" || lower === "face" || lower === "size";
      })
    ) {
      while (foreign) pop(openStart - 1);
    }
    if (position) node.location = { start: position(openStart), end: position(gt) };
    attach(node);
    if (!xml && voidTags.has(name)) return next;

    let kind;
    if (!xml) {
      const folded = special || (foreign && (tag.length === 3 || tag.length === 4) ? tag.toLowerCase() : tag);
      if (folded === "svg" || folded === "math") kind = folded;
      else if (foreign) {
        const integrationName = foldName(tag);
        if (
          integrationPoints.has(integrationName) &&
          (integrationName !== "foreignobject" || context?.kind === "svg")
        ) kind = "html";
      }
    }
    // A foreign element closes on '/>', including HTML integration points
    // themselves; only their children are parsed as HTML.
    if (slash && (selfClosing || foreign || kind)) {
      if (lowerTags) node.tag = tag.toLowerCase();
      return next;
    }
    if (kind) {
      context = { outer: context, kind, depth: stack.length };
      foreign = kind !== "html";
    }
    // Track only changes in scope. Repeated options must not rescan all
    // ancestors. A button retains its select; a select hides an outer button.
    if (!xml && (name === "select" || name === "button" || (controls && (kind || scope.has(name))))) {
      controls = {
        outer: controls,
        depth: stack.length,
        select: name === "select" ? node : name === "button" ? controls?.select : undefined,
        button: name === "button" ? node : undefined,
      };
    }
    stack.push(node);
    names.push(name);
    parent = node;
    if (counts) counts.set(name, (counts.get(name) || 0) + 1);
    if (!special) return next;
    if (special === "plaintext") {
      emitText(next, length, special);
      return length;
    }
    const terminator = rawEnds.get(special);
    if (!terminator) return next;
    terminator.lastIndex = next;
    const match = terminator.exec(html);
    emitText(next, match ? match.index : length, special);
    if (!match) return length;
    return endTag(match.index + 2);
  }

  function endTag(start) {
    const end = nameEnd(html, start);
    if (end === length) return length;
    // Include trailing whitespace in a complete end tag, but preserve the
    // reference position for malformed or unfinished tags.
    let at = end;
    while (space(html.charCodeAt(at))) at++;
    const complete = html.charCodeAt(at) === 62;
    close(tagName(start, end), complete ? at : end);
    if (complete) return at + 1;
    const gt = html.indexOf(">", at);
    if (gt < 0) {
      cursor = length;
      return length;
    }
    return gt + 1;
  }

  function comment(from) {
    if (!xml && html[from] === ">") {
      attach("<!---->");
      return from + 1;
    }
    if (!xml && html.startsWith("->", from)) {
      attach("<!---->");
      return from + 2;
    }
    COMMENT_END.lastIndex = from;
    const match = COMMENT_END.exec(html);
    let value = html.slice(from, match ? match.index : length);
    if (!match && !xml) value = value.replace(/(?:--!|--|-)$/, "");
    attach(`<!--${value}-->`);
    // At EOF the adapter reports the comment end at the buffer length,
    // rather than the index of a closing '>'.
    return match ? COMMENT_END.lastIndex : length + 1;
  }

  // Only an ignored </> changes how the next bogus comment is exposed.
  // The location cursor can also lag behind after e.g. </name extra>.
  let ignoredEnd = -1;
  function declaration(start) {
    const from = start + 2;
    if (html.startsWith("<!--", start)) return comment(from + 2);
    if (html.startsWith("<![CDATA[", start)) {
      // Browsers read a section when the current node is not an HTML element:
      // in XML, with the option, in foreign content and in an integration
      // point itself. Elsewhere it is a bogus comment that ends at the next
      // '>', so markup inside it is not swallowed.
      const read = xml || options.recognizeCDATA || foreign || (context?.kind === "html" && stack.length === context.depth + 1);
      const end = html.indexOf(read ? "]]>" : ">", from + 7);
      if (!read) {
        attach(`<!--${html.slice(from, end === -1 ? length : end)}-->`);
        return end === -1 ? length + 1 : end + 1;
      }
      if (end === -1) {
        // Like browsers, an unclosed section runs to the end of the source.
        // Missing delimiters are restored, not a second copy of them.
        const content = html.slice(from + 7);
        const bare = xml || options.recognizeCDATA || content.startsWith("<![CDATA[") || ignoredEnd === start;
        if (content) text(bare ? content : `${html.slice(start)}]]>`);
        return content ? length + 1 : cursor;
      }
      const content = html.slice(from + 7, end);
      if (xml || options.recognizeCDATA) text(content);
      else text(ignoredEnd !== start && !content.startsWith("<![CDATA[") ? html.slice(start, end + 3) : content);
      return end + 3;
    }
    const pi = html[start + 1] === "?";
    const tail = xml && pi ? "?>" : ">";
    // XML declarations consume their first character (and the character
    // after a single dash) while distinguishing them from comments.
    const skip = xml && !pi ? (html[from] === "-" ? 2 : 1) : 0;
    const end = html.indexOf(tail, from + skip);
    if (end < 0 && xml) {
      if (from === length) return cursor;
      text(html.slice(from));
      return length;
    }
    const doctype = !pi && !xml && html.slice(from, from + 7).toLowerCase() === "doctype";
    if (end < 0 && doctype) return cursor;
    const data = html.slice(from - 1, end === -1 ? length : end);
    if (!xml && !doctype && ignoredEnd === start) {
      attach(`<!--${pi ? data : data.slice(1)}-->`);
    } else {
      const name = doctype ? "!doctype" : data.split(/[\s/]/, 1)[0];
      directive(name, xml && pi ? data + "?" : data);
    }
    return end < 0 ? length + 1 : end + tail.length;
  }

  let at = 0;
  let start = 0;
  while (at < length) {
    const lt = html.indexOf("<", at);
    if (lt === -1) break;
    emitText(start, lt);
    const next = html.charCodeAt(lt + 1);
    if (next === 33 || next === 63) {
      cursor = declaration(lt);
      at = cursor <= lt ? length : cursor;
    } else if (next === 47) {
      let from = lt + 2;
      if (xml) while (space(html.charCodeAt(from))) from++;
      const code = html.charCodeAt(from);
      if (tagStart(code, xml)) {
        at = endTag(from);
      } else if (code === 62 && !xml) {
        at = ignoredEnd = from + 1;
      } else if (from >= length || code === 62) {
        start = lt;
        at = from;
        continue;
      } else {
        const gt = html.indexOf(">", from);
        attach(`<!--${html.slice(from, gt < 0 ? length : gt)}-->`);
        at = cursor = gt < 0 ? length + 1 : gt + 1;
      }
    } else if (tagStart(next, xml)) {
      at = open(lt + 1);
    } else {
      start = lt;
      at = lt + 1;
      continue;
    }
    start = at;
  }
  emitText(start, length);
  // Every node is attached on open. Only locations and SVG names need EOF fixups.
  if (position || lowerTags) while (parent) pop(cursor - 1);
  return root;
}

exports.parser = parse;
