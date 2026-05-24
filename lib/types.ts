/** A Web IDL token as produced by the tokenizer. */
export interface Token {
  /** The token category, such as `identifier`, `integer`, `inline`, or `eof`. */
  type: string;
  /** The raw token text. */
  value: string;
  /** Whitespace and comments that appeared immediately before this token. */
  trivia: string;
  /** The 1-based source line on which the token starts. */
  line: number;
  /** The 0-based index in the token stream. */
  index: number;
}

/** Token arrays optionally carry a source name used in error messages. */
export type TokenSource = Token[] & { name?: string | number | undefined };

/** Token slots captured while parsing a node. */
export type TokenBag = Record<string, Token | null | undefined>;

/** Common parser options accepted by {@link parse}. */
export interface ParseOptions {
  /** Include the concrete EOF node in the returned AST. */
  concrete?: boolean;
  /** Source name, typically a filename, shown in syntax and validation errors. */
  sourceName?: string | number | undefined;
  /** Custom production parsers attempted before the built-in Web IDL productions. */
  productions?: readonly CustomProduction[];
  /** Parser extensions for built-in container productions. */
  extensions?: ProductionExtensions;
}

/** A custom parser production. Return `undefined` when it does not match. */
export type CustomProduction = (
  tokeniser: TokeniserLike,
) => BaseNode | undefined;

/** Container member parser callback used by extension hooks. */
export type MemberParser = (
  tokeniser: TokeniserLike,
  options?: Record<string, unknown>,
) => BaseNode | undefined;

/** Customization hooks for container member parsing. */
export interface ProductionExtension {
  /** Extra member parser callbacks accepted inside a container body. */
  extMembers?: readonly AllowedMember[];
}

/** Parser extension map keyed by extendable built-in production. */
export type ProductionExtensions = Partial<
  Record<
    "callbackInterface" | "dictionary" | "interface" | "mixin" | "namespace",
    ProductionExtension
  >
>;

/** A parser callback and optional options object. */
export type AllowedMember = readonly [MemberParser, Record<string, unknown>?];

/** Options shared by container production parsers. */
export interface ContainerParseOptions {
  /** Extra member parser callbacks accepted inside the container body. */
  extMembers?: readonly AllowedMember[];
  /** Token indicating the container is partial, when applicable. */
  partial?: Token | null | undefined;
}

/** Minimal tokenizer surface used by custom productions. */
export interface TokeniserLike {
  readonly source: TokenSource;
  position: number;
  current?: BaseNode | null;
  error(message: string): never;
  probeKind(type: string): boolean;
  probe(value: string): boolean;
  consumeKind(...candidates: string[]): Token | undefined;
  consume(...candidates: string[]): Token | undefined;
  consumeIdentifier(value: string): Token | undefined;
  unconsume(position: number): void;
}

/** Shared shape of AST nodes returned by this package. */
export interface BaseNode {
  /** String discriminant identifying the node kind. */
  readonly type: string | null;
  /** Parent AST node, or `null` for roots. */
  parent: BaseNode | null;
  /** Extended attributes attached to this node. */
  extAttrs: unknown[];
  /** Token bag preserving source trivia and punctuation. */
  tokens: TokenBag;
  /** Token source backing this node. */
  readonly source: TokenSource;
  /** Runtime escape hatch used internally when nodes are proxied for parenting. */
  readonly this: this;
  toJSON(): Record<string, unknown>;
  write<Output = string>(writer: WriterLike<Output>): Output | string;
  validate?(defs: ValidationDefinitions): Iterable<WebIDLErrorData>;
}

/** A root-level AST node returned from {@link parse}. */
export type IDLRootType =
  | CallbackType
  | CallbackInterfaceType
  | DictionaryType
  | EnumType
  | IncludesType
  | InterfaceMixinType
  | InterfaceType
  | NamespaceType
  | TypedefType
  | EofType;

