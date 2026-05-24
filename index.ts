export { parse } from "./lib/webidl2.ts";
export { write } from "./lib/writer.ts";
export { validate } from "./lib/validator.ts";
export { WebIDLParseError } from "./lib/tokeniser.ts";

export type {
  Argument,
  AttributeMemberType,
  CallbackInterfaceType,
  CallbackType,
  ConstantMemberType,
  ConstructorMemberType,
  DeclarationMemberType,
  DictionaryType,
  EnumType,
  ExtendedAttribute,
  ExtendedAttributeRightHandSide,
  FieldType,
  GenericTypeDescription,
  IDLCallbackInterfaceMemberType,
  IDLDefinitionType,
  IDLInterfaceMemberType,
  IDLInterfaceMixinMemberType,
  IDLNamespaceMemberType,
  IDLRootType,
  IDLTypeDescription,
  IncludesType,
  InterfaceMixinType,
  InterfaceType,
  NamespaceType,
  ParseOptions,
  SingleTypeDescription,
  Token,
  TypedefType,
  UnionTypeDescription,
  ValueDescription,
  WebIDLErrorData,
  WebIDLErrorLevel,
  WriteOptions,
  WriteTemplates,
} from "./lib/types.ts";

// circular default re-export for improved legacy commonjs compatibility
export * as default from "./index.ts";
