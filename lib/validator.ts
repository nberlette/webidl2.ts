import { validationError as error } from "./error.ts";
import type {
  BaseNode,
  IDLRootType,
  ValidationDefinitions,
  WebIDLErrorData,
} from "./types.ts";

type NamedDefinition = BaseNode & {
  name?: string;
  partial?: boolean;
  includes?: string;
  target?: string;
};

function getMixinMap(
  all: readonly NamedDefinition[],
  unique: Map<string, BaseNode>,
): Map<string, BaseNode[]> {
  const map = new Map<string, BaseNode[]>();
  const includes = all.filter((def) => def.type === "includes");
  for (const include of includes) {
    if (!include.includes || !include.target) {
      continue;
    }
    const mixin = unique.get(include.includes);
    if (!mixin) {
      continue;
    }
    const array = map.get(include.target);
    if (array) {
      array.push(mixin);
    } else {
      map.set(include.target, [mixin]);
    }
  }
  return map;
}

function groupDefinitions(all: BaseNode[]): ValidationDefinitions {
  const named = all as NamedDefinition[];
  const unique = new Map<string, BaseNode>();
  const duplicates = new Set<BaseNode>();
  const partials = new Map<string, BaseNode[]>();
  for (const def of named) {
    if (def.partial) {
      if (!def.name) {
        continue;
      }
      const array = partials.get(def.name);
      if (array) {
        array.push(def);
      } else {
        partials.set(def.name, [def]);
      }
      continue;
    }
    if (!def.name) {
      continue;
    }
    if (!unique.has(def.name)) {
      unique.set(def.name, def);
    } else {
      duplicates.add(def);
    }
  }
  return {
    all,
    unique,
    partials,
    duplicates,
    mixinMap: getMixinMap(named, unique),
    cache: {
      typedefIncludesDictionary: new WeakMap(),
      dictionaryIncludesRequiredField: new WeakMap(),
    },
  };
}

function* checkDuplicatedNames(
  { unique, duplicates }: ValidationDefinitions,
): Iterable<WebIDLErrorData> {
  for (const dup of duplicates) {
    const { name } = dup as NamedDefinition;
    const message = `The name "${name}" of type "${
      unique.get(name ?? "")!.type
    }" was already seen`;
    yield error(dup.tokens.name!, dup, "no-duplicate", message);
  }
}

function* validateIterable(ast: BaseNode[]): Iterable<WebIDLErrorData> {
  const defs = groupDefinitions(ast);
  for (const def of defs.all) {
    if (def.validate) {
      yield* def.validate(defs);
    }
  }
  yield* checkDuplicatedNames(defs);
}

// Remove this once all of our support targets expose `.flat()` by default
function flatten<T>(
  ...array: readonly (T | readonly (T | readonly T[])[])[]
): T[] {
  if (typeof array.flat === "function") return array.flat() as T[];
  const result: T[] = [];
  return (function walk(array: T[] | T[][] | T[][][]) {
    for (let i = 0; i < array.length; i++) {
      const item = array[i];
      if (typeof item === "undefined") continue;
      if (Array.isArray(item)) {
        walk(item);
      } else {
        result.push(item);
      }
    }
  }(array as T[]),
    result);
}

/**
 * Validate a parsed Web IDL AST and return structured validation errors.
 *
 * @example
 * ```ts
 * import assert from "node:assert/strict";
 * import { parse, validate } from "./index.ts";
 *
 * const errors = validate(parse("interface Example {};"));
 * assert.equal(errors[0].ruleName, "require-exposed");
 * ```
 */
export function validate(ast: readonly IDLRootType[]): WebIDLErrorData[];
export function validate(
  ast: readonly (readonly IDLRootType[])[],
): WebIDLErrorData[];
export function validate(
  ast: readonly IDLRootType[] | readonly (readonly IDLRootType[])[],
): WebIDLErrorData[] {
  return [...validateIterable(flatten(ast))];
}
