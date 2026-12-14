/**
 * Thai-safe slugify. Keeps Unicode letters (\p{L}), combining marks (\p{M},
 * required so Thai vowels/tone marks survive), numbers (\p{N}), and '-'.
 */
export function slugify(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    // keep letters, combining marks (Thai vowels/tones), numbers, dash
    .replace(/[^\p{L}\p{M}\p{N}-]/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}
