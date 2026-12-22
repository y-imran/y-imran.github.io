import {
  Archive,
  ArrowRight,
  ArrowUpRight,
  Award,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  createIcons,
  ExternalLink,
  Eye,
  Hand,
  Heart,
  Info,
  Lightbulb,
  Search,
  Star,
  TrendingUp,
  Trophy,
  UserRound,
  X,
} from 'lucide';
import {
  buildGrowthTimeline,
  countTicks,
  engagementMetrics,
  topEngagement,
  type EngagementMetric,
  type GrowthDay,
} from '../data/votd-metrics';
import { humanizeSlug } from '../data/votd-titles';

/*------------------------------------------------------------------*\
  #TYPES
\*------------------------------------------------------------------*/

interface VotdRecord {
  id: string;
  authorProfile: string;
  authorName: string;
  slug: string;
  title: string;
  vizUrl: string;
  thumbnailUrl: string;
  imageUrl: string;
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

type SortKey = 'newest' | 'views' | 'viewGrowth' | 'favorites' | 'love';

interface State {
  records: VotdRecord[];
  pageSize: number;
  query: string;
  sort: SortKey;
  month: string | null;
  monthLabel: string;
  page: number;
}

/*------------------------------------------------------------------*\
  #ICONOGRAPHY
\*------------------------------------------------------------------*/

const ICONS = {
  Archive,
  ArrowRight,
  ArrowUpRight,
  Award,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  Hand,
  Heart,
  Info,
  Lightbulb,
  Search,
  Star,
  TrendingUp,
  Trophy,
  UserRound,
  X,
};

function refreshIcons() {
  try {
    createIcons({
      icons: ICONS,
      attrs: { 'stroke-width': '1.7', 'aria-hidden': 'true' },
    });
  } catch {
    /* Icons are decorative; a failure must not break the dashboard. */
  }
}

/*------------------------------------------------------------------*\
  #FORMATTING
\*------------------------------------------------------------------*/

const numberFormatter = new Intl.NumberFormat('en-US');
const shortDateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});
const longDateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});
const monthDayFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const weekdayFormatter = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  timeZone: 'UTC',
});

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function formatNumber(value: number | null | undefined): string {
  return typeof value === 'number' && Number.isFinite(value)
    ? numberFormatter.format(value)
    : '—';
}

function formatSigned(value: number | null | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return value > 0 ? `+${numberFormatter.format(value)}` : numberFormatter.format(value);
}

function formatDate(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return shortDateFormatter.format(date).toUpperCase();
}

function formatLongDate(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return longDateFormatter.format(date);
}

function formatPercent(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const rounded = Math.round(value);
  return `${rounded > 0 ? '+' : ''}${numberFormatter.format(rounded)}%`;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      default:
        return '&#39;';
    }
  });
}

function profileUrl(record: VotdRecord): string {
  return `https://public.tableau.com/app/profile/${encodeURIComponent(record.authorProfile)}`;
}

