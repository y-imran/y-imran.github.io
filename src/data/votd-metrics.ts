import type { VotdRecord } from './votd';

export type EngagementKey =
  | 'views'
  | 'viewGrowth'
  | 'favorites'
  | 'love'
  | 'insightful'
  | 'nominate';

export interface EngagementMetric {
  key: EngagementKey;
  label: string;
  /** Lucide icon name, resolved on the client. */
  icon: string;
  caption: string;
  /** Whether the value should carry a leading + when positive. */
  signed: boolean;
  value: (record: VotdRecord) => number | null;
}

/**
 * Engagement measures offered by the Standout Achievements filter.
 * The first entry is the default view. Values come from the two available
 * snapshots; no totals are hard-coded.
 */
export const engagementMetrics: EngagementMetric[] = [
  {
    key: 'views',
    label: 'Most Views Gained',
    icon: 'eye',
    caption: 'Views gained while the viz was Viz of the Day.',
    signed: true,
    value: (record) => record.viewGrowth,
  },
  {
    key: 'viewGrowth',
    label: 'Most View Growth',
    icon: 'trending-up',
    caption: 'Additional Views',
    signed: true,
    value: (record) => record.viewGrowth,
  },
  {
    key: 'favorites',
    label: 'Most Favorites Gained',
    icon: 'star',
    caption: 'Favorites gained while the viz was Viz of the Day.',
    signed: true,
    value: (record) => record.favoriteGrowth,
  },
  {
    key: 'love',
    label: 'Most Love Reactions Gained',
    icon: 'heart',
    caption: 'Love reactions gained while the viz was Viz of the Day.',
    signed: true,
    value: (record) => record.loveGrowth,
  },
  {
    key: 'insightful',
    label: 'Most Insightful Reactions Gained',
    icon: 'lightbulb',
    caption: 'Insightful reactions gained while the viz was Viz of the Day.',
    signed: true,
    value: (record) => record.insightfulGrowth,
  },
  {
    key: 'nominate',
    label: 'Most Nominations Gained',
    icon: 'hand',
    caption: 'Nominate reactions gained while the viz was Viz of the Day.',
    signed: true,
    value: (record) => record.nominateGrowth,
  },
];

export const defaultEngagementKey: EngagementKey = 'views';

export function getEngagementMetric(key: EngagementKey): EngagementMetric {
  return (
    engagementMetrics.find((metric) => metric.key === key) ??
    engagementMetrics[0]
  );
}

/**
 * Top N records for an engagement measure.
 *
 * Ties are broken deterministically by latest views, then newer feature date,
 * then creator name, so the leaderboard is stable across builds.
 */
export function topEngagement(
  records: VotdRecord[],
  metric: EngagementMetric,
  limit = 3,
): VotdRecord[] {
  return [...records]
    .filter((record) => {
      const value = metric.value(record);
      return value !== null && value > 0;
    })
    .sort((a, b) => {
      const difference =
        (metric.value(b) ?? Number.NEGATIVE_INFINITY) -
        (metric.value(a) ?? Number.NEGATIVE_INFINITY);
      if (difference !== 0) return difference;
      return (
        (b.lastViews ?? 0) - (a.lastViews ?? 0) ||
        b.curatedAt.localeCompare(a.curatedAt) ||
        a.authorName.localeCompare(b.authorName)
      );
    })
    .slice(0, limit);
}

export interface GrowthDay {
  date: string;
  initialViews: number;
  lastViews: number;
  growth: number;
  percent: number | null;
  count: number;
  creators: string[];
}

/**
 * Groups view snapshots by VOTD feature date.
 *
 * The dataset stores a first and a latest snapshot only, so this is growth by
 * feature date — not a daily view history. Records missing either snapshot are
 * excluded rather than being treated as zero.
 */
export function buildGrowthTimeline(records: VotdRecord[]): GrowthDay[] {
  const days = new Map<
    string,
    { initialViews: number; lastViews: number; count: number; creators: Set<string> }
  >();

  for (const record of records) {
    if (record.initialViews === null || record.lastViews === null) continue;
    if (!record.curatedAt) continue;

    const existing = days.get(record.curatedAt);
    if (existing) {
      existing.initialViews += record.initialViews;
      existing.lastViews += record.lastViews;
      existing.count += 1;
      existing.creators.add(record.authorName);
    } else {
      days.set(record.curatedAt, {
        initialViews: record.initialViews,
        lastViews: record.lastViews,
        count: 1,
        creators: new Set([record.authorName]),
      });
    }
  }

  return [...days.entries()]
    .map(([date, value]) => {
      const growth = value.lastViews - value.initialViews;
      return {
        date,
        initialViews: value.initialViews,
        lastViews: value.lastViews,
        growth,
        percent: value.initialViews > 0 ? (growth / value.initialViews) * 100 : null,
        count: value.count,
        creators: [...value.creators],
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** A round linear step, targeting a readable number of intervals. */
function niceStep(raw: number): number {
  if (!(raw > 0)) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const normalized = raw / magnitude;
  const factor = [1, 2, 2.5, 5, 10].find((candidate) => normalized <= candidate) ?? 10;
  return factor * magnitude;
}

/**
 * Evenly spaced view-count ticks (0, 500, 1,000, 1,500 …), always ending on
 * the next exact multiple of the step at or above the data maximum — so the
 * ladder keeps one consistent rhythm (16,786 → 17,000) instead of a jagged
 * final tick.
 */
export function countTicks(maxCount: number, intervals = 40): number[] {
  const max = Math.max(Math.ceil(maxCount), 1);
  const step = niceStep(max / intervals);

  const axisMax = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let index = 0; index * step <= axisMax; index += 1) {
    ticks.push(index * step);
  }
  return ticks;
}
