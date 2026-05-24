export function capitalize<S extends string>(str: S): Capitalize<S>;
export function capitalize(str: string): string;
export function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function uncapitalize<S extends string>(str: S): Uncapitalize<S>;
export function uncapitalize(str: string): string;
export function uncapitalize(str: string): string {
  return str.charAt(0).toLowerCase() + str.slice(1);
}

export function uppercase<S extends string>(str: S): Uppercase<S>;
export function uppercase(str: string): string;
export function uppercase(str: string): string {
  return str.toUpperCase();
}

export function lowercase<S extends string>(str: S): Lowercase<S>;
export function lowercase(str: string): string;
export function lowercase(str: string): string {
  return str.toLowerCase();
}

export type CamelCase<S extends string> = _CamelCase<S>;

type Punctuation =
  | "."
  | "-"
  | "_"
  | " "
  | ":"
  | ";"
  | "+"
  | "*"
  | "/"
  | "\\"
  | "@"
  | "#"
  | "$"
  | "%"
  | "^"
  | "&"
  | "="
  | "!"
  | "~"
  | "`"
  | "|"
  | "?"
  | "<"
  | ">";
type Digits = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";
type Whitespace =
  | "\u{9}"
  | "\u{A}"
  | "\u{D}"
  | "\u{20}"
  | "\u{A0}"
  | "\u{1680}"
  | "\u{2000}"
  | "\u{2001}"
  | "\u{2002}"
  | "\u{2003}"
  | "\u{2004}"
  | "\u{2005}"
  | "\u{2006}"
  | "\u{2007}"
  | "\u{2008}"
  | "\u{2009}"
  | "\u{200A}"
  | "\u{202F}"
  | "\u{205F}"
  | "\u{3000}";
type NonWords = Punctuation | Digits | Whitespace;

type _CamelCase<S extends string, Acc extends string = ""> = S extends
  `${infer First}${infer Rest}`
  ? First extends NonWords ? _CamelCase<Capitalize<Rest>, Acc>
  : _CamelCase<Rest, `${Acc}${First}`>
  : Uncapitalize<Acc>;

export function camelCase<S extends string>(str: S): CamelCase<S>;
export function camelCase(str: string): string;
export function camelCase(str: string): string {
  // runtime implementation of the above CamelCase type transformation
  // we use the regexp flag "u" to enable unicode support, allowing us to use
  // \p{...} Unicode property escapes to match punctuation, digits, and
  // whitespace in a more concise and accurate way than listing them all out.
  const REGEX = /[\p{P}\p{S}\p{N}\p{Z}]+(\p{L})/gu;
  return uncapitalize(str.replace(REGEX, (_, c) => c.toUpperCase()));
}

export type PascalCase<S extends string> = Capitalize<CamelCase<S>>;

export function pascalCase<S extends string>(str: S): PascalCase<S>;
export function pascalCase(str: string): string;
export function pascalCase(str: string): string {
  return capitalize(camelCase(str));
}

export function identity<T>(x: T): T {
  return x;
}
