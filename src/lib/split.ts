const MAX_NOTE_CHARS = 600;
const MIN_NOTE_WEIGHT = 12;
const MAX_NOTES = 120;

/**
 * Turn pasted text into atomic notes.
 *
 * Rules, in order:
 *  - blank lines separate paragraphs
 *  - a paragraph whose lines are mostly bullets/numbered items becomes one note per line
 *  - a very long paragraph is split on sentence boundaries into ~MAX_NOTE_CHARS chunks
 *  - duplicates, headings and fragments shorter than MIN_NOTE_CHARS are dropped
 */
export function splitNotes(raw: string): string[] {
  const cleaned = raw.replace(/\r\n?/g, '\n').replace(/\t/g, ' ').trim();
  if (!cleaned) return [];

  const blocks = cleaned.split(/\n\s*\n/);
  const candidates: string[] = [];

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) continue;

    const bulletLines = lines.filter((l) => /^([-*•—]|\d+[.)])\s+/.test(l));
    const isList = lines.length > 1 && bulletLines.length / lines.length >= 0.6;
    // Most lines ending in sentence punctuation means one thought per line
    // (a pasted list). Hard-wrapped prose breaks mid-sentence instead.
    const sentenceEnd = /[.!?。！？;"”’)]$/;
    const oneThoughtPerLine =
      lines.length > 1 && lines.filter((l) => sentenceEnd.test(l)).length / lines.length >= 0.6;

    if (isList) {
      for (const line of lines) candidates.push(stripBullet(line));
    } else if (oneThoughtPerLine) {
      for (const line of lines) candidates.push(line);
    } else {
      candidates.push(lines.join(' '));
    }
  }

  const out: string[] = [];
  const seen = new Set<string>();

  for (const candidate of candidates) {
    const text = candidate.replace(/\s+/g, ' ').trim();
    if (!text) continue;
    // Markdown headings and separator lines are structure, not ideas.
    if (/^#{1,6}\s/.test(text) || /^[-=_]{3,}$/.test(text)) continue;
    if (text.endsWith(':') && text.length < 80) continue;

    const pieces =
      text.length > MAX_NOTE_CHARS ? splitSentences(text, MAX_NOTE_CHARS) : [text];

    for (const piece of pieces) {
      const t = piece.trim();
      if (weight(t) < MIN_NOTE_WEIGHT) continue;
      const key = t.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, ' ').trim();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(t);
      if (out.length >= MAX_NOTES) return out;
    }
  }

  return out;
}

/** Chinese characters carry about twice the information of a Latin letter. */
function weight(text: string): number {
  let total = 0;
  for (const char of text) total += /[\u4e00-\u9fa5]/.test(char) ? 2 : 1;
  return total;
}

function stripBullet(line: string): string {
  return line.replace(/^([-*•—]|\d+[.)])\s+/, '').trim();
}

function splitSentences(text: string, maxChars: number): string[] {
  const sentences = text.match(/[^.!?。！？]+[.!?。！？]+["'”’)]?|\S[^.!?。！？]*$/g) ?? [text];
  const chunks: string[] = [];
  let current = '';
  for (const sentence of sentences) {
    if (current && current.length + sentence.length > maxChars) {
      chunks.push(current.trim());
      current = '';
    }
    current += sentence;
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}