/** Allow only HTTP(S) links, including root-relative paths from the CSV. */
function safeHttpUrl(value: string): string {
  if (!value) return '';
  try {
    const url = new URL(value, window.location.origin);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch {
    return '';
  }
}

/*------------------------------------------------------------------*\
  #DATA NORMALISATION
\*------------------------------------------------------------------*/

function asNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function difference(initial: number | null, latest: number | null): number | null {
  if (initial === null || latest === null) return null;
  return latest - initial;
}

/**
 * Build the dashboard in the browser from the live n8n feed.
 *
 * Accepts either the documented camelCase record shape or a raw n8n
 * data-table row (snake_case columns such as `initial_view_count`,
 * `workbook_repo_url`). Derived metrics are recomputed when absent so the
 * feed only needs to supply the raw snapshot fields.
 */
function normaliseRecord(value: unknown): VotdRecord | null {
  if (typeof value !== 'object' || value === null) return null;
  const raw = value as Record<string, unknown>;
  const authorName = asString(raw.authorName ?? raw.author_name);
  const curatedAt = asString(raw.curatedAt ?? raw.curated_at);
  if (!authorName || !curatedAt) return null;

  const initialViews = asNumber(raw.initialViews ?? raw.initial_view_count);
  const lastViews = asNumber(raw.lastViews ?? raw.last_view_count);
  const initialFavorites = asNumber(raw.initialFavorites ?? raw.initial_favorites_count);
  const lastFavorites = asNumber(raw.lastFavorites ?? raw.last_favorites_count);
  const initialLove = asNumber(raw.initialLove ?? raw.initial_reactions_love);
  const lastLove = asNumber(raw.lastLove ?? raw.last_reactions_love);
  const initialInsightful = asNumber(
    raw.initialInsightful ?? raw.initial_reactions_insightful,
  );
  const lastInsightful = asNumber(raw.lastInsightful ?? raw.last_reactions_insightful);
  const initialNominate = asNumber(raw.initialNominate ?? raw.initial_reactions_nominate);
  const lastNominate = asNumber(raw.lastNominate ?? raw.last_reactions_nominate);
  const initialSad = asNumber(raw.initialSad ?? raw.initial_reactions_sad);
  const lastSad = asNumber(raw.lastSad ?? raw.last_reactions_sad);

  const loveGrowth = asNumber(raw.loveGrowth) ?? difference(initialLove, lastLove);
  const insightfulGrowth =
    asNumber(raw.insightfulGrowth) ?? difference(initialInsightful, lastInsightful);
  const nominateGrowth =
    asNumber(raw.nominateGrowth) ?? difference(initialNominate, lastNominate);
  const sadGrowth = asNumber(raw.sadGrowth) ?? difference(initialSad, lastSad);
  const reactionGrowths = [loveGrowth, insightfulGrowth, nominateGrowth, sadGrowth];

  const authorProfile = asString(raw.authorProfile ?? raw.author_profile);
  // Explicit camelCase slug first, then the live n8n workbook column, then a
  // string id — so build-time and live records share one identity for dedupe.
  const slug =
    asString(raw.slug) || asString(raw.workbook_repo_url) || asString(raw.id);

  return {
    id: slug || `${authorProfile}|${curatedAt}`,
    authorProfile,
    authorName,
    slug,
    title: asString(raw.title) || humanizeSlug(slug) || authorName,
    vizUrl: asString(raw.vizUrl ?? raw.viz_url),
    thumbnailUrl: asString(raw.thumbnailUrl ?? raw.thumbnail_url),
    imageUrl:
      asString(raw.imageUrl ?? raw.image_url) ||
      asString(raw.thumbnailUrl ?? raw.thumbnail_url),
    curatedAt,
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
    viewGrowth: asNumber(raw.viewGrowth) ?? difference(initialViews, lastViews),
    favoriteGrowth:
      asNumber(raw.favoriteGrowth) ?? difference(initialFavorites, lastFavorites),
    loveGrowth,
    insightfulGrowth,
    nominateGrowth,
    sadGrowth,
    totalReactionGrowth:
      asNumber(raw.totalReactionGrowth) ??
      (reactionGrowths.every((growth) => growth !== null)
        ? reactionGrowths.reduce<number>((total, growth) => total + (growth ?? 0), 0)
        : null),
  };
}

function normaliseRecords(value: unknown): VotdRecord[] {
  if (!Array.isArray(value)) return [];
  const unique = new Map<string, VotdRecord>();
  for (const item of value) {
    const record = normaliseRecord(item);
    if (!record) continue;
    const key = (record.id || `${record.authorProfile}|${record.curatedAt}`).toLowerCase();
    // Keep the most recently curated snapshot when a workbook appears twice
    // (the live n8n table can accumulate more than one snapshot per VOTD).
    const existing = unique.get(key);
    if (!existing || record.curatedAt > existing.curatedAt) unique.set(key, record);
  }
  return [...unique.values()];
}

/*------------------------------------------------------------------*\
  #LIVE FEED
\*------------------------------------------------------------------*/

const FEED_URL = ((globalThis as { VOTD_FEED_URL?: string }).VOTD_FEED_URL ?? '').trim();

const PAGE_SIZE = 6;
let bound = false;

/** Fetch the n8n feed and normalise its rows. Throws on transport problems. */
async function loadFeed(): Promise<VotdRecord[]> {
  const response = await fetch(FEED_URL, {
    headers: { Accept: 'application/json' },
    cache: 'no-cache',
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const json: unknown = await response.json();
  const candidate = Array.isArray(json) ? json : (json as { records?: unknown })?.records;
  return normaliseRecords(candidate);
}

function renderFeedError(reason: 'not-configured' | 'unavailable'): void {
  const status = document.getElementById('votd-feed-status');
  if (!status) return;

  status.hidden = false;
  status.setAttribute('role', 'alert');
  status.innerHTML = `
    <p class="votd-feed-status__text">${
      reason === 'not-configured'
        ? 'The live data feed is not configured for this deployment. Set PUBLIC_VOTD_DATA_URL at build time so the dashboard can load the honorees from n8n.'
        : 'The live data feed could not be reached. The Hall of Fame loads every metric from n8n directly in your browser — check your connection and try again.'
    }</p>
    <button class="votd-btn votd-btn--outline" type="button" id="votd-feed-retry" data-feed-retry>
      Retry Now
      <i data-lucide="refresh-cw" aria-hidden="true"></i>
    </button>`;
  refreshIcons();

  status.querySelector('[data-feed-retry]')?.addEventListener('click', () => {
    const button = status.querySelector<HTMLButtonElement>('[data-feed-retry]');
    if (button) {
      button.disabled = true;
      button.textContent = 'Retrying…';
    }
    void boot();
  });
}

function hideFeedError(): void {
  const status = document.getElementById('votd-feed-status');
  if (!status) return;
  status.hidden = true;
  status.innerHTML = '';
}

/*------------------------------------------------------------------*\
  #DOM REFERENCES
\*------------------------------------------------------------------*/

const grid = document.getElementById('votd-grid');
const countLabel = document.getElementById('votd-count');
const emptyState = document.getElementById('votd-empty');
const emptyText = document.getElementById('votd-empty-text');
const pagination = document.getElementById('votd-pagination');
const searchInput = document.getElementById('votd-search') as HTMLInputElement | null;
const searchClear = document.getElementById('votd-search-clear') as HTMLButtonElement | null;
const sortSelect = document.getElementById('votd-sort') as HTMLSelectElement | null;
const resetButton = document.getElementById('votd-reset') as HTMLButtonElement | null;
const monthChip = document.getElementById('votd-active-month');
const monthChipLabel = document.getElementById('votd-active-month-label');
const monthClear = document.getElementById('votd-month-clear') as HTMLButtonElement | null;
function monthButtonList(): HTMLButtonElement[] {
  return Array.from(document.querySelectorAll<HTMLButtonElement>('[data-month]'));
}

const FALLBACK_IMAGE = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360" role="img" aria-label="Thumbnail unavailable">
  <defs>
    <radialGradient id="g" cx="50%" cy="38%" r="70%">
      <stop offset="0%" stop-color="#2b2839"/>
      <stop offset="100%" stop-color="#171624"/>
    </radialGradient>
  </defs>
  <rect width="640" height="360" fill="url(#g)"/>
  <circle cx="320" cy="150" r="52" fill="none" stroke="#B68A45" stroke-opacity="0.55"/>
  <g fill="none" stroke="#E9C77A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" transform="translate(292 122) scale(1.6)">
    <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/>
    <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/>
    <path d="M4 22h16"/>
    <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/>
    <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/>
    <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>
  </g>
  <text x="320" y="252" text-anchor="middle" fill="#F0D58E" fill-opacity="0.82" font-family="Georgia, serif" font-size="15" letter-spacing="5">VIZ OF THE DAY</text>
  <text x="320" y="282" text-anchor="middle" fill="#AAA8B9" font-family="Helvetica, Arial, sans-serif" font-size="10" letter-spacing="2">THUMBNAIL UNAVAILABLE</text>
</svg>`)}`;

/*------------------------------------------------------------------*\
  #STATE
\*------------------------------------------------------------------*/

const state: State = {
  records: [],
  pageSize: 6,
  query: '',
  sort: 'newest',
  month: null,
  monthLabel: '',
  page: 1,
};

function recordKey(record: VotdRecord): string {
  return (record.id || `${record.authorProfile}-${record.curatedAt}`)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function searchHaystack(record: VotdRecord): string {
  const spacedSlug = record.slug
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ');
  return [
    record.authorName,
    record.authorProfile,
    record.slug,
    spacedSlug,
    record.curatedAt,
  ]
    .join(' ')
    .toLowerCase();
}

function comparator(sort: SortKey): (a: VotdRecord, b: VotdRecord) => number {
  switch (sort) {
    case 'views':
      return (a, b) => (b.lastViews ?? -1) - (a.lastViews ?? -1);
    case 'viewGrowth':
      return (a, b) => (b.viewGrowth ?? -1) - (a.viewGrowth ?? -1);
    case 'favorites':
      return (a, b) => (b.favoriteGrowth ?? -1) - (a.favoriteGrowth ?? -1);
    case 'love':
      return (a, b) => (b.loveGrowth ?? -1) - (a.loveGrowth ?? -1);
    default:
      return (a, b) =>
        b.curatedAt.localeCompare(a.curatedAt) ||
        (b.lastViews ?? -1) - (a.lastViews ?? -1);
  }
}

function filteredRecords(): VotdRecord[] {
  const query = state.query.trim().toLowerCase();

  return state.records
    .filter((record) => (query ? searchHaystack(record).includes(query) : true))
    .filter((record) => (state.month ? record.curatedAt.startsWith(state.month) : true))
    .sort(comparator(state.sort));
}

/*------------------------------------------------------------------*\
  #MARKUP
\*------------------------------------------------------------------*/

function detailItem(label: string, value: number | null, signed = false): string {
  const text = signed ? formatSigned(value) : formatNumber(value);
  const className = signed && (value ?? 0) > 0 ? ' class="is-growth"' : '';
  return `<div class="votd-detail-item"><span>${label}</span><strong${className}>${text}</strong></div>`;
}

/** Favourites plus every Tableau reaction gained; null when none are recorded. */
function reactionGrowthSum(record: VotdRecord): number | null {
  const parts = [
    record.favoriteGrowth,
    record.loveGrowth,
    record.insightfulGrowth,
    record.nominateGrowth,
    record.sadGrowth,
  ];
  if (parts.every((value) => value === null)) return null;
  return parts.reduce<number>((total, value) => total + (value ?? 0), 0);
}

function cardMarkup(record: VotdRecord, index: number): string {
  const detailId = `votd-detail-${recordKey(record)}`;
  const delay = Math.min(index * 45, 270);
  const altDate = formatDate(record.curatedAt);
  const safeVizUrl = safeHttpUrl(record.vizUrl);
  const safeImageUrl =
    safeHttpUrl(record.imageUrl || record.thumbnailUrl) || FALLBACK_IMAGE;

  const viewAction = safeVizUrl
    ? `<a
          class="votd-btn votd-btn--sm votd-btn--ghost-gold"
          href="${escapeHtml(safeVizUrl)}"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="View VOTD — ${escapeHtml(record.authorName)}'s Viz of the Day on Tableau Public (opens in a new tab)"
        >
          View VOTD
          <i data-lucide="external-link" aria-hidden="true"></i>
        </a>`
    : `<button class="votd-btn votd-btn--sm votd-btn--ghost-gold" type="button" disabled>
          Link unavailable
        </button>`;

  return `
    <article class="votd-card" style="--v-delay:${delay}ms">
      <div class="votd-card__media">
        <img
          src="${escapeHtml(safeImageUrl)}"
          alt="Viz of the Day by ${escapeHtml(record.authorName)}, curated ${altDate}"
          width="640"
          height="360"
          loading="lazy"
          decoding="async"
          data-votd-img
        />
        <span class="votd-card__date">
          <i data-lucide="calendar-days" aria-hidden="true"></i>
          ${altDate}
        </span>
      </div>

      <div class="votd-card__body">
        <div class="votd-card__head">
          <h3 class="votd-card__name">${escapeHtml(record.title)}</h3>
          <p class="votd-card__author">${escapeHtml(record.authorName)}</p>
        </div>

        <div class="votd-card__stats">
          <div class="votd-card__stat">
            <span>Latest Views</span>
            <strong><i data-lucide="eye" aria-hidden="true"></i>${formatNumber(record.lastViews)}</strong>
          </div>
          <div class="votd-card__stat">
            <span>Views Gained</span>
            <strong class="is-growth"><i data-lucide="trending-up" aria-hidden="true"></i>${formatSigned(record.viewGrowth)}</strong>
          </div>
          <div class="votd-card__stat">
            <span>Total Reactions</span>
            <strong class="${(reactionGrowthSum(record) ?? 0) > 0 ? 'is-growth' : ''}">
              <i data-lucide="heart" aria-hidden="true"></i>${formatSigned(reactionGrowthSum(record))}
            </strong>
          </div>
        </div>

        <div class="votd-card__actions">
          <button
            class="votd-btn votd-btn--sm votd-btn--outline"
            type="button"
            data-achievements
            aria-expanded="false"
            aria-controls="${detailId}"
          >
            Achievements
            <i data-lucide="chevron-down" aria-hidden="true"></i>
          </button>
          ${viewAction}
        </div>

        <div class="votd-card__detail" id="${detailId}" data-open="false">
          <div class="votd-detail-grid">
            ${detailItem('Initial Views', record.initialViews)}
            ${detailItem('Latest Views', record.lastViews)}
            ${detailItem('Favorite Growth', record.favoriteGrowth, true)}
            ${detailItem('Love Growth', record.loveGrowth, true)}
            ${detailItem('Insightful Growth', record.insightfulGrowth, true)}
            ${detailItem('Nominate Growth', record.nominateGrowth, true)}
          </div>
        </div>
      </div>
    </article>`;
}

/*------------------------------------------------------------------*\
  #RENDERING
\*------------------------------------------------------------------*/

function attachImageFallbacks(root: ParentNode) {
  root.querySelectorAll<HTMLImageElement>('img[data-votd-img]').forEach((image) => {
    if (image.dataset.fallbackBound === 'true') return;
    image.dataset.fallbackBound = 'true';
    image.addEventListener(
      'error',
      () => {
        if (image.src.startsWith('data:image/svg+xml')) return;
        image.src = FALLBACK_IMAGE;
        image.closest('.votd-card__media, .votd-spotlight__media')?.classList.add('is-fallback');
      },
      { once: true },
    );
  });
}

function render() {
  if (!grid) return;

  const results = filteredRecords();
  const total = results.length;
  const totalPages = Math.max(1, Math.ceil(total / state.pageSize));
  state.page = Math.min(Math.max(state.page, 1), totalPages);

  const start = (state.page - 1) * state.pageSize;
  const shown = results.slice(start, start + state.pageSize);

  grid.innerHTML = shown.map((record, index) => cardMarkup(record, index)).join('');

  if (emptyState) emptyState.hidden = total !== 0;
  if (grid) grid.hidden = total === 0;

  if (emptyText) {
    if (state.query.trim()) {
      emptyText.textContent = `No honorees match “${state.query.trim()}”. Try another creator, visualization name or achievement filter.`;
    } else if (state.month) {
      emptyText.textContent =
        'No honorees in this capture month for the current filters. Try another month or reset the filters.';
    } else {
      emptyText.textContent =
        'Try a different creator, visualization name or achievement filter.';
    }
  }

  if (countLabel) {
    countLabel.textContent =
      total === 0
        ? 'No honorees match the current view'
        : `Showing ${start + 1}–${start + shown.length} of ${total} ${
            total === 1 ? 'honoree' : 'honorees'
          }`;
  }

  renderPagination(total);

  attachImageFallbacks(grid);
  refreshIcons();
}

function updateSearchClear() {
  if (searchClear) searchClear.hidden = state.query.length === 0;
}

function updateMonthUi() {
  for (const button of monthButtonList()) {
    button.setAttribute(
      'aria-pressed',
      button.dataset.month === state.month ? 'true' : 'false',
    );
  }

  if (monthChip) monthChip.hidden = state.month === null;
  if (monthChipLabel) monthChipLabel.textContent = state.monthLabel;
}

function resetSelection() {
  state.page = 1;
}

const PAGE_WINDOW = 3;

/**
 * Pagination shows one window of three page numbers at a time. The arrows step
 * to the neighbouring window and only exist while that window exists, so a
 * three-page archive ("1 2 3") has no arrows at all.
 */
function renderPagination(total: number) {
  if (!pagination) return;

  const totalPages = Math.max(1, Math.ceil(total / state.pageSize));
  state.page = Math.min(Math.max(state.page, 1), totalPages);
  pagination.hidden = totalPages <= 1;

  if (totalPages <= 1) {
    pagination.innerHTML = '';
    return;
  }

  const firstPage = Math.floor((state.page - 1) / PAGE_WINDOW) * PAGE_WINDOW + 1;
  const lastPage = Math.min(firstPage + PAGE_WINDOW - 1, totalPages);

  const pages = Array.from(
    { length: lastPage - firstPage + 1 },
    (_, index) => firstPage + index,
  )
    .map(
      (page) => `<button
        class="votd-page${page === state.page ? ' is-current' : ''}"
        type="button"
        data-page="${page}"
        aria-label="Page ${page}"
        ${page === state.page ? 'aria-current="page"' : ''}
      >${page}</button>`,
    )
    .join('');

  const prev =
    firstPage > 1
      ? `<button
          class="votd-page votd-page--arrow"
          type="button"
          data-page="${firstPage - 1}"
          aria-label="Previous pages"
        >
          <i data-lucide="chevron-left" aria-hidden="true"></i>
        </button>`
      : '';

  const next =
    lastPage < totalPages
      ? `<button
          class="votd-page votd-page--arrow"
          type="button"
          data-page="${lastPage + 1}"
          aria-label="Next pages"
        >
          <i data-lucide="chevron-right" aria-hidden="true"></i>
        </button>`
      : '';

  pagination.innerHTML = `
    ${prev}
    <div class="votd-pagination__pages">${pages}</div>
    ${next}`;

  refreshIcons();
}
/*------------------------------------------------------------------*\
  #CLIENT DASHBOARD BUILD
  The whole dashboard is rendered in the browser from the live n8n feed.
\*------------------------------------------------------------------*/

function sumBy(
  records: VotdRecord[],
  metric: (record: VotdRecord) => number | null,
): number {
  return records.reduce<number>((total, record) => total + (metric(record) ?? 0), 0);
}

function computeAggregates(records: VotdRecord[]) {
  const initialViews = sumBy(records, (record) => record.initialViews);
  const latestViews = sumBy(records, (record) => record.lastViews);
  const initialFavorites = sumBy(records, (record) => record.initialFavorites);
  const latestFavorites = sumBy(records, (record) => record.lastFavorites);
  const dates = records
    .map((record) => record.curatedAt)
    .filter(Boolean)
    .sort();

  return {
    totalVotds: records.length,
    totalCreators: new Set(
      records.map((record) => record.authorProfile || record.authorName),
    ).size,
    initialViews,
    latestViews,
    additionalViews: latestViews - initialViews,
    initialFavorites,
    latestFavorites,
    additionalFavorites: latestFavorites - initialFavorites,
    loveGrowth: sumBy(records, (record) => record.loveGrowth),
    insightfulGrowth: sumBy(records, (record) => record.insightfulGrowth),
    nominateGrowth: sumBy(records, (record) => record.nominateGrowth),
    sadGrowth: sumBy(records, (record) => record.sadGrowth),
    totalReactionGrowth: sumBy(records, (record) => record.totalReactionGrowth),
    earliestCuratedAt: dates[0] ?? '',
    latestCuratedAt: dates[dates.length - 1] ?? '',
  };
}

/** Favourites plus every Tableau reaction, at the last snapshot. */
function totalReactions(record: VotdRecord): number | null {
  const parts = [
    record.lastFavorites,
    record.lastLove,
    record.lastInsightful,
    record.lastNominate,
    record.lastSad,
  ];
  if (parts.every((value) => value === null)) return null;
  return parts.reduce<number>((total, value) => total + (value ?? 0), 0);
}

function latestRecord(records: VotdRecord[]): VotdRecord | null {
  return records.length > 0 ? [...records].sort(comparator('newest'))[0] : null;
}

/** The "Newest Inductee" card, fully client-rendered. */
function renderSpotlight(latest: VotdRecord): string {
  const profile = profileUrl(latest);
  const imageUrl = safeHttpUrl(latest.imageUrl || latest.thumbnailUrl) || FALLBACK_IMAGE;
  const vizUrl = safeHttpUrl(latest.vizUrl);
  const vizAction = vizUrl
    ? `<a
              class="votd-btn votd-btn--gold"
              href="${escapeHtml(vizUrl)}"
              target="_blank"
              rel="noopener noreferrer"
            >
              Explore Visualization
              <i data-lucide="external-link" aria-hidden="true"></i>
            </a>`
    : `<button class="votd-btn votd-btn--gold" type="button" disabled>
              Link unavailable
            </button>`;

  return `
    <div class="votd-spotlight__media">
      <img
        src="${escapeHtml(imageUrl)}"
        alt="Viz of the Day by ${escapeHtml(latest.authorName)}, curated ${formatLongDate(latest.curatedAt)}"
        width="800"
        height="450"
        loading="eager"
        fetchpriority="high"
        data-votd-img
      />
      <span class="votd-spotlight__badge">
        <i data-lucide="trophy" aria-hidden="true"></i>
        Viz of the Day
      </span>
    </div>

    <div class="votd-spotlight__content">
      <p class="votd-spotlight__date">Featured ${formatLongDate(latest.curatedAt)}</p>
      <h3 class="votd-spotlight__title">${escapeHtml(latest.title)}</h3>
      <p class="votd-spotlight__creator">${escapeHtml(latest.authorName)}</p>

      <div class="votd-spotlight__stats">
        <div class="votd-spotlight__stat">
          <span class="value">${formatNumber(latest.lastViews)}</span>
          <span class="label">Latest Views</span>
        </div>
        <div class="votd-spotlight__stat">
          <span class="value">${formatNumber(totalReactions(latest))}</span>
          <span class="label">Total Reactions</span>
        </div>
      </div>

      <div class="votd-spotlight__actions">
        ${vizAction}
        <a
          class="votd-btn votd-btn--outline"
          href="${escapeHtml(profile)}"
          target="_blank"
          rel="noopener noreferrer"
        >
          Creator Profile
          <i data-lucide="user-round" aria-hidden="true"></i>
        </a>
      </div>
    </div>`;
}

/** Top-three honoree cards for one engagement measure. */
function awardCardMarkup(metric: EngagementMetric, record: VotdRecord, index: number): string {
  const value = metric.value(record);
  const text = metric.signed ? formatSigned(value) : formatNumber(value);

  return `
    <article class="votd-award${index === 0 ? ' votd-award--leader' : ''}">
      <div class="votd-award__top">
        <span class="votd-award__num" aria-hidden="true">${String(index + 1).padStart(2, '0')}</span>
        <span class="votd-award__icon" aria-hidden="true">
          <i data-lucide="${metric.icon}"></i>
        </span>
      </div>
      <h4 class="votd-award__name">${escapeHtml(record.title)}</h4>
      <p class="votd-award__author">${escapeHtml(record.authorName)}</p>
      <p class="votd-award__metric">${text}</p>
      <p class="votd-award__context">VOTD &middot; ${formatLongDate(record.curatedAt)}</p>
    </article>`;
}

/** Fill the skeleton card slots of each Standout Achievements block. */
function renderAwards(records: VotdRecord[]): void {
  for (const metric of engagementMetrics) {
    if (metric.key === 'viewGrowth') continue;
    const slot = document.querySelector<HTMLElement>(`[data-award-metric="${metric.key}"]`);
    if (!slot) continue;
    slot.innerHTML = topEngagement(records, metric)
      .map((record, index) => awardCardMarkup(metric, record, index))
      .join('');
  }
}

function archiveGroups(records: VotdRecord[]) {
  const months = new Map<string, { key: string; label: string; count: number }>();
  const monthLabel = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    timeZone: 'UTC',
  });

  for (const record of records) {
    const [year, month] = record.curatedAt.split('-');
    if (!year || !month) continue;
    const key = `${year}-${month}`;
    const existing = months.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      months.set(key, {
        key,
        label: monthLabel.format(new Date(`${key}-01T00:00:00Z`)),
        count: 1,
      });
    }
  }

  const groups: Array<{
    year: string;
    count: number;
    months: Array<{ key: string; label: string; count: number }>;
  }> = [];

  for (const month of [...months.values()].sort((a, b) => b.key.localeCompare(a.key))) {
    const year = month.key.slice(0, 4);
    const bucket = groups.find((group) => group.year === year);
    if (bucket) {
      bucket.count += month.count;
      bucket.months.push(month);
    } else {
      groups.push({ year, count: month.count, months: [month] });
    }
  }

  return groups;
}

function growthRowMarkup(day: GrowthDay, axisEnd: number, isLatest: boolean): string {
  const percent = day.percent;
  const date = new Date(`${day.date}T00:00:00Z`);
  const weekday = weekdayFormatter.format(date).toUpperCase();
  const percentLabel = formatPercent(percent);
  const creators = day.creators.join(' · ');
  const countLabel = `${day.count} ${day.count === 1 ? 'VOTD' : 'VOTDs'}`;
  const ratio = (value: number | null) =>
    axisEnd > 0 && value !== null ? Math.min(Math.max(value / axisEnd, 0), 1) : 0;
  const startPct = ratio(day.initialViews) * 100;
  const endPct = ratio(day.lastViews) * 100;
  const left = Math.min(startPct, endPct);
  const width = Math.abs(endPct - startPct);
  const empty = percent === null ? ' is-empty' : '';
  const ariaLabel = `${formatLongDate(day.date)}, ${weekday}. ${countLabel}: ${creators}. ${formatNumber(
    day.initialViews,
  )} views when featured, ${formatNumber(day.lastViews)} latest, ${percentLabel} increase (${formatSigned(
    day.growth,
  )} views).`;

  return `
    <div
      class="votd-growth__row${isLatest ? ' is-latest' : ''}${empty}"
      data-growth-bar
      data-date="${day.date}"
      tabindex="0"
      role="group"
      aria-label="${escapeHtml(ariaLabel)}"
    >
      <div class="votd-growth__meta">
        <span class="votd-growth__date"><strong>${monthDayFormatter
          .format(date)
          .toUpperCase()}</strong><span>${weekday}</span></span>
        <span class="votd-growth__start">${formatNumber(day.initialViews)}</span>
      </div>
      <div class="votd-growth__track">
        <span class="votd-growth__line" style="left:${left.toFixed(
          3,
        )}%;width:${width.toFixed(3)}%"></span>
        <span class="votd-growth__dot votd-growth__dot--start" style="left:${startPct.toFixed(
          3,
        )}%"></span>
        ${
          percent === null
            ? ''
            : `<span class="votd-growth__dot votd-growth__dot--end" style="left:${endPct.toFixed(
                3,
              )}%"></span>
        <span class="votd-growth__dot-label" style="left:calc(${endPct.toFixed(
          3,
        )}% + 7px)">${formatNumber(day.lastViews)}</span>`
        }
      </div>
    </div>`;
}

const VISIBLE_ROWS = 14;

/** Fade + hint only while there is more timeline below the fold. */
function updateGrowthScrollCue() {
  const scroll = document.getElementById('votd-growth-scroll');
  const viewport = scroll?.closest<HTMLElement>('.votd-growth__viewport');
  if (!scroll || !viewport) return;

  const moreBelow = scroll.scrollHeight > scroll.clientHeight + 2;
  const atBottom = scroll.scrollTop + scroll.clientHeight >= scroll.scrollHeight - 2;
  const moreRight = scroll.scrollWidth > scroll.clientWidth + 2;
  const atRight = scroll.scrollLeft + scroll.clientWidth >= scroll.scrollWidth - 2;

  viewport.classList.toggle('is-end', !moreBelow || atBottom);
  viewport.classList.toggle('is-end-x', !moreRight || atRight);
}

function bindGrowthScrollCue() {
  const scroll = document.getElementById('votd-growth-scroll');
  if (!scroll || scroll.dataset.scrollBound === 'true') return;

  scroll.dataset.scrollBound = 'true';
  scroll.addEventListener('scroll', () => {
    hideGrowthTooltip();
    updateGrowthScrollCue();
  });
  window.addEventListener('resize', updateGrowthScrollCue, { passive: true });

  requestAnimationFrame(updateGrowthScrollCue);
}

function hideGrowthTooltip() {
  const tooltip = document.getElementById('votd-growth-tooltip');
  if (tooltip) tooltip.hidden = true;
}

function showGrowthTooltip(bar: HTMLElement) {
  const chart = document.getElementById('votd-growth-chart');
  const tooltip = document.getElementById('votd-growth-tooltip');
  if (!chart || !tooltip || !bar.dataset.date) return;

  const date = new Date(`${bar.dataset.date}T00:00:00Z`);
  const vizzes = growthTips.get(bar.dataset.date ?? '') ?? [];

  tooltip.innerHTML = `
    <strong>${escapeHtml(longDateFormatter.format(date))} &middot; ${escapeHtml(
      weekdayFormatter.format(date).toUpperCase(),
    )}</strong>
    ${vizzes
      .map(
        (viz) => `<div class="votd-bars__tip-viz">
          <p class="votd-bars__tip-name">${escapeHtml(viz.title)}</p>
          <p class="votd-bars__tip-author">${escapeHtml(viz.author)}</p>
          <span class="votd-bars__tip-rule" aria-hidden="true"></span>
          <div class="votd-bars__tip-row"><span>When featured</span><strong>${formatNumber(
            viz.initial,
          )}</strong></div>
          <div class="votd-bars__tip-row"><span>Latest views</span><strong>${formatNumber(
            viz.last,
          )}</strong></div>
          <div class="votd-bars__tip-row"><span>Views gained</span><strong>${formatSigned(
            viz.initial !== null && viz.last !== null ? viz.last - viz.initial : null,
          )}</strong></div>
        </div>`,
      )
      .join('')}`;

  const chartRect = chart.getBoundingClientRect();
  const barRect = bar.getBoundingClientRect();
  const left = Math.min(
    Math.max(barRect.left - chartRect.left + barRect.width / 2, 105),
    chartRect.width - 105,
  );
  const top = Math.max(barRect.top - chartRect.top - 10, 52);

  tooltip.style.left = `${left}px`;
  tooltip.style.top = `${top}px`;
  tooltip.hidden = false;
}

function bindGrowthChartInteractions() {
  const chart = document.getElementById('votd-growth-chart');
  if (!chart || chart.dataset.growthBound === 'true') return;

  chart.dataset.growthBound = 'true';

  chart.addEventListener('pointerover', (event) => {
    const bar = (event.target as Element).closest<HTMLElement>('[data-growth-bar]');
    if (bar) showGrowthTooltip(bar);
  });

  chart.addEventListener('pointerout', (event) => {
    const bar = (event.target as Element).closest<HTMLElement>('[data-growth-bar]');
    const related = event.relatedTarget as Node | null;
    if (bar && (!related || !bar.contains(related))) hideGrowthTooltip();
  });

  chart.addEventListener('focusin', (event) => {
    const bar = (event.target as Element).closest<HTMLElement>('[data-growth-bar]');
    if (bar) showGrowthTooltip(bar);
  });

  chart.addEventListener('focusout', () => hideGrowthTooltip());
}

type GrowthTip = {
  title: string;
  author: string;
  initial: number | null;
  last: number | null;
};

/** Per feature date, the vizzes shown in the timeline tooltip. */
const growthTips = new Map<string, GrowthTip[]>();

function renderGrowthChart() {
  const container = document.getElementById('votd-growth-chart');
  if (!container) return;

  growthTips.clear();
  for (const record of state.records) {
    if (!record.curatedAt) continue;
    const list = growthTips.get(record.curatedAt) ?? [];
    list.push({
      title: record.title,
      author: record.authorName,
      initial: record.initialViews,
      last: record.lastViews,
    });
    growthTips.set(record.curatedAt, list);
  }

  const days = buildGrowthTimeline(state.records);
  if (days.length === 0) {
    container.innerHTML =
      '<p class="votd-growth__empty">No view snapshots are available for this timeline.</p>';
    return;
  }

  const axisMax = days.reduce(
    (best, day) => Math.max(best, day.initialViews ?? 0, day.lastViews ?? 0),
    0,
  );
  const ticks = countTicks(axisMax);
  // The axis ends on the next round step above the data maximum (an evenly
  // spaced ladder: 16,786 → 17,000). Every position is mapped against that end
  // so ticks, grid lines and dumbbells share the same scale.
  const axisEnd = ticks[ticks.length - 1] ?? axisMax;
  const plotWidth = Math.max(560, Math.round(axisEnd * 0.12));

  const tickLabels = ticks
    .map((value) => {
      const isZero = value === 0;
      const position = axisEnd > 0 ? (value / axisEnd) * 100 : 0;
      return `<span class="votd-growth__tick${isZero ? ' is-zero' : ''}" style="left:${position.toFixed(3)}%">${formatNumber(value)}</span>`;
    })
    .join('');

  const gridLines = ticks
    .map(
      (value, index) =>
        `<span${index === 0 ? ' class="is-zero"' : ''} style="left:${(
          axisEnd > 0
            ? (value / axisEnd) * 100
            : 0
        ).toFixed(3)}%"></span>`,
    )
    .join('');

  // Newest feature first: the reader meets the latest honoree at the top.
  const rows = [...days]
    .reverse()
    .map((day, index) => growthRowMarkup(day, axisEnd, index === 0))
    .join('');

  container.innerHTML = `
    <div class="votd-growth__head">
      <div class="votd-growth__side">
        <div class="votd-growth__legend">
          <span><i class="votd-growth__key votd-growth__key--start"></i>When featured</span>
          <span><i class="votd-growth__key votd-growth__key--end"></i>Latest views</span>
        </div>
      </div>
    </div>

    <div class="votd-growth__viewport">
      <div
        class="votd-growth__scroll"
        id="votd-growth-scroll"
        tabindex="0"
        role="region"
        aria-label="Views when featured versus latest views for each VOTD feature date, ${Math.min(
          VISIBLE_ROWS,
          days.length,
        )} of ${days.length} rows visible. Scroll sideways for the full view range."
      >
        <div class="votd-growth__canvas" style="--db-plot:${plotWidth}px">
          <div class="votd-growth__axis-row">
            <div class="votd-growth__axis-meta"></div>
            <div class="votd-growth__axis-scale" aria-hidden="true">${tickLabels}</div>
          </div>
          <div class="votd-growth__rows">
            <div class="votd-growth__grid" aria-hidden="true">${gridLines}</div>
            ${rows}
          </div>
        </div>
      </div>
    </div>

    <div class="votd-growth__tooltip" id="votd-growth-tooltip" role="tooltip" hidden></div>
`;

  refreshIcons();
  bindGrowthChartInteractions();
  bindGrowthScrollCue();
  renderBars('votd-growth-bars', viewPoints(state.records), 'views');
  renderBars('votd-reaction-bars', reactionPoints(state.records), 'reactions');
}

