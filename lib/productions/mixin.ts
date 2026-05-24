import type { Tokeniser } from "../tokeniser.ts";
import { Container } from "./container.ts";
import type { ContainerParseOptions, Token, TokenBag } from "../types.ts";
import { Constant } from "./constant.ts";
import { Attribute } from "./attribute.ts";
import { Operation } from "./operation.ts";
import { stringifier } from "./helpers.ts";

export class Mixin extends Container {
  /**
   * @param tokeniser
   * @param base
   * @param [options]
   * @param [options.extMembers]
   * @param [options.partial]
   */
  static parse(
    tokeniser: Tokeniser,
    base: Token,
    { extMembers = [], partial }: ContainerParseOptions = {},
  ): Mixin | undefined {
    const tokens: TokenBag = { partial, base };
    tokens.mixin = tokeniser.consume("mixin");
    if (!tokens.mixin) {
      return;
    }
    return Container.parseContainer(
      tokeniser,
      new Mixin({ source: tokeniser.source, tokens }),
      {
        allowedMembers: [
          ...extMembers,
          [Constant.parse],
          [stringifier],
          [Attribute.parse, { noInherit: true }],
          [Operation.parse, { regular: true }],
        ],
      },
    ) as Mixin;
  }

  get type(): "interface mixin" {
    return "interface mixin";
  }
}
