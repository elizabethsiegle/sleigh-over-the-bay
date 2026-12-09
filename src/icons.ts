export const items = [
  [
    "Cookie",
    "+100 points",
    "#ffc371",
    [
      "    aaaa    ",
      "  aabbbbaa  ",
      " abbbbbbbba ",
      " abbcbbbbba ",
      "abbbccbbcbba",
      "abbbbbbbcbba",
      "abbccbbbbbba",
      "abbbbbbccbaa",
      " abbcbbbbba ",
      " aabbbbbbaa ",
      "  aaddddaa  ",
      "    aaaa    ",
    ],
    ["8e5337", "eaaa60", "714239", "c5844a"],
  ],
  [
    "Hot cocoa",
    "5-second shield",
    "#91dfdd",
    [
      "   s  s     ",
      "  s  s      ",
      " aaawwwaa   ",
      " abwwbbbaaa ",
      " abbbbbbacba",
      " abbbbbbacba",
      " abbbbbbaaa ",
      " abbbc bba  ",
      " abbbbbbba  ",
      "  abbbbaa   ",
      " aaaaaaaa   ",
      "            ",
    ],
    ["914437", "e88765", "f6b590", "ffffff"],
  ],
  [
    "Peppermint",
    "Speed + 2× score",
    "#ff9aab",
    [
      "    aaaa    ",
      "  aawwccaa  ",
      " accwwwccwa ",
      " acccwwwwwa ",
      "awwwwcwwwcca",
      "awwwcccccwca",
      "accwccwwwwwa",
      "acccwwwccwwa",
      " awccwwwcca ",
      " awccwwwcca ",
      "  aaccwwaa  ",
      "    aaaa    ",
    ],
    ["a45970", "ec91ab", "ec5067", "fff1d8"],
  ],
  [
    "Knitting kit",
    "Repair one heart",
    "#c9acf0",
    [
      "       s  s ",
      "      s  s  ",
      "    aasas   ",
      "  aabbbaaa  ",
      " abccbccbba ",
      "abccbccbccba",
      "abcbccbccbba",
      "abbbccbcbbba",
      " abbcbbcbba ",
      "  abbcbbba  ",
      "   aaaaabaa ",
      "          aa",
    ],
    ["78538e", "b87bd2", "e0a4ea", "d9c8a1"],
  ],
] as const;
export function sprite(
  rows: readonly string[],
  colors: readonly string[],
  size: number,
) {
  const c = document.createElement("canvas");
  c.width = c.height = rows.length;
  c.style.width = c.style.height = size + "px";
  const ctx = c.getContext("2d")!;
  rows.forEach((row, y) =>
    [...row].forEach((v, x) => {
      if (v === " ") return;
      ctx.fillStyle =
        "#" + (colors["abcd".indexOf(v)] || colors[3] || "fff3d6");
      ctx.fillRect(x, y, 1, 1);
    }),
  );
  return c;
}
export function icon(type: string) {
  const paths: Record<string, string> = {
    sound: "M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14",
    mute: "M3 9h4l5-4v14l-5-4H3z M16 9l6 6 M22 9l-6 6",
    settings:
      "M9 3h6l.5 3 2 .9 2.6-1.1 2 4.4-2.1 1.8v2l2 1.8-2.3 4-2.8-1-1.7 1-.7 2.8H9l-.6-2.8-2-1-2.5 1-2.2-4 2-1.8v-2l-2-1.8 2-4.4 2.7 1.1 2-.9z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  };
  return (
    '<svg viewBox="0 0 25 25" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
    paths[type] +
    '"/></svg>'
  );
}
