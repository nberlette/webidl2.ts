import type { Tokeniser } from "../tokeniser.ts";
import type { Writer } from "../writer.ts";
import type { Type } from "./type.ts";

import { Base } from "./base.ts";
import type {
  TokenBag,
  ValidationDefinitions,
  WebIDLErrorData,
} from "../types.ts";
import {
  autoParenter,
  type_with_extended_attributes,
  unescape,
} from "./helpers.ts";

export class Typedef extends Base {
  idlType!: Type;

  /**
   * @param tokeniser
   */
  static parse(tokeniser: Tokeniser): Typedef | undefined {
    const tokens: TokenBag = {};
    const ret = autoParenter(new Typedef({ source: tokeniser.source, tokens }));
    tokens.base = tokeniser.consume("typedef");
    if (!tokens.base) {
      return;
    }
    ret.idlType = type_with_extended_attributes(tokeniser, "typedef-type") ||
      tokeniser.error("Typedef lacks a type");
    tokens.name = tokeniser.consumeKind("identifier") ||
      tokeniser.error("Typedef lacks a name");
    tokeniser.current = ret.this;
    tokens.termination = tokeniser.consume(";") ||
      tokeniser.error("Unterminated typedef, expected `;`");
    return ret.this;
  }

  get type(): "typedef" {
    return "typedef";
  }
  get name(): string {
    return unescape(this.tokens.name!.value);
  }

  *validate(defs: ValidationDefinitions): Iterable<WebIDLErrorData> {
    yield* this.idlType.validate(defs);
  }

  /** @param w */
  write<Output = string>(w: Writer<Output>): Output | string {
    return w.ts.definition(
      w.ts.wrap([
        this.extAttrs.write(w),
        w.token(this.tokens.base),
        w.ts.type(this.idlType.write(w)),
        w.name_token(this.tokens.name!, { data: this }),
        w.token(this.tokens.termination),
      ]),
      { data: this },
    );
  }
}
