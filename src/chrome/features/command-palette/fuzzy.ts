// Scored fuzzy matching. Port of aph-browser/aph's branding/src/palette/30-fuzzy.js
// (MPL-2.0); see README.md.
//
// Tiers, highest first:
//   prefix                   1000 - len(text)
//   word-boundary substring   800 - offset
//   plain substring           600 - offset
//   subsequence               400 + bonuses - penalties, +300 when every hit
//                             lands on a word start (an acronym: "nt" -> "New Tab")
// So an acronym outranks a mid-word substring ("curreNT") but stays below a
// real word-boundary substring or a prefix. null means no match.
//
// Changes from the original: no try/catch around pure string code, index sets
// are built by one helper instead of three inline loops, and the empty-needle
// case returns a match instead of depending on the truthiness of the haystack.

export interface Match {
  score: number;
  indices: number[];
  // Scattered or typo-corrected: ranks and selects, but renders without marks.
  weak: boolean;
}

export interface ItemMatch {
  score: number;
  weak: boolean;
  // Clean hit indices per field; empty when the hit was too scattered to mark.
  ti: number[];
  si: number[];
  hi: number[];
}

// Structural: PaletteItem satisfies it, and so do the ad-hoc rows that
// producers score before they finish building them.
export interface Matchable {
  title?: string;
  sub?: string;
  hint?: string;
}

const NON_ALNUM = /[^a-z0-9]/;

// Both arguments are already lowercased by the callers.
const isBoundary = (hay: string, i: number): boolean => i === 0 || NON_ALNUM.test(hay[i - 1] ?? "");

const run = (start: number, length: number): number[] =>
  Array.from({ length }, (_, i) => start + i);

export function fuzzyScore(query: string, text: string): Match | null {
  const needle = (query || "").toLowerCase();
  const hay = (text || "").toLowerCase();
  const n = needle.length;
  if (!n) return { score: 0, indices: [], weak: false };
  if (!hay) return null;

  if (hay.startsWith(needle)) {
    return { score: 1000 - hay.length, indices: run(0, n), weak: false };
  }
  const at = hay.indexOf(needle);
  if (at !== -1) {
    return { score: (isBoundary(hay, at) ? 800 : 600) - at, indices: run(at, n), weak: false };
  }

  // Subsequence: best of the earliest alignment and the word-start-preferring
  // one, so "w2" aligns to "Workspace 2" rather than the "w" in "switch".
  const earliest = alignSubsequence(needle, hay, false);
  const wordStart = alignSubsequence(needle, hay, true);
  if (earliest && wordStart) return wordStart.score >= earliest.score ? wordStart : earliest;
  return earliest ?? wordStart;
}

// One subsequence pass. With preferBoundary each query character lands on the
// earliest word start at or after the cursor when one exists, otherwise on the
// earliest occurrence. null when the query is not a subsequence of the text.
function alignSubsequence(needle: string, hay: string, preferBoundary: boolean): Match | null {
  const indices: number[] = [];
  let cursor = 0;
  let first = -1;
  let gaps = 0;
  let consecutive = 0;
  let boundaries = 0;
  let prev = -2;

  for (const c of needle) {
    let earliest = -1;
    let earliestBoundary = -1;
    for (let j = cursor; j < hay.length; j++) {
      if (hay[j] !== c) continue;
      if (earliest === -1) earliest = j;
      if (isBoundary(hay, j)) {
        earliestBoundary = j;
        break;
      }
    }
    if (earliest === -1) return null;

    const hit = preferBoundary && earliestBoundary !== -1 ? earliestBoundary : earliest;
    if (first === -1) first = hit;
    if (hit === prev + 1) consecutive++;
    else gaps += hit - prev - 1;
    if (isBoundary(hay, hit)) boundaries++;
    indices.push(hit);
    prev = hit;
    cursor = hit + 1;
  }

  const acronym = boundaries === needle.length;
  const score =
    400 + consecutive * 10 + boundaries * 8 - gaps * 4 - first + (acronym ? 300 : 0);
  return { score, indices, weak: !acronym };
}