/** Root AST nodes excluding the optional concrete EOF marker. */
export type IDLDefinitionType = Exclude<IDLRootType, EofType>;

/** Callback interface member node. */
export type IDLCallbackInterfaceMemberType =
  | ConstantMemberType
  | OperationMemberType;

/** Interface member node. */
export type IDLInterfaceMemberType =
  | AttributeMemberType
  | ConstantMemberType
  | ConstructorMemberType
  | DeclarationMemberType
  | OperationMemberType;

/** Interface mixin member node. */
export type IDLInterfaceMixinMemberType =
  | AttributeMemberType
  | ConstantMemberType
  | OperationMemberType;

/** Namespace member node. */
export type IDLNamespaceMemberType =
  | AttributeMemberType
  | ConstantMemberType
  | OperationMemberType;

/** Any IDL type node. */
export type IDLTypeDescription =
  | GenericTypeDescription
  | SingleTypeDescription
  | UnionTypeDescription;

/** Shared type node shape. */
export interface AbstractTypeDescription extends BaseNode {
  readonly nullable: boolean;
  parent:
    | Argument
    | AttributeMemberType
    | CallbackType
    | ConstantMemberType
    | DeclarationMemberType
    | FieldType
    | OperationMemberType
    | TypedefType
    | UnionTypeDescription
    | null;
}

/** Non-union type node. */
export interface AbstractNonUnionTypeDescription
  extends AbstractTypeDescription {
  readonly generic: GenericTypeName | "";
  readonly union: false;
}

/** Generic type node. */
export interface AbstractGenericTypeDescription
  extends AbstractNonUnionTypeDescription {
  readonly generic: GenericTypeName;
  readonly idlType: IDLTypeDescription[];
}

/** Generic type names supported by Web IDL. */
export type GenericTypeName =
  | "FrozenArray"
  | "ObservableArray"
  | "Promise"
  | "record"
  | "sequence"
  | "async_sequence";

export interface FrozenArrayTypeDescription
  extends AbstractGenericTypeDescription {
  readonly generic: "FrozenArray";
  readonly idlType: [IDLTypeDescription];
}

export interface ObservableArrayTypeDescription
  extends AbstractGenericTypeDescription {
  readonly generic: "ObservableArray";
  readonly idlType: [IDLTypeDescription];
}

export interface PromiseTypeDescription extends AbstractGenericTypeDescription {
  readonly generic: "Promise";
  readonly idlType: [IDLTypeDescription];
}

export interface RecordTypeDescription extends AbstractGenericTypeDescription {
  readonly generic: "record";
  readonly idlType: [IDLTypeDescription, IDLTypeDescription];
}

export interface SequenceTypeDescription
  extends AbstractGenericTypeDescription {
  readonly generic: "sequence" | "async_sequence";
  readonly idlType: [IDLTypeDescription];
}

export type GenericTypeDescription =
  | FrozenArrayTypeDescription
  | ObservableArrayTypeDescription
  | PromiseTypeDescription
  | RecordTypeDescription
  | SequenceTypeDescription;

export interface SingleTypeDescription extends AbstractNonUnionTypeDescription {
  readonly generic: "";
  readonly idlType: string;
}

export interface UnionTypeDescription extends AbstractTypeDescription {
  readonly generic: "";
  readonly union: true;
  readonly idlType: IDLTypeDescription[];
}

export interface AbstractContainer extends BaseNode {
  readonly name: string;
  readonly partial: boolean;
  members: BaseNode[];
}

export interface CallbackInterfaceType extends AbstractContainer {
  readonly type: "callback interface";
  members: IDLCallbackInterfaceMemberType[];
  readonly inheritance: null;
  parent: null;
}

export interface InterfaceType extends AbstractContainer {
  readonly type: "interface";
  members: IDLInterfaceMemberType[];
  readonly inheritance: string | null;
  parent: null;
}

export interface InterfaceMixinType extends AbstractContainer {
  readonly type: "interface mixin";
  members: IDLInterfaceMixinMemberType[];
  readonly inheritance: null;
  parent: null;
}

