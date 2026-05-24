import type { Writer } from "../writer.ts";
import { Base } from "./base.ts";
import type {
  TokenBag,
  ValidationDefinitions,
  WebIDLErrorData,
} from "../types.ts";
import { Default } from "./default.ts";
import { ExtendedAttributes } from "./extended-attributes.ts";
import {
  autoParenter,
  getFirstToken,
  type_with_extended_attributes,
  unescape,
} from "./helpers.ts";
import { argumentNameKeywords, Tokeniser } from "../tokeniser.ts";
import { validationError } from "../error.ts";
import {
  dictionaryIncludesRequiredField,
  idlTypeIncludesDictionary,
} from "../validators/helpers.ts";
import type { Type } from "./type.ts";

export class Argument extends Base {
  idlType!: Type;
  default!: Default | null;

  /**
   * @param tokeniser
   */
  static parse(tokeniser: Tokeniser): Argument | undefined {
    const start_position = tokeniser.position;
    const tokens: TokenBag = {};
    const ret = autoParenter(
      new Argument({ source: tokeniser.source, tokens }),
    );
    ret.extAttrs = ExtendedAttributes.parse(tokeniser);
    tokens.optional = tokeniser.consume("optional");
    const idlType = type_with_extended_attributes(tokeniser, "argument-type");
    if (!idlType) {
      tokeniser.unconsume(start_position);
      return;
    }
    ret.idlType = idlType;
    if (!tokens.optional) {
      tokens.variadic = tokeniser.consume("...");
    }
    tokens.name = tokeniser.consumeKind("identifier") ||
      tokeniser.consume(...argumentNameKeywords);
    if (!tokens.name) {
      tokeniser.unconsume(start_position);
      return;
    }
    ret.default = tokens.optional ? Default.parse(tokeniser) : null;
    return ret.this;
  }

  get type(): "argument" {
    return "argument";
  }

  get optional(): boolean {
    return !!this.tokens.optional;
  }

  get variadic(): boolean {
    return !!this.tokens.variadic;
  }

  get name(): string {
    return unescape(this.tokens.name!.value);
  }

  /**
   * @param defs
   */
  *validate(
    defs: ValidationDefinitions,
  ): Iterable<WebIDLErrorData> {
    yield* this.extAttrs.validate(defs);
    yield* this.idlType.validate(defs);
    const result = idlTypeIncludesDictionary(this.idlType, defs, {
      useNullableInner: true,
    });
    if (result) {
      if (this.idlType.nullable) {
        const message = `Dictionary arguments cannot be nullable.`;
        yield validationError(
          this.tokens.name!,
          this,
          "no-nullable-dict-arg",
          message,
        );
      } else if (!this.optional) {
        if (
          this.parent &&
          !dictionaryIncludesRequiredField(result.dictionary, defs) &&
          isLastRequiredArgument(this)
        ) {
          const message =
            `Dictionary argument must be optional if it has no required fields`;
          yield validationError(
            this.tokens.name!,
            this,
            "dict-arg-optional",
            message,
            {
              autofix: autofixDictionaryArgumentOptionality(this),
            },
          );
        }
      } else if (!this.default) {
        const message =
          `Optional dictionary arguments must have a default value of \`{}\`.`;
        yield validationError(
          this.tokens.name!,
          this,
          "dict-arg-default",
          message,
          {
            autofix: autofixOptionalDictionaryDefaultValue(this),
          },
        );
      }
    }
  }

  /** @param w */
  write<Output = string>(w: Writer<Output>): Output | string {
    return w.ts.wrap([
      this.extAttrs.write(w),
      w.token(this.tokens.optional),
      w.ts.type(this.idlType.write(w)),
      w.token(this.tokens.variadic),
      w.name_token(this.tokens.name!, { data: this }),
      this.default ? this.default.write(w) : "",
      w.token(this.tokens.separator),
    ]);
  }
}

/**
 * @param arg
 */
function isLastRequiredArgument(arg: Argument): boolean {
  const list: Argument[] = arg.parent && "arguments" in arg.parent
    ? (arg.parent.arguments as Argument[])
    : [];
  const index = list.indexOf(arg);
  const requiredExists = list.slice(index + 1).some((a: Argument) =>
    !a.optional
  );
  return !requiredExists;
}

/**
 * @param arg
 */
function autofixDictionaryArgumentOptionality(arg: Argument): () => void {
  return () => {
    const firstToken = getFirstToken(arg.idlType);
    arg.tokens.optional = {
      ...firstToken,
      type: "optional",
      value: "optional",
    };
    firstToken.trivia = " ";
    autofixOptionalDictionaryDefaultValue(arg)();
  };
}

/**
 * @param arg
 */
function autofixOptionalDictionaryDefaultValue(arg: Argument): () => void {
  return () => {
    arg.default = Default.parse(new Tokeniser(" = {}"));
  };
}
