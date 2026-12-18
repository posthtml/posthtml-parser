import engine = require("posthtml-parser");

const options: engine.Options = {
  xmlMode: true,
  sourceLocations: true,
  lowerCaseTags: false,
  lowerCaseAttributeNames: true,
  recognizeNoValueAttribute: true,
  recognizeSelfClosing: true,
};
const tree: engine.Node[] = engine.parser("<Root CHECKED />", options);
const root = tree[0];
if (typeof root === "object") {
  const column: number | undefined = root.location?.end.column;
  const checked: string | number | boolean | undefined = root.attrs?.checked;
  void [column, checked];
}

const custom = { xmlMode: true, Tokenizer: class {} };
// @ts-expect-error A tokenizer is unsupported even when passed via a variable.
engine.parser("<Root />", custom);
