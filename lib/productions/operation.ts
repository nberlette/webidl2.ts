import type { Tokeniser } from "../tokeniser.ts";
import type { Writer } from "../writer.ts";
import { Base } from "./base.ts";
import type {
  Token,
  TokenBag,
  ValidationDefinitions,
  WebIDLErrorData,
} from "../types.ts";
import {
  argument_list,
  autoParenter,
  return_type,
  unescape,
} from "./helpers.ts";
import { validationError } from "../error.ts";
import type { Argument } from "./argument.ts";
import type { Type } from "./type.ts";

const specOps = ["getter", "setter", "deleter"] as const;

export class Operation extends Base {
  idlType!: Type | null;
  arguments!: Argument[];

  /**
   * @param tokeniser
   * @param [options]
   * @param [options.special]
   * @param [options.regular]
   */
  static parse(
    tokeniser: Tokeniser,
    { special, regular }: { special?: Token; regular?: Token | boolean } = {},
  ): Operation {
    const tokens: TokenBag = { special };
    const ret = autoParenter(
      new Operation({ source: tokeniser.source, tokens }),
    );
    if (special && special.value === "stringifier") {
      if ((tokens.termination = tokeniser.consume(";"))) {
        ret.arguments = [];
        return ret;
      }
    }
    if (!special && !regular) {
      tokens.special = tokeniser.consume(...specOps);
    }
    ret.idlType = return_type(tokeniser) ||
      tokeniser.error("Missing return type");
    tokens.name = tokeniser.consumeKind("identifier") ||
      tokeniser.consume("includes");
    tokens.open = tokeniser.consume("(") ||
      tokeniser.error("Invalid operation");
    ret.arguments = argument_list(tokeniser);
    tokens.close = tokeniser.consume(")") ||
      tokeniser.error("Unterminated operation");
    tokens.termination = tokeniser.consume(";") ||
      tokeniser.error("Unterminated operation, expected `;`");
    return ret.this;
  }

  get type(): "operation" {
    return "operation";
  }

  get name(): string {
    const { name } = this.tokens;
    return name ? unescape(name.value) : "";
  }

  get special(): string {
    return this.tokens.special?.value || "";
  }

  *validate(defs: ValidationDefinitions): Iterable<WebIDLErrorData> {
    yield* this.extAttrs.validate(defs);

    if (!this.name && ["", "static"].includes(this.special)) {
      const message =
        `Regular or static operations must have both a return type and an identifier.`;
      yield validationError(this.tokens.open!, this, "incomplete-op", message);
    }

    if (this.idlType) {
      if (this.idlType.generic === "async_sequence") {
        const message =
          `async_sequence types cannot be returned by an operation.`;
        yield validationError(
          this.idlType.tokens.base!,
          this,
          "async-sequence-idl-to-js",
          message,
        );
      }
      yield* this.idlType.validate(defs);
    }

    for (const argument of this.arguments) {
      yield* argument.validate(defs);
    }
  }

  /** @param w */
  write<Output = string>(w: Writer<Output>): Output | string {
    const { parent } = this;
    const body = this.idlType
      ? [
        w.ts.type(this.idlType.write(w)),
        w.name_token(this.tokens.name!, { data: this, parent }),
        w.token(this.tokens.open),
        w.ts.wrap(this.arguments.map((arg) => arg.write(w))),
        w.token(this.tokens.close),
      ]
      : [];

    return w.ts.definition(
      w.ts.wrap([
        this.extAttrs.write(w),
        this.tokens.name
          ? w.token(this.tokens.special)
          : w.token(this.tokens.special, w.ts.nameless, { data: this, parent }),
        ...body,
        w.token(this.tokens.termination),
      ]),
      { data: this, parent },
    );
  }
}
