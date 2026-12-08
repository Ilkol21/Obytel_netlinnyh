/** Приводить введення до єдиного вигляду: i/и/ї/ы → і, без апострофів і пробілів. */
export function normalizeGateWord(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[’'`ʼ\s]/g, '')
    .replace(/[iиыї]/g, 'і');
}

const ACCEPTED = ['свічка', 'свічку', 'свічки', 'свічечка', 'свеча', 'свечка'].map(
  normalizeGateWord,
);

export function isGateWord(input: string): boolean {
  return ACCEPTED.includes(normalizeGateWord(input));
}

/** Після двох помилок підсвічуємо перші літери рядків. */
export const GATE_HINT_AFTER = 2;