// Highlight discipline: only clean hits get marks, so a highlight always
// answers "why is this row here?". A hit is clean when it is one contiguous
// run (prefix or substring) or when every index sits on a word start.
// Scattered subsequence hits still rank and select; they render as plain text
// instead of visual static.
export function isCleanHit(indices: readonly number[], text: string | undefined): boolean {
  if (!indices.length) return false;
  if (indices.length === 1) return true;
  const contiguous = indices.every((v, k) => v === indices[0] + k);
  if (contiguous) return true;
  const lower = String(text ?? "").toLowerCase();
  return indices.every((i) => isBoundary(lower, i));
}

// Typo tolerance: direct score first; on a miss, retry single adjacent
// transpositions ("nwe" -> "new") with a penalty. Bounded at n-1 variants,
// synchronous, no edit-distance table.
export function fuzzyScoreTypo(query: string, text: string): Match | null {
  const direct = fuzzyScore(query, text);
  if (direct) return direct;

  const q = (query || "").toLowerCase();
  if (q.length < 3 || q.length > 40 || /\s/.test(q)) return null;

  let best: Match | null = null;
  for (let i = 0; i < q.length - 1; i++) {
    if (q[i] === q[i + 1]) continue;
    const swapped = q.slice(0, i) + q[i + 1] + q[i] + q.slice(i + 2);
    const m = fuzzyScore(swapped, text);
    if (m && (!best || m.score > best.score)) best = m;
  }
  return best ? { score: best.score - 120, indices: best.indices, weak: true } : null;
}

// Best of title / sub / hint. Metadata fields are discounted so a title hit
// outranks one in a URL; every matching field keeps its index set for painting.
export function matchItem(item: Matchable, query: string): ItemMatch | null {
  const title = fuzzyScoreTypo(query, item.title ?? "");
  const sub = item.sub ? fuzzyScore(query, item.sub) : null;
  const hint = item.hint ? fuzzyScore(query, item.hint) : null;
  if (!title && !sub && !hint) return null;

  const candidates: { m: Match; score: number }[] = [];
  if (title) candidates.push({ m: title, score: title.score });
  if (sub) candidates.push({ m: sub, score: sub.score - 50 });
  if (hint) candidates.push({ m: hint, score: hint.score - 100 });
  const best = candidates.reduce((a, b) => (b.score > a.score ? b : a));

  return {
    score: best.score,
    weak: best.m.weak,
    ti: title && isCleanHit(title.indices, item.title) ? title.indices : [],
    si: sub && isCleanHit(sub.indices, item.sub) ? sub.indices : [],
    hi: hint && isCleanHit(hint.indices, item.hint) ? hint.indices : [],
  };
}

// Multi-word queries are an AND: every whitespace-separated token must match.
// Scores sum, index sets union, and matching more tokens earns a small bonus
// (an exact multi-word intent beats a lucky single-token hit). Single-token
// queries go straight to matchItem so the tier ordering above is untouched.
export function matchTokens(item: Matchable, query: string): ItemMatch | null {
  const raw = (query || "").toLowerCase().trim();
  if (!raw) return { score: 0, weak: false, ti: [], si: [], hi: [] };

  const tokens = raw.split(/\s+/).filter(Boolean);
  if (tokens.length <= 1) return matchItem(item, raw);

  const merged: ItemMatch = { score: tokens.length * 5, weak: false, ti: [], si: [], hi: [] };
  for (const token of tokens) {
    const m = matchItem(item, token);
    if (!m) return null;
    merged.score += m.score;
    merged.weak ||= m.weak;
    merged.ti.push(...m.ti);
    merged.si.push(...m.si);
    merged.hi.push(...m.hi);
  }
  return merged;
}
