import type {
  BaseNode,
  IDLRootType,
  RequiredWriteTemplates,
  Token,
  WriteOptions,
  WriterContext,
  WriterLike,
  WriterTokenWrapper,
  WriteTemplates,
} from "./types.ts";

function noop<T>(arg: T): T {
  return arg;
}

const templates: RequiredWriteTemplates<string> = {
  wrap: (items) => items.join(""),
  trivia: noop,
  name: noop,
  reference: noop,
  type: noop,
  generic: noop,
  nameless: noop,
  inheritance: noop,
  definition: noop,
  extendedAttribute: noop,
  extendedAttributeReference: noop,
};

/** Writes AST nodes using customizable output templates. */
export class Writer<Output = string> implements WriterLike<Output> {
  ts: RequiredWriteTemplates<Output>;

  constructor(ts: WriteTemplates<Output> = {}) {
    this.ts = Object.assign(
      {},
      templates as unknown as RequiredWriteTemplates<Output>,
      ts,
    );
  }

  reference(
    raw: Output | string,
    { unescaped, context }: { unescaped?: string; context?: BaseNode },
  ): Output | string {
    if (!unescaped) {
      unescaped = typeof raw === "string" && raw.startsWith("_")
        ? raw.slice(1)
        : String(raw);
    }
    return this.ts.reference(raw, unescaped, context);
  }

  token<Args extends readonly unknown[]>(
    t: Token | null | undefined,
    wrapper?: WriterTokenWrapper<Output, Args>,
    ...args: Args
  ): Output | string {
    if (!t) {
      return "";
    }
    const value = wrapper ? wrapper(t.value, ...args) : t.value;
    return this.ts.wrap([this.ts.trivia(t.trivia), value]);
  }

  reference_token(
    t: Token | null | undefined,
    context?: BaseNode,
  ): Output | string {
    return context
      ? this.token(t, this.reference.bind(this), { context })
      : this.token(t, this.reference.bind(this), {});
  }

  name_token(t: Token | null | undefined, arg: WriterContext): Output | string {
    return this.token(t, this.ts.name, arg);
  }

  identifier(
    id: { tokens: { value: Token; separator?: Token } },
    context?: BaseNode,
  ): Output {
    return this.ts.wrap([
      this.reference_token(id.tokens.value, context),
      this.token(id.tokens.separator),
    ]);
  }
}

/**
 * Serialize a Web IDL AST back to source text, optionally using writer templates.
 *
 * @example
 * ```ts
 * import assert from "node:assert/strict";
 * import { parse, write } from "./index.ts";
 *
 * const ast = parse("interface Example {};");
 * assert.equal(write(ast), "interface Example {};");
 * ```
 */
export function write(ast: readonly IDLRootType[]): string;
export function write<Output>(
  ast: readonly IDLRootType[],
  options: WriteOptions<Output>,
): Output;
export function write<Output = string>(
  ast: readonly IDLRootType[],
  { templates: ts = templates as unknown as WriteTemplates<Output> }:
    WriteOptions<Output> = {},
): Output {
  const fullTemplates = Object.assign(
    {},
    templates as unknown as RequiredWriteTemplates<Output>,
    ts,
  );

  const w = new Writer(fullTemplates);

  return fullTemplates.wrap(ast.map((it) => it.write(w)));
}
