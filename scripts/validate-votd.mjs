#!/usr/bin/env node
/**
 * Validation harness for the initial 15-record VOTD dataset.
 *
 * The expectations below are the benchmarks supplied with the project brief.
 * They are NOT used by the dashboard at runtime — the interface always
 * recalculates from the JSON. This script exists to prove the calculations
 * match the brief before shipping.
 *
 * Run: npm run validate:votd
 * When the archive grows, update EXPECTED (or keep this as a historical test)
 * and re-run.
 */

import { getVotdDataset, topBy } from '../src/data/votd.ts';
import { humanizeSlug } from '../src/data/votd-titles.ts';
import {
  buildGrowthTimeline,
  countTicks,
  getEngagementMetric,
  topEngagement,
} from '../src/data/votd-metrics.ts';

const EXPECTED = {
  totalVotds: 17,
  latestViews: 38767,
  initialViews: 26681,
  additionalViews: 12086,
  latestFavorites: 319,
  initialFavorites: 223,
  additionalFavorites: 96,
  loveGrowth: 90,
  insightfulGrowth: 17,
  nominateGrowth: 17,
  sadGrowth: 0,
  totalReactionGrowth: 124,
  latestAuthor: 'Ethan Feiza',
  latestCuratedAt: '2026-12-18',
  viewGrowthWinner: 'Michael McCusker',
  viewGrowthValue: 1709,
  favoriteWinner: 'Angela Henderson',
  favoriteValue: 19,
  loveWinner: 'Angela Henderson',
  loveValue: 18,
};

const dataset = getVotdDataset();
const { records, latest, aggregates } = dataset;

let failures = 0;

function check(label, actual, expected) {
  const pass = actual === expected;
  if (!pass) failures += 1;
  const status = pass ? 'PASS' : 'FAIL';
  console.log(
    `${status}  ${label.padEnd(28)} actual=${String(actual).padEnd(18)} expected=${expected}`,
  );
}

console.log('\nVOTD Hall of Fame — dataset validation\n');

check('Total VOTDs', aggregates.totalVotds, EXPECTED.totalVotds);
check('Latest views (sum)', aggregates.latestViews, EXPECTED.latestViews);
check('Initial views (sum)', aggregates.initialViews, EXPECTED.initialViews);
check('Additional views', aggregates.additionalViews, EXPECTED.additionalViews);
check('Latest favorites (sum)', aggregates.latestFavorites, EXPECTED.latestFavorites);
check('Initial favorites (sum)', aggregates.initialFavorites, EXPECTED.initialFavorites);
check('Additional favorites', aggregates.additionalFavorites, EXPECTED.additionalFavorites);
check('Love growth', aggregates.loveGrowth, EXPECTED.loveGrowth);
check('Insightful growth', aggregates.insightfulGrowth, EXPECTED.insightfulGrowth);
check('Nominate growth', aggregates.nominateGrowth, EXPECTED.nominateGrowth);
check('Sad growth', aggregates.sadGrowth, EXPECTED.sadGrowth);
check('Total reaction growth', aggregates.totalReactionGrowth, EXPECTED.totalReactionGrowth);

check('Latest author', latest.authorName, EXPECTED.latestAuthor);
check('Latest curated date', latest.curatedAt, EXPECTED.latestCuratedAt);

const viewWinners = topBy(records, (record) => record.viewGrowth);
const favoriteWinners = topBy(records, (record) => record.favoriteGrowth);
const loveWinners = topBy(records, (record) => record.loveGrowth);

check('Most View Growth winner', viewWinners[0]?.authorName ?? '—', EXPECTED.viewGrowthWinner);
check('Most View Growth value', viewWinners[0]?.viewGrowth ?? null, EXPECTED.viewGrowthValue);
check('Favorite Magnet winner', favoriteWinners[0]?.authorName ?? '—', EXPECTED.favoriteWinner);
check('Favorite Magnet value', favoriteWinners[0]?.favoriteGrowth ?? null, EXPECTED.favoriteValue);
check('Most Loved winner', loveWinners[0]?.authorName ?? '—', EXPECTED.loveWinner);
check('Most Loved value', loveWinners[0]?.loveGrowth ?? null, EXPECTED.loveValue);

console.log('\nIntegrity checks\n');