/*------------------------------------------------------------------*\
  #CHANGE BAR CHARTS
  One bar per VOTD feature date, plus a live average line.
\*------------------------------------------------------------------*/

const BAR_WEEKDAYS = [
  { iso: 1, label: 'Mon' },
  { iso: 2, label: 'Tue' },
  { iso: 3, label: 'Wed' },
  { iso: 4, label: 'Thu' },
  { iso: 5, label: 'Fri' },
];

interface BarItem {
  title: string;
  author: string;
  rows: Array<{ label: string; value: string }>;
}

interface BarPoint {
  date: string;
  value: number;
  /** Per-viz breakdown, shown in the tooltip card. */
  items?: BarItem[];
}

/** Selected weekdays per chart, keyed by container id. */
const barFilters = new Map<string, Set<number>>();

function weekdayOf(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

function groupPoints(
  records: VotdRecord[],
  read: (record: VotdRecord) => { value: number; rows: BarItem['rows'] } | null,
): BarPoint[] {
  const days = new Map<string, { value: number; items: BarItem[] }>();
  for (const record of records) {
    if (!record.curatedAt) continue;
    const detail = read(record);
    if (!detail) continue;
    const entry = days.get(record.curatedAt) ?? { value: 0, items: [] };
    entry.value += detail.value;
    entry.items.push({
      title: record.title,
      author: record.authorName,
      rows: detail.rows,
    });
    days.set(record.curatedAt, entry);
  }
  return [...days]
    .map(([date, { value, items }]) => ({ date, value, items }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

function viewPoints(records: VotdRecord[]): BarPoint[] {
  return groupPoints(records, (record) => {
    const { initialViews, lastViews } = record;
    if (initialViews === null || lastViews === null) return null;
    const growth = lastViews - initialViews;
    return {
      value: growth,
      rows: [
        { label: 'When featured', value: formatNumber(initialViews) },
        { label: 'Latest views', value: formatNumber(lastViews) },
      ],
    };
  });
}

function reactionPoints(records: VotdRecord[]): BarPoint[] {
  return groupPoints(records, (record) =>
    record.totalReactionGrowth === null
      ? null
      : {
          value: record.totalReactionGrowth,
          rows: [
            { label: 'Love', value: formatSigned(record.loveGrowth) },
            { label: 'Insightful', value: formatSigned(record.insightfulGrowth) },
            { label: 'Nominate', value: formatSigned(record.nominateGrowth) },
            { label: 'Sad', value: formatSigned(record.sadGrowth) },
          ],
        },
  );
}

/** The floating card shown on hover/focus over a bar. */
function barTipMarkup(day: BarPoint, unit: string): string {
  const items =
    day.items
      ?.map(
        (item) => `<div class="votd-bars__tip-viz">
          <p class="votd-bars__tip-name">${escapeHtml(item.title)}</p>
          <p class="votd-bars__tip-author">${escapeHtml(item.author)}</p>
          <span class="votd-bars__tip-rule" aria-hidden="true"></span>
          ${item.rows
            .map(
              (row) =>
                `<div class="votd-bars__tip-row"><span>${row.label}</span><strong>${row.value}</strong></div>`,
            )
            .join('')}
        </div>`,
      )
      .join('') ?? '';

  return `<p class="votd-bars__tip-date">${formatLongDate(day.date)}</p>
    <p class="votd-bars__tip-total">${formatSigned(day.value)} ${unit}</p>
    ${items}`;
}

function renderBars(containerId: string, points: BarPoint[], unit: string): void {
  const container = document.getElementById(containerId);
  if (!container) return;

  let selected = barFilters.get(containerId);
  if (!selected) {
    selected = new Set<number>();
    barFilters.set(containerId, selected);
  }

  const days = selected.size === 0 ? points : points.filter((day) => selected.has(weekdayOf(day.date)));
  const ticks = countTicks(Math.max(1, ...days.map((day) => day.value)), 3);
  const axisEnd = ticks[ticks.length - 1] ?? 1;
  const average = days.length
    ? days.reduce((total, day) => total + day.value, 0) / days.length
    : 0;
  const pct = (value: number) => Math.max(0, (value / axisEnd) * 100);

  const pills = BAR_WEEKDAYS.map(
    ({ iso, label }) => `<button
        class="votd-bars__pill${selected.has(iso) ? ' is-active' : ''}"
        type="button"
        data-bar-weekday="${iso}"
        aria-pressed="${selected.has(iso)}"
      >${label}</button>`,
  ).join('');

  const axis = ticks
    .map(
      (value) =>
        `<span style="bottom:${pct(value).toFixed(2)}%">${formatNumber(value)}</span>`,
    )
    .join('');

  const grid = ticks
    .map(
      (value) =>
        `<span class="votd-bars__grid-line" style="bottom:${pct(value).toFixed(2)}%"></span>`,
    )
    .join('');

  const cols = days
    .map(
      (day, index) => `<div
        class="votd-bars__col"
        data-bar-index="${index}"
        tabindex="0"
        aria-label="${escapeHtml(`${formatLongDate(day.date)}: ${formatSigned(day.value)} ${unit}`)}"
      ><span class="votd-bars__bar" style="height:${pct(day.value).toFixed(2)}%"></span></div>`,
    )
    .join('');

  const labels = days
    .map((day) => {
      const date = new Date(`${day.date}T00:00:00Z`);
      return `<span class="votd-bars__x"><strong>${monthDayFormatter
        .format(date)
        .toUpperCase()}</strong><span>${weekdayFormatter
        .format(date)
        .toUpperCase()}</span></span>`;
    })
    .join('');

  container.innerHTML = `
    <div class="votd-bars__head">
      <div class="votd-bars__pills" role="group" aria-label="Filter by weekday">${pills}</div>
    </div>
    <div class="votd-bars__tip" data-bars-tip role="tooltip" hidden></div>
    ${
      days.length === 0
        ? `<p class="votd-bars__empty">No ${unit} were recorded on the selected weekdays.</p>`
        : `<div class="votd-bars__plot">
            <div class="votd-bars__axis" aria-hidden="true">${axis}</div>
            <div class="votd-bars__scroll">
              <div class="votd-bars__canvas">
                <div class="votd-bars__area">
                  <div class="votd-bars__grid" aria-hidden="true">${grid}</div>
                  <div class="votd-bars__avg" style="bottom:${pct(average).toFixed(2)}%">
                    <span>Average ${formatNumber(Math.round(average))}</span>
                  </div>
                  <div class="votd-bars__cols">${cols}</div>
                </div>
                <div class="votd-bars__xrow">${labels}</div>
              </div>
            </div>
          </div>`
    }`;

  const tip = container.querySelector<HTMLElement>('[data-bars-tip]');
  container.querySelectorAll<HTMLElement>('[data-bar-index]').forEach((col) => {
    const show = () => {
      if (!tip) return;
      const day = days[Number(col.dataset.barIndex)];
      if (!day) return;
      tip.innerHTML = barTipMarkup(day, unit);
      tip.hidden = false;

      const bounds = container.getBoundingClientRect();
      const colBounds = col.getBoundingClientRect();
      const barBounds = (col.firstElementChild ?? col).getBoundingClientRect();
      const card = tip.getBoundingClientRect();
      const left = colBounds.left - bounds.left + colBounds.width / 2;
      // Always above the bar; the card may float over the chart padding.
      tip.style.left = `${Math.round(
        Math.max(card.width / 2 + 8, Math.min(left, bounds.width - card.width / 2 - 8)),
      )}px`;
      tip.style.top = `${Math.round(barBounds.top - bounds.top - 10)}px`;
      tip.style.transform = 'translate(-50%, -100%)';
    };
    const hide = () => {
      if (tip) tip.hidden = true;
    };
    col.addEventListener('pointerenter', show);
    col.addEventListener('pointerleave', hide);
    col.addEventListener('focus', show);
    col.addEventListener('blur', hide);
  });

  container.querySelectorAll<HTMLButtonElement>('[data-bar-weekday]').forEach((button) => {
    button.addEventListener('click', () => {
      const iso = Number(button.dataset.barWeekday);
      if (selected.has(iso)) selected.delete(iso);
      else selected.add(iso);
      renderBars(containerId, points, unit);
    });
  });
}

function applyDataset(records: VotdRecord[]) {
  if (records.length === 0) return;

  const aggregates = computeAggregates(records);
  const latest = latestRecord(records);

  const spotlight = document.querySelector<HTMLElement>('.votd-spotlight');
  if (spotlight && latest) {
    spotlight.setAttribute('aria-busy', 'false');
    spotlight.innerHTML = renderSpotlight(latest);
    refreshIcons();
    attachImageFallbacks(spotlight);
  }

  renderAwards(records);
  renderGrowthChart();

  const archiveCount = document.getElementById('votd-archive-count');
  if (archiveCount) archiveCount.textContent = `${records.length} Honorees Preserved`;

  const setMeta = (key: string, value: string) => {
    const element = document.querySelector(`[data-archive-meta="${key}"]`);
    if (element) element.textContent = value;
  };
  setMeta(
    'window',
    aggregates.earliestCuratedAt && aggregates.latestCuratedAt
      ? `${formatDate(aggregates.earliestCuratedAt)} – ${formatDate(aggregates.latestCuratedAt)}`
      : '—',
  );
  setMeta('creators', formatNumber(aggregates.totalCreators));
  setMeta('vizzes', formatNumber(aggregates.totalVotds));

  const archiveYears = document.querySelector('.votd-archive__years');
  if (archiveYears) {
    const groups = archiveGroups(records);
    archiveYears.innerHTML =
      groups
        .map(
          (group) => `
        <div class="votd-archive__year-group">
          <div class="votd-archive__year-head">
            <h3 class="votd-archive__year">${group.year}</h3>
            <span class="votd-archive__year-count">${group.count} ${
              group.count === 1 ? 'feature' : 'features'
            }</span>
          </div>
          <div class="votd-archive__months" role="group" aria-label="Filter honorees from ${group.year}">
            ${group.months
              .map(
                (month) => `
              <button class="votd-month" type="button" data-month="${month.key}" data-month-label="${month.label} ${group.year}" aria-pressed="false">
                ${month.label}
                <span class="votd-month__count">${month.count}</span>
              </button>`,
              )
              .join('')}
          </div>
        </div>`,
        )
        .join('');
  }
}

/*------------------------------------------------------------------*\
  #INTERACTIONS
\*------------------------------------------------------------------*/

function bindSearch() {
  if (!searchInput) return;

  let timer: number | undefined;

  searchInput.addEventListener('input', () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      state.query = searchInput.value;
      resetSelection();
      updateSearchClear();
      render();
    }, 140);
  });

  searchClear?.addEventListener('click', () => {
    searchInput.value = '';
    state.query = '';
    resetSelection();
    updateSearchClear();
    render();
    searchInput.focus();
  });
}

function bindSorting() {
  sortSelect?.addEventListener('change', () => {
    state.sort = (sortSelect.value as SortKey) || 'newest';
    resetSelection();
    render();
  });
}

function setMonth(month: string | null, label: string) {
  state.month = month;
  state.monthLabel = label;
  resetSelection();
  updateMonthUi();
  render();

  if (month) {
    document.getElementById('collection')?.scrollIntoView({
      behavior: reduceMotion.matches ? 'auto' : 'smooth',
      block: 'start',
    });
  }
}

function bindArchiveMonths() {
  // Delegated: applyDataset() rebuilds the month buttons after the feed loads.
  document
    .querySelector('.votd-archive__years')
    ?.addEventListener('click', (event) => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>(
        '[data-month]',
      );
      if (!button) return;
      const month = button.dataset.month ?? null;
      const label = button.dataset.monthLabel ?? '';
      if (!month) return;
      setMonth(state.month === month ? null : month, label);
    });

  monthClear?.addEventListener('click', () => setMonth(null, ''));
}

