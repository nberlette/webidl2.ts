import type { Tokeniser } from "../tokeniser.ts";
import type { Writer } from "../writer.ts";
import type { Argument } from "./argument.ts";
import { Base } from "./base.ts";
import type {
  TokenBag,
  ValidationDefinitions,
  WebIDLErrorData,
} from "../types.ts";
import { argument_list, autoParenter } from "./helpers.ts";

export class Constructor extends Base {
  arguments!: Argument[];

  /**
   * @param tokeniser
   */
  static parse(tokeniser: Tokeniser): Constructor | undefined {
    const base = tokeniser.consume("constructor");
    if (!base) {
      return;
    }
    const tokens: TokenBag = { base };
    tokens.open = tokeniser.consume("(") ||
      tokeniser.error("No argument list in constructor");
    const args = argument_list(tokeniser);
    tokens.close = tokeniser.consume(")") ||
      tokeniser.error("Unterminated constructor");
    tokens.termination = tokeniser.consume(";") ||
      tokeniser.error("No semicolon after constructor");
    const ret = new Constructor({ source: tokeniser.source, tokens });
    autoParenter(ret).arguments = args;
    return ret;
  }

  get type(): "constructor" {
    return "constructor";
  }

  *validate(
    defs: ValidationDefinitions,
  ): Iterable<WebIDLErrorData> {
    for (const argument of this.arguments) {
      yield* argument.validate(defs);
    }
  }

  /** @param w */
  write<Output = string>(w: Writer<Output>): Output | string {
    const { parent } = this;
    return w.ts.definition(
      w.ts.wrap([
        this.extAttrs.write(w),
        w.token(this.tokens.base!, w.ts.nameless, { data: this, parent }),
        w.token(this.tokens.open),
        w.ts.wrap(this.arguments.map((arg) => arg.write(w))),
        w.token(this.tokens.close),
        w.token(this.tokens.termination),
      ]),
      { data: this, parent },
    );
  }
}
