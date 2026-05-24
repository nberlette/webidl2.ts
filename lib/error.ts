import { capitalize } from "./_helpers.ts";
import type {
  BaseNode,
  Token,
  TokenSource,
  WebIDLErrorData,
  WebIDLErrorOptions,
} from "./types.ts";

function lastLine(text: string): string {
  const splitted = text.split(/\r\n|\r|\n/);
  return splitted[splitted.length - 1] ?? "";
}

function appendIfExist(
  base: string | null,
  target: string | undefined,
): string {
  let result = base;
  if (target) result += ` ${target}`;
  return result ?? "";
}

function contextAsText(node: BaseNode & { name?: string }): string {
  const hierarchy: (BaseNode & { name?: string })[] = [node];
  while (node && node.parent) {
    const parent = node.parent as BaseNode & { name?: string };
    hierarchy.unshift(parent);
    node = parent;
  }
  return hierarchy.map((n) => appendIfExist(n.type, n.name)).join(" -> ");
}

function error<K extends string = "syntax" | "validation">(
  source: TokenSource,
  position: number,
  current: (BaseNode & { name?: string; partial?: boolean }) | null | undefined,
  message: string,
  kind: K,
  { level = "error", autofix, ruleName }: WebIDLErrorOptions = {},
): WebIDLErrorData {
  function sliceTokens(count: number): Token[] {
    return count > 0
      ? source.slice(position, position + count)
      : source.slice(Math.max(position + count, 0), position);
  }

  function tokensToText(
    inputs: readonly Token[],
    { precedes }: { precedes?: boolean } = {},
  ): string {
    const text = inputs.map((t) => t.trivia + t.value).join("");
    const nextToken = source[position]!;
    if (nextToken.type === "eof") return text;
    if (precedes) {
      return text + nextToken.trivia;
    }
    return text.slice(nextToken.trivia.length);
  }

  const maxTokens = 5; // arbitrary but works well enough
  const line = source[position]!.type !== "eof"
    ? source[position]!.line
    : source.length > 1
    ? source[position - 1]!.line
    : 1;

  const precedingLastLine = lastLine(
    tokensToText(sliceTokens(-maxTokens), { precedes: true }),
  );

  const subsequentTokens = sliceTokens(maxTokens);
  const subsequentText = tokensToText(subsequentTokens);
  const subsequentFirstLine = subsequentText.split("\n")[0];

  const spaced = " ".repeat(precedingLastLine.length) + "^";
  const sourceContext = precedingLastLine + subsequentFirstLine + "\n" + spaced;

  const contextType = kind.toLowerCase() === "syntax" ? "since" : "inside";
  const inSourceName = source.name ? ` in ${source.name}` : "";
  const grammaticalContext = current && current.name
    ? `, ${contextType} \`${current.partial ? "partial " : ""}${
      contextAsText(current)
    }\``
    : "";
  const context = `${
    capitalize(kind)
  } error at line ${line}${inSourceName}${grammaticalContext}:\n${sourceContext}`;
  return {
    message: `${context} ${message}`,
    bareMessage: message,
    context,
    line,
    sourceName: source.name,
    level,
    ruleName,
    autofix,
    input: subsequentText,
    tokens: subsequentTokens,
  };
}

export function syntaxError(
  source: TokenSource,
  position: number,
  current: (BaseNode & { name?: string; partial?: boolean }) | null | undefined,
  message: string,
): WebIDLErrorData {
  return error(source, position, current, message, "Syntax");
}

export function validationError(
  token: Token,
  current: BaseNode,
  ruleName: string,
  message: string,
  options: WebIDLErrorOptions = {},
): WebIDLErrorData {
  options.ruleName = ruleName;
  return error(
    current.source,
    token.index,
    current,
    message,
    "Validation",
    options,
  );
}