function bindPagination() {
  pagination?.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('[data-page]');
    if (!button || button.disabled) return;

    const page = Number(button.dataset.page);
    if (!Number.isFinite(page) || page === state.page) return;

    state.page = page;
    render();

    const section = document.getElementById('collection');
    if (section) {
      const top = section.getBoundingClientRect().top + window.scrollY - 90;
      window.scrollTo({ top, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    }
  });
}

function bindReset() {
  resetButton?.addEventListener('click', () => {
    state.query = '';
    state.sort = 'newest';
    state.month = null;
    state.monthLabel = '';
    resetSelection();
    if (searchInput) searchInput.value = '';
    if (sortSelect) sortSelect.value = 'newest';
    updateSearchClear();
    updateMonthUi();
    render();
  });
}

function bindAchievements() {
  grid?.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    const button = target.closest<HTMLButtonElement>('[data-achievements]');
    if (!button) return;

    const panelId = button.getAttribute('aria-controls');
    if (!panelId) return;
    const panel = document.getElementById(panelId);
    if (!panel) return;

    const isOpen = button.getAttribute('aria-expanded') === 'true';
    button.setAttribute('aria-expanded', isOpen ? 'false' : 'true');
    panel.dataset.open = isOpen ? 'false' : 'true';

    if (!isOpen) {
      // Let the expansion finish before checking whether it is off-screen.
      window.setTimeout(() => {
        const rect = panel.getBoundingClientRect();
        if (rect.bottom > window.innerHeight) {
          panel.scrollIntoView({
            behavior: reduceMotion.matches ? 'auto' : 'smooth',
            block: 'nearest',
          });
        }
      }, 80);
    }
  });
}

