import type { DictionaryReference, ValidationDefinitions } from "../types.ts";
import type { Dictionary } from "../productions/dictionary.ts";
import type { Type } from "../productions/type.ts";

export function idlTypeIncludesDictionary(
  idlType: Type,
  defs: ValidationDefinitions,
  { useNullableInner }: { useNullableInner?: boolean } = {},
): DictionaryReference<Dictionary, Type> | undefined {
  if (!idlType.union) {
    if (typeof idlType.idlType !== "string") {
      return;
    }
    const def = defs.unique.get(idlType.idlType);
    if (!def) {
      return;
    }
    if (def.type === "typedef") {
      const { typedefIncludesDictionary } = defs.cache;
      if (typedefIncludesDictionary.has(def)) {
        // Note that this also halts when it met indeterminate state
        // to prevent infinite recursion
        return typedefIncludesDictionary.get(def) as
          | DictionaryReference<Dictionary, Type>
          | undefined;
      }
      defs.cache.typedefIncludesDictionary.set(def, undefined); // indeterminate state
      const result = idlTypeIncludesDictionary(
        (def as unknown as { idlType: Type }).idlType,
        defs,
      );
      defs.cache.typedefIncludesDictionary.set(def, result);
      if (result) {
        return {
          reference: idlType,
          dictionary: result.dictionary,
        };
      }
    }
    if (def.type === "dictionary" && (useNullableInner || !idlType.nullable)) {
      return {
        reference: idlType,
        dictionary: def as Dictionary,
      };
    }
  }
  for (const subtype of idlType.subtype) {
    const result = idlTypeIncludesDictionary(subtype, defs);
    if (result) {
      if (subtype.union) {
        return result;
      }
      return {
        reference: subtype,
        dictionary: result.dictionary,
      };
    }
  }
}

/**
 * @param dict dictionary type
 * @param defs
 * @return
 */
export function dictionaryIncludesRequiredField(
  dict: Dictionary,
  defs: ValidationDefinitions,
): boolean {
  if (defs.cache.dictionaryIncludesRequiredField.has(dict)) {
    return Boolean(defs.cache.dictionaryIncludesRequiredField.get(dict));
  }
  // Set cached result to indeterminate to short-circuit circular definitions.
  // The final result will be updated to true or false.
  defs.cache.dictionaryIncludesRequiredField.set(dict, undefined);
  let result = dict.members.some((field) => field.required);
  if (!result && dict.inheritance) {
    const superdict = defs.unique.get(dict.inheritance);
    if (!superdict) {
      // Assume required members in the supertype if it is unknown.
      result = true;
    } else if (dictionaryIncludesRequiredField(superdict as Dictionary, defs)) {
      result = true;
    }
  }
  defs.cache.dictionaryIncludesRequiredField.set(dict, result);
  return result;
}

/**
 * For now this only checks the most frequent cases:
 * 1. direct inclusion of [EnforceRange]
 * 2. typedef of that
 *
 * More complex cases with dictionaries and records are not covered yet.
 *
 * @param idlType
 * @param defs
 */
export function idlTypeIncludesEnforceRange(
  idlType: Type,
  defs: ValidationDefinitions,
): boolean {
  if (idlType.union) {
    // TODO: This should ideally be checked too
    return false;
  }

  if (idlType.extAttrs.some((e) => e.name === "EnforceRange")) {
    return true;
  }

  if (typeof idlType.idlType !== "string") {
    return false;
  }
  const def = defs.unique.get(idlType.idlType);
  if (def?.type !== "typedef") {
    return false;
  }

  return (def as unknown as { idlType: Type }).idlType.extAttrs.some(
    (e) => e.name === "EnforceRange",
  );
}
