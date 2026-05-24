import type { Tokeniser } from "../tokeniser.ts";
import type { Writer } from "../writer.ts";
import { Base } from "./base.ts";
import { unescape } from "./helpers.ts";

export class WrappedToken extends Base {
  /**
   * @param tokeniser
   * @param type
   */
  static parser(
    tokeniser: Tokeniser,
    type: string,
  ): () => WrappedToken | undefined {
    return () => {
      const value = tokeniser.consumeKind(type);
      if (value) {
        return new WrappedToken({
          source: tokeniser.source,
          tokens: { value },
        });
      }
    };
  }

  get type(): string {
    return this.tokens.value!.type;
  }

  get value(): string {
    return unescape(this.tokens.value!.value);
  }

  /** @param w */
  write<Output = string>(w: Writer<Output>): Output | string {
    return w.ts.wrap([
      w.token(this.tokens.value),
      w.token(this.tokens.separator),
    ]);
  }
}

export class Eof extends WrappedToken {
  /**
   * @param tokeniser
   */
  static parse(tokeniser: Tokeniser): Eof | undefined {
    const value = tokeniser.consumeKind("eof");
    if (value) {
      return new Eof({ source: tokeniser.source, tokens: { value } });
    }
  }

  override get type(): "eof" {
    return "eof";
  }
}
