// Scoring and section grouping. Port of scoreAndGroup() in aph-browser/aph's
// branding/src/palette/40-items.js (MPL-2.0); see README.md.
//
// Scores a pool with multi-token fuzzy matching plus frecency, then groups the
// survivors by section in SECTION_ORDER with per-section caps. Order is stable
// within a section: equal scores keep their input order, so an MRU tab list
// stays MRU.
import { matchTokens } from "./fuzzy";
import { frecencyBoost } from "./frecency";
import {
  SECTION_CAP,
  SECTION_ORDER,
  TOTAL_CAP,
  type PaletteItem,
  type Section,
} from "./types";

export interface RankOptions {
  // Drop scattered and typo-corrected matches. Used for longer queries, where
  // a subsequence hit across a whole tab title is noise rather than intent.
  strict?: boolean;
  sectionCap?: number;
  sectionCaps?: Partial<Record<Section, number>>;
  totalCap?: number;
}

interface Scored {
  item: PaletteItem;
  score: number;
  weak: boolean;
  order: number;
  ti: number[];
  si: number[];
  hi: number[];
}

// Tab actions ("Mute Tab", "Copy URL") are real commands but noisier than the
// rest, so they sit slightly below equally-scoring rows.
const kindWeight = (item: PaletteItem): number => (item.kind === "action" ? -30 : 0);

const sectionRank = (section: string): number => {
  const i = SECTION_ORDER.indexOf(section as Section);
  return i === -1 ? 99 : i;
};

// Rows rendered without a query still need an empty highlight, because painting
// reuses pooled elements and would otherwise keep the previous marks.
export function unhighlighted(items: PaletteItem[]): PaletteItem[] {
  for (const item of items) item.hl = { t: new Set(), s: new Set(), h: new Set() };
  return items;
}

export function scoreAndGroup(
  pool: readonly PaletteItem[],
  query: string,
  opts: RankOptions = {},
): PaletteItem[] {
  const q = (query || "").toLowerCase();
  const defaultCap = opts.sectionCap ?? SECTION_CAP;
  const totalCap = opts.totalCap ?? TOTAL_CAP;

  const bySection = new Map<string, Scored[]>();
  pool.forEach((item, order) => {
    const m = matchTokens(item, q);
    if (!m) return;
    if (opts.strict && m.weak) return;
    const scored: Scored = {
      item,
      score: m.score + kindWeight(item) + frecencyBoost(item),
      weak: m.weak,
      order,
      ti: m.ti,
      si: m.si,
      hi: m.hi,
    };
    const section = item.section ?? "Commands";
    const bucket = bySection.get(section);
    if (bucket) bucket.push(scored);
    else bySection.set(section, [scored]);
  });

  // Exact-prefix lock: when the query is a prefix of the title ("yo" on
  // "YouTube"), that row outranks every non-prefix row in its section whatever
  // frecency says. The original relied on score arithmetic alone, which could
  // tie on very long titles; partitioning makes it structural. Frecency still
  // orders rows within each partition.
  const isPrefixHit = (s: Scored): boolean =>
    !!q && s.item.title.toLowerCase().startsWith(q);

  for (const bucket of bySection.values()) {
    bucket.sort((a, b) => {
      const prefix = Number(isPrefixHit(b)) - Number(isPrefixHit(a));
      return prefix || b.score - a.score || a.order - b.order;
    });
  }

  const out: PaletteItem[] = [];
  const sections = [...bySection.keys()].sort((a, b) => sectionRank(a) - sectionRank(b));
  for (const section of sections) {
    const cap = opts.sectionCaps?.[section as Section] ?? defaultCap;
    for (const s of bySection.get(section)!.slice(0, cap)) {
      s.item.hl = { t: new Set(s.ti), s: new Set(s.si), h: new Set(s.hi) };
      s.item.weak = s.weak;
      out.push(s.item);
      if (out.length >= totalCap) return out;
    }
  }
  return out;
}
