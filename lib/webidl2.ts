import { Tokeniser } from "./tokeniser.ts";
import { Enum } from "./productions/enum.ts";
import { Includes } from "./productions/includes.ts";
import { ExtendedAttributes } from "./productions/extended-attributes.ts";
import { Typedef } from "./productions/typedef.ts";
import { CallbackFunction } from "./productions/callback.ts";
import { Interface } from "./productions/interface.ts";
import { Mixin } from "./productions/mixin.ts";
import { Dictionary } from "./productions/dictionary.ts";
import { Namespace } from "./productions/namespace.ts";
import { CallbackInterface } from "./productions/callback-interface.ts";
import { autoParenter } from "./productions/helpers.ts";
import { Eof } from "./productions/token.ts";
import type { BaseNode, IDLRootType, ParseOptions, Token } from "./types.ts";

function parseByTokens(
  tokeniser: Tokeniser,
  options: ParseOptions,
): IDLRootType[] {
  const source = tokeniser.source;

  function error(str: string): never {
    tokeniser.error(str);
  }

  function consume(...candidates: string[]): Token | undefined {
    return tokeniser.consume(...candidates);
  }

  function callback(): BaseNode | undefined {
    const callback = consume("callback");
    if (!callback) return;
    if (tokeniser.probe("interface")) {
      return CallbackInterface.parse(tokeniser, callback, {
        ...options?.extensions?.callbackInterface,
      });
    }
    return CallbackFunction.parse(tokeniser, callback);
  }

  function interface_(
    opts: Record<string, unknown> = {},
  ): BaseNode | undefined {
    const base = consume("interface");
    if (!base) return;
    return (
      Mixin.parse(tokeniser, base, {
        ...opts,
        ...options?.extensions?.mixin,
      }) ||
      Interface.parse(tokeniser, base, {
        ...opts,
        ...options?.extensions?.interface,
      }) ||
      error("Interface has no proper body")
    );
  }

  function partial(): BaseNode | undefined {
    const partial = consume("partial");
    if (!partial) return;
    return (
      Dictionary.parse(tokeniser, {
        partial,
        ...options?.extensions?.dictionary,
      }) ||
      interface_({ partial }) ||
      Namespace.parse(tokeniser, {
        partial,
        ...options?.extensions?.namespace,
      }) ||
      error("Partial doesn't apply to anything")
    );
  }

  function definition(): BaseNode | undefined {
    if (options.productions) {
      for (const production of options.productions) {
        const result = production(tokeniser);
        if (result) {
          return result;
        }
      }
    }

    return (
      callback() ||
      interface_() ||
      partial() ||
      Dictionary.parse(tokeniser, options?.extensions?.dictionary) ||
      Enum.parse(tokeniser) ||
      Typedef.parse(tokeniser) ||
      Includes.parse(tokeniser) ||
      Namespace.parse(tokeniser, options?.extensions?.namespace)
    );
  }

  function definitions(): IDLRootType[] {
    if (!source.length) return [];
    const defs: IDLRootType[] = [];
    while (true) {
      const ea = ExtendedAttributes.parse(tokeniser);
      const def = definition();
      if (!def) {
        if (ea.length) error("Stray extended attributes");
        break;
      }
      autoParenter(def).extAttrs = ea;
      defs.push(def as IDLRootType);
    }
    const eof = Eof.parse(tokeniser);
    if (options.concrete) {
      defs.push(eof as IDLRootType);
    }
    return defs;
  }

  const res = definitions();
  if (tokeniser.position < source.length) error("Unrecognised tokens");
  return res;
}

/**
 * Parse Web IDL text into an abstract syntax tree.
 *
 * @example
 * ```ts
 * import assert from "node:assert/strict";
 * import { parse } from "./index.ts";
 *
 * const [iface] = parse("interface Example { attribute DOMString value; };");
 * assert.equal(iface.type, "interface");
 * assert.equal(iface.name, "Example");
 * ```
 */
export function parse(str: string, options: ParseOptions = {}): IDLRootType[] {
  const tokeniser = new Tokeniser(str);
  if (typeof options.sourceName !== "undefined") {
    tokeniser.source.name = options.sourceName;
  }
  return parseByTokens(tokeniser, options);
}
