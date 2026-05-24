import type { Tokeniser } from "../tokeniser.ts";
import type { Writer } from "../writer.ts";
import { Base } from "./base.ts";
import type { TokenBag } from "../types.ts";
import { unescape } from "./helpers.ts";

export class Includes extends Base {
  /**
   * @param tokeniser
   */
  static parse(tokeniser: Tokeniser): Includes | undefined {
    const target = tokeniser.consumeKind("identifier");
    if (!target) {
      return;
    }
    const tokens: TokenBag = { target };
    tokens.includes = tokeniser.consume("includes");
    if (!tokens.includes) {
      tokeniser.unconsume(target.index);
      return;
    }
    tokens.mixin = tokeniser.consumeKind("identifier") ||
      tokeniser.error("Incomplete includes statement");
    tokens.termination = tokeniser.consume(";") ||
      tokeniser.error("No terminating ; for includes statement");
    return new Includes({ source: tokeniser.source, tokens });
  }

  get type(): "includes" {
    return "includes";
  }

  get target(): string {
    return unescape(this.tokens.target!.value);
  }

  get includes(): string {
    return unescape(this.tokens.mixin!.value);
  }

  /** @param w */
  write<Output = string>(w: Writer<Output>): Output | string {
    return w.ts.definition(
      w.ts.wrap([
        this.extAttrs.write(w),
        w.reference_token(this.tokens.target, this),
        w.token(this.tokens.includes),
        w.reference_token(this.tokens.mixin, this),
        w.token(this.tokens.termination),
      ]),
      { data: this },
    );
  }
}
