import type { Tokeniser } from "../tokeniser.ts";
import type { Writer } from "../writer.ts";
import { validationError } from "../error.ts";
import type {
  ExtendedAttributeRightHandSide,
  Token,
  TokenBag,
  ValidationDefinitions,
  WebIDLErrorData,
} from "../types.ts";
import { ArrayBase } from "./array-base.ts";
import { Base, type BaseInitializer } from "./base.ts";
import { argument_list, list, unescape } from "./helpers.ts";
import type { Argument } from "./argument.ts";
import { WrappedToken } from "./token.ts";

function tokens(tokeniser: Tokeniser, tokenName: string): WrappedToken[] {
  return list(tokeniser, {
    parser: WrappedToken.parser(tokeniser, tokenName),
    listName: `${tokenName} list`,
  });
}

const extAttrValueSyntax = ["identifier", "decimal", "integer", "string"];

const shouldBeLegacyPrefixed = [
  "NoInterfaceObject",
  "LenientSetter",
  "LenientThis",
  "TreatNonObjectAsNull",
  "Unforgeable",
];

const renamedLegacies = new Map<string, string>([
  ...shouldBeLegacyPrefixed.map((name): [string, string] => [
    name,
    `Legacy${name}`,
  ]),
  ["NamedConstructor", "LegacyFactoryFunction"],
  ["OverrideBuiltins", "LegacyOverrideBuiltIns"],
  ["TreatNullAs", "LegacyNullToEmptyString"],
]);

function extAttrListItems(tokeniser: Tokeniser): WrappedToken[] {
  for (const syntax of extAttrValueSyntax) {
    const toks = tokens(tokeniser, syntax);
    if (toks.length) {
      return toks;
    }
  }
  tokeniser.error(
    "Expected identifiers, strings, decimals, or integers but none found",
  );
}

export class ExtendedAttributeParameters extends Base {
  list!: WrappedToken[] | Argument[];

  get type(): null {
    return null;
  }

  static parse(tokeniser: Tokeniser): ExtendedAttributeParameters {
    const tokens: TokenBag = { assign: tokeniser.consume("=") };
    const ret = new ExtendedAttributeParameters({
      source: tokeniser.source,
      tokens,
    });
    ret.list = [];
    if (tokens.assign) {
      tokens.asterisk = tokeniser.consume("*");
      if (tokens.asterisk) {
        return ret;
      }
      tokens.secondaryName = tokeniser.consumeKind(...extAttrValueSyntax);
    }
    tokens.open = tokeniser.consume("(");
    if (tokens.open) {
      ret.list = ret.rhsIsList
        ? extAttrListItems(tokeniser)
        : argument_list(tokeniser);
      tokens.close = tokeniser.consume(")") ||
        tokeniser.error("Unexpected token in extended attribute argument list");
    } else if (tokens.assign && !tokens.secondaryName) {
      tokeniser.error("No right hand side to extended attribute assignment");
    }
    return ret;
  }

  get rhsIsList(): boolean {
    return Boolean(
      this.tokens.assign && !this.tokens.asterisk && !this.tokens.secondaryName,
    );
  }

  get rhsType(): string | null {
    if (this.rhsIsList) {
      return `${(this.list[0] as WrappedToken).tokens.value!.type}-list`;
    }
    if (this.tokens.asterisk) {
      return "*";
    }
    if (this.tokens.secondaryName) {
      return this.tokens.secondaryName.type;
    }
    return null;
  }

  write<Output = string>(w: Writer<Output>): Output | string {
    const { rhsType } = this;
    return w.ts.wrap([
      w.token(this.tokens.assign),
      w.token(this.tokens.asterisk),
      w.reference_token(this.tokens.secondaryName, this.parent ?? undefined),
      w.token(this.tokens.open),
      ...this.list.map((param) => {
        return rhsType === "identifier-list"
          ? w.identifier(
            param as WrappedToken & {
              tokens: { value: Token; separator?: Token };
            },
            this.parent ?? undefined,
          )
          : param.write(w);
      }),
      w.token(this.tokens.close),
    ]);
  }
}

export class SimpleExtendedAttribute extends Base {
  declare params: ExtendedAttributeParameters;

  static parse(
    tokeniser: Tokeniser,
  ): SimpleExtendedAttribute | undefined {
    const name = tokeniser.consumeKind("identifier");
    if (name) {
      return new SimpleExtendedAttribute({
        source: tokeniser.source,
        tokens: { name },
        params: ExtendedAttributeParameters.parse(tokeniser),
      });
    }
  }

