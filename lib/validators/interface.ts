import { validationError } from "../error.ts";
import type { Container } from "../productions/container.ts";
import type { Operation } from "../productions/operation.ts";
import type { ValidationDefinitions, WebIDLErrorData } from "../types.ts";

/**
 * @param defs
 * @param i
 */
export function* checkInterfaceMemberDuplication(
  defs: ValidationDefinitions,
  i: Container,
): Iterable<WebIDLErrorData> {
  const opNames = groupOperationNames(i);
  const partials = (defs.partials.get(i.name) || []) as Container[];
  const mixins = (defs.mixinMap.get(i.name) || []) as Container[];
  for (const ext of [...partials, ...mixins]) {
    const additions = getOperations(ext);
    const statics = additions.filter((a) => a.special === "static");
    const nonstatics = additions.filter((a) => a.special !== "static");
    yield* checkAdditions(statics, opNames.statics, ext, i);
    yield* checkAdditions(nonstatics, opNames.nonstatics, ext, i);
    statics.forEach((op: Operation) => opNames.statics.add(op.name));
    nonstatics.forEach((op: Operation) => opNames.nonstatics.add(op.name));
  }

  /**
   * @param additions
   * @param existings
   * @param ext
   * @param base
   */
  function* checkAdditions(
    additions: Operation[],
    existings: Set<string>,
    ext: Container,
    base: Container,
  ): Iterable<WebIDLErrorData> {
    for (const addition of additions) {
      const { name } = addition;
      if (name && existings.has(name)) {
        const isStatic = addition.special === "static" ? "static " : "";
        const message =
          `The ${isStatic}operation "${name}" has already been defined for the base interface "${base.name}" either in itself or in a mixin`;
        yield validationError(
          addition.tokens.name!,
          ext,
          "no-cross-overload",
          message,
        );
      }
    }
  }

  /**
   * @param i
   * @returns
   */
  function getOperations(i: Container): Operation[] {
    return i.members.filter((member): member is Operation => {
      return member.type === "operation";
    });
  }

  /**
   * @param i
   */
  function groupOperationNames(
    i: Container,
  ): { statics: Set<string>; nonstatics: Set<string> } {
    const ops = getOperations(i);
    return {
      statics: new Set(
        ops.filter((op) => op.special === "static").map((op) => op.name),
      ),
      nonstatics: new Set(
        ops.filter((op) => op.special !== "static").map((op) => op.name),
      ),
    };
  }
}
