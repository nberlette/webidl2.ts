import type { Tokeniser } from "../tokeniser.ts";
import { Container } from "./container.ts";
import type { ContainerParseOptions, Token, TokenBag } from "../types.ts";
import { Operation } from "./operation.ts";
import { Constant } from "./constant.ts";

export class CallbackInterface extends Container {
  /**
   * @param tokeniser
   * @param callback
   * @param [options]
   * @param [options.extMembers]
   */
  static parse(
    tokeniser: Tokeniser,
    callback: Token,
    { extMembers = [] }: ContainerParseOptions = {},
  ): CallbackInterface | undefined {
    const tokens: TokenBag = { callback };
    tokens.base = tokeniser.consume("interface");
    if (!tokens.base) {
      return;
    }
    return Container.parseContainer(
      tokeniser,
      new CallbackInterface({ source: tokeniser.source, tokens }),
      {
        allowedMembers: [
          ...extMembers,
          [Constant.parse],
          [Operation.parse, { regular: true }],
        ],
      },
    ) as CallbackInterface;
  }

  get type(): "callback interface" {
    return "callback interface";
  }
}
