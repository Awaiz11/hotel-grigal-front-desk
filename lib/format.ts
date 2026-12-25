const NUMBER_WORDS = [
  "No",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
];

/** Small counts read better as words at the start of a sentence. */
export function countWord(n: number, capital = false) {
  const word = NUMBER_WORDS[n] ?? String(n);
  return capital ? word : word.toLowerCase();
}

export function plural(n: number, one: string, many = `${one}s`) {
  return n === 1 ? one : many;
}

/** "3 nights" */
export function count(n: number, one: string, many?: string) {
  return `${n.toLocaleString("en-GB")} ${plural(n, one, many)}`;
}

/** "€1,240", or "€86.50" when there are cents. */
export function euro(amount: number) {
  const cents = Math.round(amount * 100) % 100 !== 0;
  return `€${amount.toLocaleString("en-GB", {
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  })}`;
}

/** The part of a name that fits under a hook: "de Wit", "Al-Kuwari", "Vella". */
export function surname(name: string) {
  const [, ...rest] = name.split(" ");
  return rest.join(" ") || name;
}

export function party(adults: number, children: number) {
  const parts = [count(adults, "adult")];
  if (children > 0) parts.push(count(children, "child", "children"));
  return parts.join(", ");
}

/** Lower-case and strip accents, so "novakova" finds "Nováková". */
export function searchable(text: string) {
  return text
    .toLowerCase()
    .replace(/ħ/g, "h")
    .replace(/ł/g, "l")
    .replace(/ø/g, "o")
    .replace(/æ/g, "ae")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export const cx = (...names: (string | false | null | undefined)[]) =>
  names.filter(Boolean).join(" ");
