import type {
  BaseNode,
  Token,
  TokenSource,
  ValidationDefinitions,
  WebIDLErrorData,
  WriterLike,
} from "../types.ts";
import { ExtendedAttributes } from "./extended-attributes.ts";

export interface BaseInitializer<
  Tokens extends Record<string, Token | null | undefined> = Record<
    string,
    Token | null | undefined
  >,
> {
  source: TokenSource;
  tokens: Tokens;
}

export abstract class Base implements BaseNode {
  abstract readonly type: string | null;

  readonly this: this;
  readonly source: TokenSource;
  tokens: Record<string, Token | null | undefined>;
  parent: BaseNode | null;
  extAttrs: ExtendedAttributes;

  constructor({ source, tokens }: BaseInitializer) {
    if (new.target === Base) {
      throw new TypeError("Cannot instantiate abstract class Base directly");
    }

    this.source = source;
    this.tokens = tokens;
    this.parent = null;
    const xtokens: Record<string, Token | null | undefined> = {};
    for (const [key, value] of Object.entries(tokens)) {
      if (value && value.type === "extended-attribute") {
        xtokens[key] = value;
      }
    }
    this.extAttrs = new ExtendedAttributes({ source, tokens: xtokens });
    this.this = this;

    Object.defineProperties(this, {
      source: { value: source },
      tokens: { value: tokens, writable: true },
      parent: { value: null, writable: true },
      this: { value: this }, // useful when escaping from proxy
    });
  }

  abstract write<Output = string>(writer: WriterLike<Output>): Output | string;

  *validate(defs: ValidationDefinitions): Iterable<WebIDLErrorData> {
    // intended to be overridden by subclasses as needed

    // ugly hack to ensure defs is considered used and to silence lint errors
    // regarding no yield being used in this base implementation.
    yield (void defs)!;
  }

  toJSON(): Record<string, unknown> {
    const json: Record<string, unknown> = {
      type: undefined,
      name: undefined,
      inheritance: undefined,
    };
    // deno-lint-ignore no-this-alias
    let proto: object | null = this;
    while (proto !== Object.prototype) {
      const descMap = Object.getOwnPropertyDescriptors(proto);
      for (const [key, value] of Object.entries(descMap)) {
        if (value.enumerable || value.get) {
          json[key] = (this as unknown as Record<string, unknown>)[key];
        }
      }
      proto = Object.getPrototypeOf(proto);
    }
    return json;
  }
}
