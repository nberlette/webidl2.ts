import type {
  ContainerParseOptions,
  Token,
  TokenBag,
  ValidationDefinitions,
  WebIDLErrorData,
} from "../types.ts";
import type { Base } from "./base.ts";

import { Attribute } from "./attribute.ts";
import { Constant } from "./constant.ts";
import { Container } from "./container.ts";
import { Constructor } from "./constructor.ts";
import {
  ExtendedAttributes,
  type SimpleExtendedAttribute,
} from "./extended-attributes.ts";
import { IterableLike } from "./iterable.ts";
import { Operation } from "./operation.ts";
import { Tokeniser } from "../tokeniser.ts";

import {
  autofixAddExposedWindow,
  autoParenter,
  findLastIndex,
  getFirstToken,
  getLastIndentation,
  getMemberIndentation,
  stringifier,
} from "./helpers.ts";
import { validationError } from "../error.ts";
import { checkInterfaceMemberDuplication } from "../validators/interface.ts";

/**
 * @param tokeniser
 */
function static_member(
  tokeniser: Tokeniser,
): Attribute | Operation | undefined {
  const special = tokeniser.consume("static");
  if (!special) return;
  const member = Attribute.parse(tokeniser, { special }) ||
    Operation.parse(tokeniser, { special }) ||
    tokeniser.error("No body in static member");
  return member;
}

export class Interface extends Container {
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
    { extMembers = [], partial = null }: ContainerParseOptions = {},
  ): Interface {
    const tokens: TokenBag = { partial, base };
    return Container.parseContainer(
      tokeniser,
      new Interface({ source: tokeniser.source, tokens }),
      {
        inheritable: !partial,
        allowedMembers: [
          ...extMembers,
          [Constant.parse],
          [Constructor.parse],
          [static_member],
          [stringifier],
          [IterableLike.parse],
          [Attribute.parse],
          [Operation.parse],
        ],
      },
    ) as Interface;
  }

  get type(): "interface" {
    return "interface";
  }

  *validate(
    defs: ValidationDefinitions,
  ): Iterable<WebIDLErrorData> {
    yield* this.extAttrs.validate(defs);
    if (
      !this.partial &&
      this.extAttrs.every((extAttr) => extAttr.name !== "Exposed")
    ) {
      const message = `Interfaces must have \`[Exposed]\` extended attribute. \
To fix, add, for example, \`[Exposed=Window]\`. Please also consider carefully \
if your interface should also be exposed in a Worker scope. Refer to the \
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
    const oldConstructors = this.extAttrs.filter(
      (extAttr) => extAttr.name === "Constructor",
    );
    for (const constructor of oldConstructors) {
      const message =
        `Constructors should now be represented as a \`constructor()\` operation on the interface \
instead of \`[Constructor]\` extended attribute. Refer to the \
[WebIDL spec section on constructor operations](https://heycam.github.io/webidl/#idl-constructors) \
for more information.`;
      yield validationError(
        constructor.tokens.name!,
        this,
        "constructor-member",
        message,
        {
          autofix: autofixConstructor(this, constructor),
        },
      );
    }

    const isGlobal = this.extAttrs.some((extAttr) => extAttr.name === "Global");
    if (isGlobal) {
      const factoryFunctions = this.extAttrs.filter(
        (extAttr) => extAttr.name === "LegacyFactoryFunction",
      );
      for (const named of factoryFunctions) {
        const message =
          `Interfaces marked as \`[Global]\` cannot have factory functions.`;
        yield validationError(
          named.tokens.name!,
          this,
          "no-constructible-global",
          message,
        );
      }

      const constructors = this.members.filter(
        (member) => member.type === "constructor",
      );
      for (const named of constructors) {
        const message =
          `Interfaces marked as \`[Global]\` cannot have constructors.`;
        yield validationError(
          named.tokens.base!,
          this,
          "no-constructible-global",
          message,
        );
      }
    }

    yield* super.validate(defs);
    if (!this.partial) {
      yield* checkInterfaceMemberDuplication(defs, this);
    }
  }
}

function autofixConstructor(
  interfaceDef: Interface,
  constructorExtAttr: SimpleExtendedAttribute,
): () => void {
  interfaceDef = autoParenter(interfaceDef);
  return () => {
    const indentation = getLastIndentation(
      interfaceDef.extAttrs.tokens.open!.trivia,
    );
    const memberIndent = interfaceDef.members.length
      ? getLastIndentation(getFirstToken(interfaceDef.members[0]!).trivia)
      : getMemberIndentation(indentation);
    const constructorOp = Constructor.parse(
      new Tokeniser(`\n${memberIndent}constructor();`),
    );
    if (!constructorOp) {
      throw new TypeError("Failed to parse constructor operation");
    }
    constructorOp.extAttrs = new ExtendedAttributes({
      source: interfaceDef.source,
      tokens: {},
    });
    autoParenter(constructorOp).arguments = constructorExtAttr.arguments;

    const existingIndex = findLastIndex(
      interfaceDef.members,
      (m: Base) => m.type === "constructor",
    );
    interfaceDef.members.splice(existingIndex + 1, 0, constructorOp);

    const { close } = interfaceDef.tokens;
    if (close && !close.trivia.includes("\n")) {
      close.trivia += `\n${indentation}`;
    }

    const { extAttrs } = interfaceDef;
    const index = extAttrs.indexOf(constructorExtAttr);
    const removed = extAttrs.splice(index, 1);
    if (!extAttrs.length) {
      extAttrs.tokens.open = extAttrs.tokens.close = undefined;
    } else {
      const prev = extAttrs[index - 1], last = extAttrs[index];
      if (prev) {
        prev.tokens.separator = undefined;
      } else if (last?.tokens.name?.trivia && removed[0]?.tokens.name?.trivia) {
        if (!last.tokens.name.trivia.trim()) {
          last.tokens.name.trivia = removed[0]?.tokens.name?.trivia;
        }
      }
    }
  };
}
