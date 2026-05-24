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
import { ExtendedAttributes } from "./extended-attributes.ts";
import { Default } from "./default.ts";

export class Field extends Base {
  idlType!: Type;
  default!: Default | null;

  /**
   * @param tokeniser
   */
  static parse(tokeniser: Tokeniser): Field {
    const tokens: TokenBag = {};
    const ret = autoParenter(new Field({ source: tokeniser.source, tokens }));
    ret.extAttrs = ExtendedAttributes.parse(tokeniser);
    tokens.required = tokeniser.consume("required");
    ret.idlType = type_with_extended_attributes(tokeniser, "dictionary-type") ||
      tokeniser.error("Dictionary member lacks a type");
    tokens.name = tokeniser.consumeKind("identifier") ||
      tokeniser.error("Dictionary member lacks a name");
    ret.default = Default.parse(tokeniser);
    if (tokens.required && ret.default) {
      tokeniser.error("Required member must not have a default");
    }
    tokens.termination = tokeniser.consume(";") ||
      tokeniser.error("Unterminated dictionary member, expected `;`");
    return ret.this;
  }

  get type(): "field" {
    return "field";
  }
  get name(): string {
    return unescape(this.tokens.name!.value);
  }
  get required(): boolean {
    return !!this.tokens.required;
  }

  *validate(
    defs: ValidationDefinitions,
  ): Iterable<WebIDLErrorData> {
    yield* this.idlType.validate(defs);
  }

  /** @param w */
  write<Output = string>(w: Writer<Output>): Output | string {
    const { parent } = this;
    return w.ts.definition(
      w.ts.wrap([
        this.extAttrs.write(w),
        w.token(this.tokens.required),
        w.ts.type(this.idlType.write(w)),
        w.name_token(this.tokens.name!, { data: this, parent }),
        this.default ? this.default.write(w) : "",
        w.token(this.tokens.termination),
      ]),
      { data: this, parent },
    );
  }
}
