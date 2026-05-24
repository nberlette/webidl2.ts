import type { Tokeniser } from "../tokeniser.ts";
import { Container } from "./container.ts";
import type {
  ContainerParseOptions,
  TokenBag,
  ValidationDefinitions,
  WebIDLErrorData,
} from "../types.ts";
import { Attribute } from "./attribute.ts";
import { Operation } from "./operation.ts";
import { validationError } from "../error.ts";
import { autofixAddExposedWindow } from "./helpers.ts";
import { Constant } from "./constant.ts";

export class Namespace extends Container {
  /**
   * @param tokeniser
   * @param [options]
   * @param [options.extMembers]
   * @param [options.partial]
   */
  static parse(
    tokeniser: Tokeniser,
    { extMembers = [], partial }: ContainerParseOptions = {},
  ): Namespace | undefined {
    const tokens: TokenBag = { partial };
    tokens.base = tokeniser.consume("namespace");
    if (tokens.base) {
      return Container.parseContainer(
        tokeniser,
        new Namespace({ source: tokeniser.source, tokens }),
        {
          allowedMembers: [
            ...extMembers,
            [Attribute.parse, { noInherit: true, readonly: true }],
            [Constant.parse],
            [Operation.parse, { regular: true }],
          ],
        },
      ) as Namespace;
    }
  }

  get type(): "namespace" {
    return "namespace";
  }

  *validate(defs: ValidationDefinitions): Iterable<WebIDLErrorData> {
    if (
      !this.partial &&
      this.extAttrs.every((extAttr) => extAttr.name !== "Exposed")
    ) {
      const message = `Namespaces must have [Exposed] extended attribute. \
To fix, add, for example, [Exposed=Window]. Please also consider carefully \
if your namespace should also be exposed in a Worker scope. Refer to the \
[WebIDL spec section on Exposed](https://heycam.github.io/webidl/#Exposed) \
for more information.`;
      yield validationError(
        this.tokens.name!,
        this,
        "require-exposed",
        message,
        {
          autofix: autofixAddExposedWindow(this),
        },
      );
    }
    yield* super.validate(defs);
  }
}
