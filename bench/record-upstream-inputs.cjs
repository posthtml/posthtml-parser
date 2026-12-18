"use strict";

// Records every string handed to htmlparser2 by its own test suite, so the
// inputs can be replayed against another engine. Test expectations are not
// copied: the reference output is produced by the current posthtml-parser.
//
// Usage (inside a htmlparser2 checkout with dev dependencies installed):
//   node <this file> <checkout> <output.json>

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const checkout = path.resolve(process.argv[2]);
const output = path.resolve(process.argv[3]);
const tmp = fs.mkdtempSync(path.join(checkout, ".posthtml-record-"));
const setup = path.join(tmp, "setup.ts");
const config = path.join(tmp, "config.mjs");

// Vitest runs test files in separate workers, so each file writes its own part.
const recorder = `
import fs from 'node:fs';
import path from 'node:path';
import {afterAll, expect} from 'vitest';
import {Parser} from '../src/Parser.ts';
import Tokenizer from '../src/Tokenizer.ts';

const inputs = new Set();
const events = [];
for (const [type, names] of [[Parser, ['write', 'end', 'parseComplete']], [Tokenizer, ['write', 'end']]]) {
  for (const name of names) {
    const original = type.prototype[name];
    type.prototype[name] = function (data) {
      if (typeof data === 'string' && data.length > 0) inputs.add(data);
      if (name === 'parseComplete' && path.basename(expect.getState().testPath) === 'Parser.events.spec.ts') {
        events.push([data, this.options]);
      }
      return original.apply(this, arguments);
    };
  }
}
afterAll(() => {
  const file = path.join(${JSON.stringify(tmp)}, path.basename(expect.getState().testPath) + '.json');
  fs.writeFileSync(file, JSON.stringify({inputs: [...inputs], events}));
});
`;

const inputs = new Set();
const events = [];
try {
    fs.writeFileSync(setup, recorder);
    fs.writeFileSync(config, `export default {test: {setupFiles: [${JSON.stringify(setup)}]}}\n`);
    execFileSync("npm", ["run", "test:vi", "--", "--config", config], { cwd: checkout, stdio: "inherit" });
    for (const spec of fs.readdirSync(path.join(checkout, "src")).filter((f) => f.endsWith(".spec.ts"))) {
        const part = path.join(tmp, `${spec}.json`);
        const recorded = JSON.parse(fs.readFileSync(part, "utf8"));
        for (const input of recorded.inputs) inputs.add(input);
        events.push(...recorded.events);
    }
} finally {
    fs.rmSync(tmp, { recursive: true, force: true });
}

if (!inputs.size || !events.length) throw new Error("Missing upstream inputs or event cases");
const sorted = [...inputs].sort((a, b) => a.length - b.length || (a < b ? -1 : a > b ? 1 : 0));
const cases = events.map(([html, options]) => {
    const index = sorted.indexOf(html);
    if (index < 0) throw new Error("Missing complete input");
    return { index, options };
});
fs.writeFileSync(output, JSON.stringify({ inputs: sorted, events: cases }, null, 2) + "\n");
console.log(`Recorded ${sorted.length} inputs and ${events.length} event cases to ${output}`);
