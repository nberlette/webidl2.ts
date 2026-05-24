import type { Tokeniser } from "../tokeniser.ts";
import type { Writer } from "../writer.ts";
import { Base } from "./base.ts";
import type { Token, TokenBag, TokenSource } from "../types.ts";
import { const_data, const_value } from "./helpers.ts";

interface DefaultInitializer {
  source: TokenSource;
  tokens: TokenBag;
  expression: Token[];
}

export class Default extends Base {
  declare expression: Token[];

  /**
   * @param tokeniser
   */
  static parse(tokeniser: Tokeniser): Default | null {
    const assign = tokeniser.consume("=");
    if (!assign) {
      return null;
    }
    const def = const_value(tokeniser) ||
      tokeniser.consumeKind("string") ||
      tokeniser.consume("null", "[", "{") ||
      tokeniser.error("No value for default");
    const expression = [def];
    if (def.value === "[") {
      const close = tokeniser.consume("]") ||
        tokeniser.error("Default sequence value must be empty");
      expression.push(close);
    } else if (def.value === "{") {
      const close = tokeniser.consume("}") ||
        tokeniser.error("Default dictionary value must be empty");
      expression.push(close);
    }
    return new Default({
      source: tokeniser.source,
      tokens: { assign },
      expression,
    });
  }

  constructor({ source, tokens, expression }: DefaultInitializer) {
    super({ source, tokens });
    (expression as unknown as { parent: Default }).parent = this;
    Object.defineProperty(this, "expression", { value: expression });
  }

  get type(): string {
    return const_data(this.expression[0]!).type;
  }
  get value(): string | boolean | [] | undefined {
    return const_data(this.expression[0]!).value;
  }
  get negative(): boolean | undefined {
    return const_data(this.expression[0]!).negative;
  }

  /** @param w */
  write<Output = string>(w: Writer<Output>): Output | string {
    return w.ts.wrap([
      w.token(this.tokens.assign),
      ...this.expression.map((t) => w.token(t)),
    ]);
  }
}