export interface NamespaceType extends AbstractContainer {
  readonly type: "namespace";
  members: IDLNamespaceMemberType[];
  readonly inheritance: null;
  parent: null;
}

export interface CallbackType extends BaseNode {
  readonly type: "callback";
  readonly name: string;
  idlType: IDLTypeDescription;
  arguments: Argument[];
  parent: null;
}

export interface DictionaryType extends AbstractContainer {
  readonly type: "dictionary";
  members: FieldType[];
  readonly inheritance: string | null;
  parent: null;
}

export interface FieldType extends BaseNode {
  readonly type: "field";
  readonly name: string;
  readonly required: boolean;
  idlType: IDLTypeDescription;
  default: ValueDescription | null;
  parent: DictionaryType;
}

export interface EnumValueType extends BaseNode {
  readonly type: "enum-value";
  readonly value: string;
  parent: EnumType;
}

export interface EnumType extends BaseNode {
  readonly type: "enum";
  readonly name: string;
  values: EnumValueType[];
  parent: null;
}

export interface TypedefType extends BaseNode {
  readonly type: "typedef";
  readonly name: string;
  idlType: IDLTypeDescription;
  parent: null;
}

export interface IncludesType extends BaseNode {
  readonly type: "includes";
  readonly target: string;
  readonly includes: string;
  parent: null;
}

export interface EofType extends BaseNode {
  readonly type: "eof";
  parent: null;
}

export interface ConstructorMemberType extends BaseNode {
  readonly type: "constructor";
  arguments: Argument[];
  parent: InterfaceType;
}

export type SpecialOperationType = "getter" | "setter" | "deleter";
export type SpecialAttributeType = "static" | "stringifier";

export type Special = SpecialOperationType | SpecialAttributeType;

export interface OperationMemberType extends BaseNode {
  readonly type: "operation";
  readonly special: Special | "";
  idlType: IDLTypeDescription | null;
  readonly name: string;
  arguments: Argument[];
  parent:
    | CallbackInterfaceType
    | InterfaceMixinType
    | InterfaceType
    | NamespaceType;
}

export interface AttributeMemberType extends BaseNode {
  readonly type: "attribute";
  readonly name: string;
  readonly special: SpecialAttributeType | "";
  readonly inherit: boolean;
  readonly readonly: boolean;
  idlType: IDLTypeDescription;
  parent: InterfaceMixinType | InterfaceType | NamespaceType;
}

export interface ConstantMemberType extends BaseNode {
  readonly type: "const";
  idlType: IDLTypeDescription;
  readonly name: string;
  value: ValueDescription;
  parent:
    | CallbackInterfaceType
    | InterfaceMixinType
    | InterfaceType
    | NamespaceType;
}

export type DeclarationMemberType =
  | IterableDeclarationMemberType
  | MaplikeDeclarationMemberType
  | SetlikeDeclarationMemberType;

export interface IterableDeclarationMemberType extends BaseNode {
  readonly type: "iterable";
  idlType: [IDLTypeDescription] | [IDLTypeDescription, IDLTypeDescription];
  readonly async: boolean;
  readonly readonly: false;
  arguments: Argument[];
  parent: InterfaceMixinType | InterfaceType;
}

export interface MaplikeDeclarationMemberType extends BaseNode {
  readonly type: "maplike";
  idlType: [IDLTypeDescription, IDLTypeDescription];
  readonly async: false;
  readonly readonly: boolean;
  arguments: [];
  parent: InterfaceMixinType | InterfaceType;
}

export interface SetlikeDeclarationMemberType extends BaseNode {
  readonly type: "setlike";
  idlType: [IDLTypeDescription];
  readonly async: false;
  readonly readonly: boolean;
  arguments: [];
  parent: InterfaceMixinType | InterfaceType;
}