/*------------------------------------------------------------------*\
  #MOTION
\*------------------------------------------------------------------*/

function revealOnScroll() {
  const elements = Array.from(
    document.querySelectorAll<HTMLElement>('.votd-reveal'),
  );
  if (elements.length === 0) return;

  if (reduceMotion.matches || !('IntersectionObserver' in window)) {
    elements.forEach((element) => element.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    },
    { threshold: 0.1, rootMargin: '0px 0px -40px 0px' },
  );

  elements.forEach((element) => observer.observe(element));
}

/*------------------------------------------------------------------*\
  #BOOT
\*------------------------------------------------------------------*/

async function boot() {
  refreshIcons();
  revealOnScroll();
  attachImageFallbacks(document);

  if (!bound) {
    bindSearch();
    bindSorting();
    bindArchiveMonths();
    bindPagination();
    bindReset();
    bindAchievements();
    bound = true;
  }

  if (!FEED_URL) {
    renderFeedError('not-configured');
    return;
  }

  try {
    const records = await loadFeed();
    if (records.length === 0) {
      renderFeedError('unavailable');
      return;
    }

    state.records = records;
    hideFeedError();
    applyDataset(records);

    updateSearchClear();
    updateMonthUi();
    render();
    renderGrowthChart();

    document.documentElement.dataset.votdReady = 'true';
  } catch (error) {
    console.warn('[VOTD] Live feed unavailable; retry from the banner.', error);
    renderFeedError('unavailable');
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  void boot();
}
