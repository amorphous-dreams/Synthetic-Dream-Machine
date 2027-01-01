const imul = Math.imul;

export function fnv32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h = imul(h ^ text.charCodeAt(i), 0x01000193);
  }
  return h >>> 0;
}

export const fnv32Hex = (text: string): string => fnv32(text).toString(16).padStart(8, "0");