export interface Argument extends BaseNode {
  readonly type: "argument";
  default: ValueDescription | null;
  readonly optional: boolean;
  readonly variadic: boolean;
  idlType: IDLTypeDescription;
  readonly name: string;
  parent:
    | CallbackType
    | ConstructorMemberType
    | ExtendedAttribute
    | OperationMemberType;
}

export interface ExtendedAttribute extends BaseNode {
  readonly type: "extended-attribute";
  readonly name: string;
  readonly arguments: Argument[];
  readonly rhs: ExtendedAttributeRightHandSide | null;
  parent: IDLDefinitionType | FieldType | IDLInterfaceMemberType | null;
}

export type ExtendedAttributeRightHandSide =
  | ExtendedAttributeRightHandSideBase
  | ExtendedAttributeRightHandSideList
  | ExtendedAttributeRightHandSideWildcard;

export type ExtendedAttributeRightHandSideBase =
  | ExtendedAttributeRightHandSideIdentifier
  | ExtendedAttributeRightHandSideString
  | ExtendedAttributeRightHandSideDecimal
  | ExtendedAttributeRightHandSideInteger;

export type ExtendedAttributeRightHandSideList =
  | ExtendedAttributeRightHandSideIdentifierList
  | ExtendedAttributeRightHandSideStringList
  | ExtendedAttributeRightHandSideDecimalList
  | ExtendedAttributeRightHandSideIntegerList;

export interface ExtendedAttributeRightHandSideIdentifier {
  readonly type: "identifier";
  readonly value: string;
}

export interface ExtendedAttributeRightHandSideIdentifierList {
  readonly type: "identifier-list";
  readonly value: ExtendedAttributeRightHandSideIdentifier[];
}

export interface ExtendedAttributeRightHandSideString {
  readonly type: "string";
  readonly value: string;
}

export interface ExtendedAttributeRightHandSideStringList {
  readonly type: "string-list";
  readonly value: ExtendedAttributeRightHandSideString[];
}

export interface ExtendedAttributeRightHandSideDecimal {
  readonly type: "decimal";
  readonly value: string;
}

export interface ExtendedAttributeRightHandSideDecimalList {
  readonly type: "decimal-list";
  readonly value: ExtendedAttributeRightHandSideDecimal[];
}

export interface ExtendedAttributeRightHandSideInteger {
  readonly type: "integer";
  readonly value: string;
}

export interface ExtendedAttributeRightHandSideIntegerList {
  readonly type: "integer-list";
  readonly value: ExtendedAttributeRightHandSideInteger[];
}

export interface ExtendedAttributeRightHandSideWildcard {
  readonly type: "*";
  readonly value: null;
}

export interface AbstractValueDescription extends BaseNode {
  parent: Argument | ConstantMemberType | FieldType;
}

export type ValueDescription =
  | ValueDescriptionString
  | ValueDescriptionNumber
  | ValueDescriptionBoolean
  | ValueDescriptionNull
  | ValueDescriptionInfinity
  | ValueDescriptionNaN
  | ValueDescriptionSequence
  | ValueDescriptionDictionary;

export interface ValueDescriptionString extends AbstractValueDescription {
  readonly type: "string";
  readonly value: string;
}

export interface ValueDescriptionNumber extends AbstractValueDescription {
  readonly type: "number";
  readonly value: string;
}

export interface ValueDescriptionBoolean extends AbstractValueDescription {
  readonly type: "boolean";
  readonly value: boolean;
}

export interface ValueDescriptionNull extends AbstractValueDescription {
  readonly type: "null";
}

export interface ValueDescriptionInfinity extends AbstractValueDescription {
  readonly type: "Infinity";
  readonly negative: boolean;
}

export interface ValueDescriptionNaN extends AbstractValueDescription {
  readonly type: "NaN";
}

export interface ValueDescriptionSequence extends AbstractValueDescription {
  readonly type: "sequence";
  readonly value: [];
}

export interface ValueDescriptionDictionary extends AbstractValueDescription {
  readonly type: "dictionary";
}