check(
  'Unique VOTD slugs',
  new Set(records.map((record) => record.slug)).size,
  records.length,
);
check(
  'Unique slug + date pairs',
  new Set(records.map((record) => `${record.slug}|${record.curatedAt}`)).size,
  records.length,
);
check(
  'Records with a creator',
  records.filter((record) => record.authorName.length > 0).length,
  records.length,
);
check(
  'Records with a viz link',
  records.filter((record) => record.vizUrl.length > 0).length,
  records.length,
);
check(
  'Records with a thumbnail',
  records.filter((record) => record.imageUrl.length > 0).length,
  records.length,
);

const nonNegativeViewGrowth = records.filter((record) => (record.viewGrowth ?? 0) >= 0).length;
check('Non-negative view growth', nonNegativeViewGrowth, records.length);

console.log('\nTop-three engagement leaderboards\n');

const TOP_THREE = {
  views: [
    ['Israel Ayoola', 16786],
    ['Devi Arnita', 3349],
    ['Elena Cherednikova', 2941],
  ],
  viewGrowth: [
    ['Michael McCusker', 1709],
    ['Blake Feiza', 1517],
    ['Israel Ayoola', 1277],
  ],
  favorites: [
    ['Angela Henderson', 19],
    ['Whitney Wood', 11],
    ['Michael McCusker', 8],
  ],
  love: [
    ['Angela Henderson', 18],
    ['Blake Feiza', 12],
    ['Whitney Wood', 10],
  ],
};

for (const [key, expected] of Object.entries(TOP_THREE)) {
  const metric = getEngagementMetric(key);
  const leaders = topEngagement(records, metric);
  expected.forEach(([name, value], index) => {
    check(
      `Top ${index + 1} ${metric.label} — creator`,
      leaders[index]?.authorName ?? '—',
      name,
    );
    check(
      `Top ${index + 1} ${metric.label} — value`,
      metric.value(leaders[index]) ?? null,
      value,
    );
  });
}

console.log('\nView-growth timeline\n');

const timeline = buildGrowthTimeline(records);
const timelineInitial = timeline.reduce((total, day) => total + day.initialViews, 0);
const timelineLast = timeline.reduce((total, day) => total + day.lastViews, 0);
const timelineGrowth = timeline.reduce((total, day) => total + day.growth, 0);
const timelineMaxPercent = Math.max(...timeline.map((day) => day.percent ?? 0));

check('Timeline feature days', timeline.length, 17);
check('Timeline first date', timeline[0]?.date ?? '—', '2026-11-25');
check('Timeline latest date', timeline.at(-1)?.date ?? '—', '2026-12-18');
check('Timeline initial total', timelineInitial, 26681);
check('Timeline latest total', timelineLast, 38767);
check('Timeline growth total', timelineGrowth, 12086);
check(
  'Timeline largest view increase (%)',
  Math.round(timelineMaxPercent),
  1548,
);
const timelineMaxViews = Math.max(...records.map((record) => record.lastViews ?? 0));
const timelineTicks = countTicks(timelineMaxViews);
check('Timeline axis ends above the max views', timelineTicks.at(-1) ?? null, 17000);
check('Timeline axis covers the data maximum', (timelineTicks.at(-1) ?? 0) >= timelineMaxViews, true);
check('Timeline axis starts at zero', timelineTicks[0] ?? null, 0);
check('Timeline axis step size', (timelineTicks[1] ?? 0) - (timelineTicks[0] ?? 0), 500);
check('Timeline axis second tick', timelineTicks[1] ?? null, 500);
check('Timeline axis tick count', timelineTicks.length, 35);
check(
  'Timeline latest day growth',
  timeline.at(-1)?.growth ?? null,
  273,
);

// Glued words in a workbook slug must still read as a sentence.
check(
  'Title keeps codes and splits glued words',
  humanizeSlug('B2VB2026WEEK24F12026PointsbyDriverandRaceWeekend'),
  'B2VB2026 WEEK24 F12026 Points by Driver and Race Weekend',
);
check('Title keeps short codes whole', humanizeSlug('B2VB-W18USSeasonalFlowerBlooms'), 'B2VB W18 US Seasonal Flower Blooms');
check('Title keeps plain camel case', humanizeSlug('LegoVoronoi'), 'Lego Voronoi');

console.log(
  `\n${failures === 0 ? 'All checks passed.' : `${failures} check(s) failed.`}\n`,
);

process.exit(failures === 0 ? 0 : 1);
