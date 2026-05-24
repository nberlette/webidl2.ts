import type { Tokeniser } from "../tokeniser.ts";
import type { Writer } from "../writer.ts";
import { Base } from "./base.ts";
import type { TokenBag } from "../types.ts";
import { Type } from "./type.ts";
import {
  autoParenter,
  const_data,
  const_value,
  primitive_type,
  unescape,
} from "./helpers.ts";

export class Constant extends Base {
  idlType!: Type;

  /**
   * @param tokeniser
   */
  static parse(tokeniser: Tokeniser): Constant | undefined {
    const tokens: TokenBag = {};
    tokens.base = tokeniser.consume("const");
    if (!tokens.base) {
      return;
    }
    let idlType = primitive_type(tokeniser);
    if (!idlType) {
      const base = tokeniser.consumeKind("identifier") ||
        tokeniser.error("Const lacks a type");
      idlType = new Type({ source: tokeniser.source, tokens: { base } });
    }
    if (tokeniser.probe("?")) {
      tokeniser.error("Unexpected nullable constant type");
    }
    idlType.type = "const-type";
    tokens.name = tokeniser.consumeKind("identifier") ||
      tokeniser.error("Const lacks a name");
    tokens.assign = tokeniser.consume("=") ||
      tokeniser.error("Const lacks value assignment");
    tokens.value = const_value(tokeniser) ||
      tokeniser.error("Const lacks a value");
    tokens.termination = tokeniser.consume(";") ||
      tokeniser.error("Unterminated const, expected `;`");
    const ret = new Constant({ source: tokeniser.source, tokens });
    autoParenter(ret).idlType = idlType;
    return ret;
  }

  get type(): "const" {
    return "const";
  }
  get name(): string {
    return unescape(this.tokens.name!.value);
  }
  get value(): ReturnType<typeof const_data> {
    return const_data(this.tokens.value!);
  }

  /** @param w */
  write<Output = string>(w: Writer<Output>): Output | string {
    const { parent } = this;
    return w.ts.definition(
      w.ts.wrap([
        this.extAttrs.write(w),
        w.token(this.tokens.base),
        w.ts.type(this.idlType.write(w)),
        w.name_token(this.tokens.name!, { data: this, parent }),
        w.token(this.tokens.assign),
        w.token(this.tokens.value),
        w.token(this.tokens.termination),
      ]),
      { data: this, parent },
    );
  }
}
