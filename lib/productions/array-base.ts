import type { BaseNode, Token, TokenSource } from "../types.ts";

export interface ArrayBaseInitializer<
  Tokens extends Record<string, Token | null | undefined> = Record<
    string,
    Token | null | undefined
  >,
> {
  source: TokenSource;
  tokens: Tokens;
}

export class ArrayBase<Item = unknown> extends Array<Item> {
  declare readonly source: TokenSource;
  declare tokens: Record<string, Token | null | undefined>;
  declare parent: BaseNode | null;

  constructor({ source, tokens }: ArrayBaseInitializer) {
    super();
    Object.defineProperties(this, {
      source: { value: source },
      tokens: { value: tokens },
      parent: { value: null, writable: true },
    });
  }
}
