/**
 * How much of an AI draft the user rewrote: word-level Levenshtein distance as a
 * percentage of the longer text (0 = untouched, 100 = completely rewritten).
 * Feeds the "drafts sent with light edits" metric. Pure; O(n·m) on words, which is
 * fine for emails capped at a few hundred words.
 * @param {string} original
 * @param {string} edited
 * @returns {number} integer 0–100
 */
export function editDistancePct(original, edited) {
  const a = words(original);
  const b = words(edited);
  const longest = Math.max(a.length, b.length);
  if (longest === 0) return 0;

  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  return Math.round((prev[b.length] / longest) * 100);
}

/** Case and punctuation are ignored, so fixing a comma doesn't count as a rewrite. */
const words = (text) =>
  text
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
    .filter(Boolean);
