import { existsSync } from 'node:fs';
import { join } from 'node:path';

import rawRecords from './viz_of_the_day.json' with { type: 'json' };

export { humanizeSlug } from './votd-titles.ts';
import { humanizeSlug } from './votd-titles.ts';

/**
 * VOTD data access layer.
 *
 * The JSON in `src/data/viz_of_the_day.json` is the single source of truth.
 * Everything the Hall of Fame displays is derived from these rows at build
 * time: no KPI, award winner or aggregate is hard-coded.
 */

export interface VotdRecord {
  /** Workbook slug (`workbook_repo_url`) — the stable identifier for a VOTD. */
  id: string;
  authorProfile: string;
  authorName: string;
  slug: string;
  /** Workbook name turned into a readable title, e.g. "Lego Voronoi". */
  title: string;
  vizUrl: string;
  thumbnailUrl: string;
  /** Mirrored local copy when available; otherwise the remote thumbnail. */
  imageUrl: string;
  /** ISO date (YYYY-MM-DD) of the VOTD feature. */
  curatedAt: string;

  initialViews: number | null;
  lastViews: number | null;
  initialFavorites: number | null;
  lastFavorites: number | null;
  initialLove: number | null;
  lastLove: number | null;
  initialInsightful: number | null;
  lastInsightful: number | null;
  initialNominate: number | null;
  lastNominate: number | null;
  initialSad: number | null;
  lastSad: number | null;

  viewGrowth: number | null;
  favoriteGrowth: number | null;
  loveGrowth: number | null;
  insightfulGrowth: number | null;
  nominateGrowth: number | null;
  sadGrowth: number | null;
  totalReactionGrowth: number | null;
}

export interface VotdAggregates {
  totalVotds: number;
  totalCreators: number;
  latestViews: number;
  initialViews: number;
  additionalViews: number;
  latestFavorites: number;
  initialFavorites: number;
  additionalFavorites: number;
  loveGrowth: number;
  insightfulGrowth: number;
  nominateGrowth: number;
  sadGrowth: number;
  totalReactionGrowth: number;
  earliestCuratedAt: string;
  latestCuratedAt: string;
}

export interface VotdDataset {
  records: VotdRecord[];
  latest: VotdRecord;
  aggregates: VotdAggregates;
}

const THUMBNAIL_DIR = join(process.cwd(), 'public', 'images', 'votd-thumbnails');
const THUMBNAIL_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.avif', '.svg'];

function thumbnailFileName(slug: string): string {
  return slug
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 120);
}

/** Prefer the mirrored asset so thumbnails survive Tableau's hotlink block. */
function localThumbnail(slug: string): string | null {
  const base = thumbnailFileName(slug);
  if (!base) return null;
  for (const extension of THUMBNAIL_EXTENSIONS) {
    const file = `${base}${extension}`;
    if (existsSync(join(THUMBNAIL_DIR, file))) {
      return `/images/votd-thumbnails/${file}`;
    }
  }
  return null;
}

function toText(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value);
}

function toNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const raw = (value ?? '').toString().trim();
  if (raw === '') return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

function difference(
  initial: number | null,
  latest: number | null,
): number | null {
  if (initial === null || latest === null) return null;
  return latest - initial;
}

function sumNonNull(values: Array<number | null>): number {
  return values.reduce<number>((total, value) => total + (value ?? 0), 0);
}