/** Validation severity. */
export type WebIDLErrorLevel = "error" | "warning";

/** Serializable data exposed by parse and validation errors. */
export interface WebIDLErrorData {
  message: string;
  bareMessage: string;
  context: string;
  line: number;
  sourceName: string | number | undefined;
  input: string;
  tokens: Token[];
  level: WebIDLErrorLevel;
  ruleName: string | undefined;
  autofix: (() => void) | undefined;
}

/** Options accepted by internal error builders. */
export interface WebIDLErrorOptions {
  level?: WebIDLErrorLevel;
  autofix?: (() => void) | undefined;
  ruleName?: string;
}

/** Constructor options for {@link WebIDLParseError}. */
export interface WebIDLParseErrorOptions {
  message: string;
  bareMessage: string;
  context: string;
  line: number;
  sourceName?: string | number | undefined;
  input: string;
  tokens: Token[];
}

/** Map of validated definitions used by validation rules. */
export interface ValidationDefinitions {
  all: BaseNode[];
  unique: Map<string, BaseNode>;
  partials: Map<string, BaseNode[]>;
  duplicates: Set<BaseNode>;
  mixinMap: Map<string, BaseNode[]>;
  cache: {
    typedefIncludesDictionary: WeakMap<
      BaseNode,
      DictionaryReference<unknown, unknown> | undefined
    >;
    dictionaryIncludesRequiredField: WeakMap<BaseNode, boolean | undefined>;
  };
}

/** A resolved dictionary reference found inside a type graph. */
export interface DictionaryReference<
  Dictionary = DictionaryType,
  Reference = IDLTypeDescription,
> {
  dictionary: Dictionary;
  reference: Reference;
}

/** Writer callback context for named syntax elements. */
export interface WriterContext<Data extends BaseNode = BaseNode> {
  data: Data;
  parent?: BaseNode | null | undefined;
}

/** Writer template callbacks. The generic output type propagates through `wrap`. */
export interface WriteTemplates<Output = string> {
  wrap?(items: readonly (Output | string)[]): Output;
  trivia?(trivia: string): Output | string;
  name?(escaped: string, context: WriterContext): Output | string;
  reference?(
    escaped: Output | string,
    unescaped: string,
    context?: BaseNode,
  ): Output | string;
  generic?(name: string): Output | string;
  nameless?(keyword: string, context: WriterContext): Output | string;
  type?(type: Output | string): Output | string;
  inheritance?(inheritance: Output | string): Output | string;
  definition?(
    content: Output | string,
    context: WriterContext,
  ): Output | string;
  extendedAttribute?(content: Output | string): Output | string;
  extendedAttributeReference?(reference: string): Output | string;
}

/** Options accepted by {@link write}. */
export interface WriteOptions<Output = string> {
  templates?: WriteTemplates<Output>;
}

/** Fully materialized writer templates used internally. */
export type RequiredWriteTemplates<Output = string> = Required<
  WriteTemplates<Output>
>;

/** Minimal writer surface consumed by AST node `write` methods. */
export interface WriterLike<Output = string> {
  ts: RequiredWriteTemplates<Output>;
  reference(
    raw: Output | string,
    options: { unescaped?: string; context?: BaseNode },
  ): Output | string;
  token<Args extends readonly unknown[]>(
    token: Token | null | undefined,
    wrapper?: WriterTokenWrapper<Output, Args>,
    ...args: Args
  ): Output | string;
  reference_token(
    token: Token | null | undefined,
    context?: BaseNode,
  ): Output | string;
  name_token(
    token: Token | null | undefined,
    context: WriterContext,
  ): Output | string;
  identifier(
    id: { tokens: { value: Token; separator?: Token } },
    context?: BaseNode,
  ): Output;
}

/** Token wrapper callback used by the writer. */
export type WriterTokenWrapper<
  Output = string,
  Args extends readonly unknown[] = readonly unknown[],
> = (
  value: string,
  ...args: Args
) => Output | string;
