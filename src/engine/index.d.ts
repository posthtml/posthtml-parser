export type Directive = {
  name: string | RegExp;
  start: string;
  end: string;
};

export type Options = {
  directives?: Directive[];
  xmlMode?: boolean;
  decodeEntities?: boolean;
  lowerCaseTags?: boolean;
  lowerCaseAttributeNames?: boolean;
  recognizeCDATA?: boolean;
  recognizeSelfClosing?: boolean;
  sourceLocations?: boolean;
  recognizeNoValueAttribute?: boolean;
  /** The direct string parser cannot use a custom tokenizer. */
  Tokenizer?: never;
};

type Position = { line: number; column: number };

export type Tag = string | boolean;
export type Attributes = Record<string, string | number | boolean>;
export type Content = NodeText | Array<Node | Node[]>;
export type NodeText = string | number;
export type NodeTag = {
  tag?: Tag;
  attrs?: Attributes;
  content?: Content;
  /** Inclusive, one-based positions. Columns count UTF-16 code units. */
  location?: { start: Position; end: Position };
  /** HTML plaintext consumes all remaining input, including apparent end tags. */
  plaintext?: boolean;
};
export type Node = NodeText | NodeTag;

export declare const parser: (html: string, options?: Options) => Node[];
