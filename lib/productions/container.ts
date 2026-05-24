import type { Tokeniser } from "../tokeniser.ts";
import type { Writer } from "../writer.ts";
import { Base } from "./base.ts";
import type {
  Token,
  ValidationDefinitions,
  WebIDLErrorData,
} from "../types.ts";
import { ExtendedAttributes } from "./extended-attributes.ts";
import { autoParenter, unescape } from "./helpers.ts";
import type { AllowedMember } from "../types.ts";

/**
 * @param tokeniser
 */
function inheritance(
  tokeniser: Tokeniser,
): { colon?: Token; inheritance?: Token } {
  const colon = tokeniser.consume(":");
  if (!colon) {
    return {};
  }
  const inheritance = tokeniser.consumeKind("identifier") ||
    tokeniser.error("Inheritance lacks a type");
  return { colon, inheritance };
}

export abstract class Container extends Base {
  abstract override readonly type: string;
  members!: Base[];

  /**
   * @param tokeniser A tokeniser instance to parse from.
   * @param instance An instance of the container being parsed, with the `name`
   * token already consumed and stored in `instance.tokens.name`.
   * @param options Parsing options.
   * @param [options.inheritable=false] Whether to parse inheritance for this
   * container.
   * @param options.allowedMembers An array of parser callbacks and their
   * arguments, which will be tried in order to parse each member of the
   * container. Each parser callback will be called with the tokeniser and the
   * specified arguments, and should return a parsed member or `undefined` if
   * it fails to parse. If all parser callbacks fail to parse a member, an
   * error will be thrown.
   */
  static parseContainer<T extends Container>(
    tokeniser: Tokeniser,
    instance: T,
    options: {
      inheritable?: boolean;
      allowedMembers: readonly AllowedMember[];
    },
  ): T {
    const { inheritable = false, allowedMembers } = options;
    const { tokens, type } = instance;
    tokens.name = tokeniser.consumeKind("identifier") ||
      tokeniser.error(`Missing name in ${type}`);
    tokeniser.current = instance;
    instance = autoParenter(instance);
    if (inheritable) {
      Object.assign(tokens, inheritance(tokeniser));
    }
    tokens.open = tokeniser.consume("{") || tokeniser.error(`Bodyless ${type}`);
    instance.members = [];
    while (true) {
      tokens.close = tokeniser.consume("}");
      if (tokens.close) {
        tokens.termination = tokeniser.consume(";") ||
          tokeniser.error(`Missing semicolon after ${type}`);
        return instance.this;
      }
      const ea = ExtendedAttributes.parse(tokeniser);
      let mem: Base | undefined;
      for (const [parser, ...args] of allowedMembers) {
        mem = autoParenter(parser(tokeniser, ...args) as Base | undefined);
        if (mem) {
          break;
        }
      }
      if (!mem) {
        tokeniser.error("Unknown member");
      }
      mem.extAttrs = ea;
      instance.members.push(mem.this);
    }
  }

  get partial(): boolean {
    return !!this.tokens.partial;
  }

  get name(): string {
    return unescape(this.tokens.name!.value);
  }

  get inheritance(): string | null {
    if (!this.tokens.inheritance) {
      return null;
    }
    return unescape(this.tokens.inheritance.value);
  }

  *validate(
    defs: ValidationDefinitions,
  ): Iterable<WebIDLErrorData> {
    for (const member of this.members) {
      if (member.validate) {
        yield* member.validate(defs);
      }
    }
  }

  /** @param w */
  write<Output = string>(w: Writer<Output>): Output | string {
    const inheritance = this.tokens.inheritance
      ? w.ts.wrap([
        w.token(this.tokens.colon),
        w.ts.trivia(this.tokens.inheritance.trivia),
        w.ts.inheritance(
          w.reference(this.tokens.inheritance.value, { context: this }),
        ),
      ])
      : "";

    return w.ts.definition(
      w.ts.wrap([
        this.extAttrs.write(w),
        w.token(this.tokens.callback),
        w.token(this.tokens.partial),
        w.token(this.tokens.base),
        w.token(this.tokens.mixin),
        w.name_token(this.tokens.name!, { data: this }),
        inheritance,
        w.token(this.tokens.open),
        w.ts.wrap(this.members.map((m) => m.write(w))),
        w.token(this.tokens.close),
        w.token(this.tokens.termination),
      ]),
      { data: this },
    );
  }
}