  constructor({
    source,
    tokens,
    params,
  }: BaseInitializer & { params: ExtendedAttributeParameters }) {
    super({ source, tokens });
    params.parent = this;
    Object.defineProperty(this, "params", { value: params });
  }

  get type(): "extended-attribute" {
    return "extended-attribute";
  }

  get name(): string {
    return this.tokens.name!.value;
  }

  get rhs(): ExtendedAttributeRightHandSide | null {
    const { rhsType: type, list } = this.params;
    if (!type) {
      return null;
    }
    const value = this.params.rhsIsList
      ? list
      : this.params.tokens.secondaryName
      ? unescape(this.params.tokens.secondaryName.value)
      : null;
    return {
      type,
      value,
    } as ExtendedAttributeRightHandSide;
  }

  get arguments(): Argument[] {
    const { rhsIsList, list } = this.params;
    if (!list || rhsIsList) {
      return [];
    }
    return list as Argument[];
  }

  *validate(
    defs: ValidationDefinitions,
  ): Iterable<WebIDLErrorData> {
    const { name } = this;
    if (name === "LegacyNoInterfaceObject") {
      const message = `\`[LegacyNoInterfaceObject]\` extended attribute is an \
undesirable feature that may be removed from Web IDL in the future. Refer to the \
[relevant upstream PR](https://github.com/whatwg/webidl/pull/609) for more \
information.`;
      yield validationError(
        this.tokens.name!,
        this,
        "no-nointerfaceobject",
        message,
        { level: "warning" },
      );
    } else if (renamedLegacies.has(name)) {
      const message = `\`[${name}]\` extended attribute is a legacy feature \
that is now renamed to \`[${renamedLegacies.get(name)}]\`. Refer to the \
[relevant upstream PR](https://github.com/whatwg/webidl/pull/870) for more \
information.`;
      yield validationError(
        this.tokens.name!,
        this,
        "renamed-legacy",
        message,
        {
          level: "warning",
          autofix: renameLegacyExtendedAttribute(this),
        },
      );
    }
    for (const arg of this.arguments) {
      yield* arg.validate(defs);
    }
  }

  write<Output = string>(w: Writer<Output>): Output | string {
    return w.ts.wrap([
      w.ts.trivia(this.tokens.name!.trivia),
      w.ts.extendedAttribute(
        w.ts.wrap([
          w.ts.extendedAttributeReference(this.name),
          this.params.write(w),
        ]),
      ),
      w.token(this.tokens.separator),
    ]);
  }
}

function renameLegacyExtendedAttribute(
  extAttr: SimpleExtendedAttribute,
): () => void {
  return () => {
    const { name } = extAttr;
    extAttr.tokens.name!.value = renamedLegacies.get(name)!;
    if (name === "TreatNullAs") {
      extAttr.params.tokens = {};
    }
  };
}

export class ExtendedAttributes extends ArrayBase<SimpleExtendedAttribute> {
  static parse(tokeniser: Tokeniser): ExtendedAttributes {
    const tokens: TokenBag = {};
    tokens.open = tokeniser.consume("[");
    const ret = new ExtendedAttributes({ source: tokeniser.source, tokens });
    if (!tokens.open) return ret;
    ret.push(
      ...list(tokeniser, {
        parser: SimpleExtendedAttribute.parse,
        listName: "extended attribute",
      }),
    );
    tokens.close = tokeniser.consume("]") ||
      tokeniser.error(
        "Expected a closing token for the extended attribute list",
      );
    if (!ret.length) {
      tokeniser.unconsume(tokens.close.index);
      tokeniser.error("An extended attribute list must not be empty");
    }
    if (tokeniser.probe("[")) {
      tokeniser.error(
        "Illegal double extended attribute lists, consider merging them",
      );
    }
    return ret;
  }

  *validate(
    defs: ValidationDefinitions,
  ): Iterable<WebIDLErrorData> {
    for (const extAttr of this) {
      yield* extAttr.validate(defs);
    }
  }

  write<Output = string>(w: Writer<Output>): Output | string {
    if (!this.length) return "";
    return w.ts.wrap([
      w.token(this.tokens.open),
      ...this.map((ea) => ea.write(w)),
      w.token(this.tokens.close),
    ]);
  }
}
