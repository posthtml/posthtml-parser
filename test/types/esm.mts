import { parser, type Node, type Options } from "../../dist/index.js";

const options: Options = {
  decodeEntities: true,
  recognizeNoValueAttribute: true,
};
const tree: Node[] = parser("<input disabled>", options);
void tree;

const flagged: Node = parser("<plaintext>x")[0];
const plaintext: boolean | undefined = typeof flagged === "object" ? flagged.plaintext : undefined;
void plaintext;

// @ts-expect-error HTML input must be a string.
parser(123);
