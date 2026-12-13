/** Приводить введення до єдиного вигляду: i/и/ї/ы → і, без апострофів і пробілів. */
export function normalizeGateWord(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[’'`ʼ\s]/g, '')
    .replace(/[iиыї]/g, 'і');
}

/** Слова-ключі беруться з story.json (gate.accepted). */
export function isGateWord(input: string, accepted: string[]): boolean {
  return accepted.map(normalizeGateWord).includes(normalizeGateWord(input));
}
