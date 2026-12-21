import { parser, type Directive, type Node, type Options } from "posthtml-parser";

const php: Directive = { name: /^\?php/, start: "<", end: ">" };
const options: Options = { directives: [php], decodeEntities: true, recognizeCDATA: true };
const tree: Node[] = parser("<?php echo 1; ?><plaintext>x", options);
const node = tree[1];
const plaintext: boolean | undefined = typeof node === "object" ? node.plaintext : undefined;
void plaintext;

// @ts-expect-error The input must be a complete string.
parser(123);
// @ts-expect-error Entity decoding is a boolean option.
parser("x", { decodeEntities: "yes" });
