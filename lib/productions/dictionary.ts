import type { Tokeniser } from "../tokeniser.ts";
import { Container } from "./container.ts";
import type { ContainerParseOptions, TokenBag } from "../types.ts";
import { Field } from "./field.ts";

export class Dictionary extends Container {
  declare members: Field[];

  /**
   * @param tokeniser
   * @param [options]
   * @param [options.extMembers]
   * @param [options.partial]
   */
  static parse(
    tokeniser: Tokeniser,
    { extMembers = [], partial }: ContainerParseOptions = {},
  ): Dictionary | undefined {
    const tokens: TokenBag = { partial };
    tokens.base = tokeniser.consume("dictionary");
    if (!tokens.base) {
      return;
    }
    return Container.parseContainer(
      tokeniser,
      new Dictionary({ source: tokeniser.source, tokens }),
      {
        inheritable: !partial,
        allowedMembers: [...extMembers, [Field.parse]],
      },
    ) as Dictionary;
  }

  get type(): "dictionary" {
    return "dictionary";
  }
}
