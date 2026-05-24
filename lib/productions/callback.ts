import type { Argument } from "./argument.ts";
import type {
  Token,
  TokenBag,
  ValidationDefinitions,
  WebIDLErrorData,
} from "../types.ts";
import type { Tokeniser } from "../tokeniser.ts";
import type { Type } from "./type.ts";
import type { Writer } from "../writer.ts";
import { Base } from "./base.ts";
import {
  argument_list,
  autoParenter,
  return_type,
  unescape,
} from "./helpers.ts";
import { validationError } from "../error.ts";

export class CallbackFunction extends Base {
  idlType!: Type;
  arguments!: Argument[];

  /**
   * @param tokeniser
   */
  static parse(tokeniser: Tokeniser, base: Token): CallbackFunction {
    const tokens: TokenBag = { base };
    const ret = autoParenter(
      new CallbackFunction({ source: tokeniser.source, tokens }),
    );
    tokens.name = tokeniser.consumeKind("identifier") ||
      tokeniser.error("Callback lacks a name");
    tokeniser.current = ret.this;
    tokens.assign = tokeniser.consume("=") ||
      tokeniser.error("Callback lacks an assignment");
    ret.idlType = return_type(tokeniser) ||
      tokeniser.error("Callback lacks a return type");
    tokens.open = tokeniser.consume("(") ||
      tokeniser.error("Callback lacks parentheses for arguments");
    ret.arguments = argument_list(tokeniser);
    tokens.close = tokeniser.consume(")") ||
      tokeniser.error("Unterminated callback");
    tokens.termination = tokeniser.consume(";") ||
      tokeniser.error("Unterminated callback, expected `;`");
    return ret.this;
  }

  get type(): "callback" {
    return "callback";
  }

  get name(): string {
    return unescape(this.tokens.name!.value);
  }

  *validate(
    defs: ValidationDefinitions,
  ): Iterable<WebIDLErrorData> {
    yield* this.extAttrs.validate(defs);
    for (const arg of this.arguments) {
      yield* arg.validate(defs);
      if (arg.idlType.generic === "async_sequence") {
        const message =
          `async_sequence types cannot be returned as a callback argument.`;
        yield validationError(
          arg.tokens.name!,
          arg,
          "async-sequence-idl-to-js",
          message,
        );
      }
    }
    yield* this.idlType.validate(defs);
  }

  /** @param w */
  write<Output = string>(w: Writer<Output>): Output | string {
    return w.ts.definition(
      w.ts.wrap([
        this.extAttrs.write(w),
        w.token(this.tokens.base),
        w.name_token(this.tokens.name!, { data: this }),
        w.token(this.tokens.assign),
        w.ts.type(this.idlType.write(w)),
        w.token(this.tokens.open),
        ...this.arguments.map((arg) => arg.write(w)),
        w.token(this.tokens.close),
        w.token(this.tokens.termination),
      ]),
      { data: this },
    );
  }
}