function buildRecord(row: Record<string, unknown>): VotdRecord {
  const initialViews = toNumber(row.initial_view_count);
  const lastViews = toNumber(row.last_view_count);
  const initialFavorites = toNumber(row.initial_favorites_count);
  const lastFavorites = toNumber(row.last_favorites_count);
  const initialLove = toNumber(row.initial_reactions_love);
  const lastLove = toNumber(row.last_reactions_love);
  const initialInsightful = toNumber(row.initial_reactions_insightful);
  const lastInsightful = toNumber(row.last_reactions_insightful);
  const initialNominate = toNumber(row.initial_reactions_nominate);
  const lastNominate = toNumber(row.last_reactions_nominate);
  const initialSad = toNumber(row.initial_reactions_sad);
  const lastSad = toNumber(row.last_reactions_sad);

  const loveGrowth = difference(initialLove, lastLove);
  const insightfulGrowth = difference(initialInsightful, lastInsightful);
  const nominateGrowth = difference(initialNominate, lastNominate);
  const sadGrowth = difference(initialSad, lastSad);

  const reactionGrowths = [
    loveGrowth,
    insightfulGrowth,
    nominateGrowth,
    sadGrowth,
  ];
  const hasCompleteReactionData = reactionGrowths.every((value) => value !== null);
  const slug = toText(row.workbook_repo_url).trim();
  const remoteThumbnail = toText(row.thumbnail_url).trim();

  return {
    id: slug,
    authorProfile: toText(row.author_profile).trim(),
    authorName: toText(row.author_name).trim(),
    slug,
    title: humanizeSlug(slug) || toText(row.author_name).trim(),
    vizUrl: toText(row.viz_url).trim(),
    thumbnailUrl: remoteThumbnail,
    imageUrl: localThumbnail(slug) ?? remoteThumbnail,
    curatedAt: toText(row.curated_at).trim(),
    initialViews,
    lastViews,
    initialFavorites,
    lastFavorites,
    initialLove,
    lastLove,
    initialInsightful,
    lastInsightful,
    initialNominate,
    lastNominate,
    initialSad,
    lastSad,
    viewGrowth: difference(initialViews, lastViews),
    favoriteGrowth: difference(initialFavorites, lastFavorites),
    loveGrowth,
    insightfulGrowth,
    nominateGrowth,
    sadGrowth,
    totalReactionGrowth: hasCompleteReactionData
      ? sumNonNull(reactionGrowths)
      : null,
  };
}

function readRecords(): VotdRecord[] {
  const dataRows = rawRecords as Array<Record<string, unknown>>;
  if (!Array.isArray(dataRows)) {
    throw new Error('VOTD dataset must be a JSON array of records.');
  }

  const parsed = dataRows
    .map((row) => buildRecord(row))
    .filter((record) => record.authorName && record.curatedAt);

  // Guard against duplicate features: keep the most recently curated snapshot
  // for a workbook should the JSON ever contain more than one row per VOTD.
  const unique = new Map<string, VotdRecord>();
  for (const record of parsed) {
    const key = (record.id || `${record.authorProfile}|${record.curatedAt}`).toLowerCase();
    const existing = unique.get(key);
    if (!existing || record.curatedAt > existing.curatedAt) {
      unique.set(key, record);
    }
  }

  return [...unique.values()].sort((a, b) => {
    if (a.curatedAt !== b.curatedAt) return b.curatedAt.localeCompare(a.curatedAt);
    return (b.lastViews ?? 0) - (a.lastViews ?? 0);
  });
}

function buildAggregates(records: VotdRecord[]): VotdAggregates {
  const initialViews = sumNonNull(records.map((r) => r.initialViews));
  const latestViews = sumNonNull(records.map((r) => r.lastViews));
  const initialFavorites = sumNonNull(records.map((r) => r.initialFavorites));
  const latestFavorites = sumNonNull(records.map((r) => r.lastFavorites));

  const sortedDates = records
    .map((record) => record.curatedAt)
    .filter(Boolean)
    .sort();

  return {
    totalVotds: records.length,
    totalCreators: new Set(records.map((r) => r.authorProfile || r.authorName)).size,
    latestViews,
    initialViews,
    additionalViews: latestViews - initialViews,
    latestFavorites,
    initialFavorites,
    additionalFavorites: latestFavorites - initialFavorites,
    loveGrowth: sumNonNull(records.map((r) => r.loveGrowth)),
    insightfulGrowth: sumNonNull(records.map((r) => r.insightfulGrowth)),
    nominateGrowth: sumNonNull(records.map((r) => r.nominateGrowth)),
    sadGrowth: sumNonNull(records.map((r) => r.sadGrowth)),
    totalReactionGrowth: sumNonNull(records.map((r) => r.totalReactionGrowth)),
    earliestCuratedAt: sortedDates[0] ?? '',
    latestCuratedAt: sortedDates[sortedDates.length - 1] ?? '',
  };
}

let dataset: VotdDataset | null = null;

export function getVotdDataset(): VotdDataset {
  if (!dataset) {
    const records = readRecords();
    if (records.length === 0) {
      throw new Error('No valid VOTD records were found in the JSON.');
    }
    dataset = {
      records,
      latest: records[0],
      aggregates: buildAggregates(records),
    };
  }
  return dataset;
}

/** Records tied for the highest value of a derived metric. */
export function topBy(
  records: VotdRecord[],
  metric: (record: VotdRecord) => number | null,
): VotdRecord[] {
  let best = Number.NEGATIVE_INFINITY;
  for (const record of records) {
    const value = metric(record);
    if (value !== null && value > best) best = value;
  }
  if (best === Number.NEGATIVE_INFINITY) return [];
  return records.filter((record) => metric(record) === best);
}
