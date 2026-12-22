/**
 * VOTD title humanisation.
 *
 * A pure, browser-safe module (no `node:fs`, no side effects) so both the
 * build-time data layer (`src/data/votd.ts`) and the client script
 * (`src/scripts/votd-hall-of-fame.ts`) can derive the same human-readable
 * titles from workbook slugs — including records arriving live from the
 * n8n feed.
 */

/** Human-readable fixes for slugs the generic rules cannot recover. */
export const TITLE_OVERRIDES: Record<string, string> = {
  ImDreamingofaSnowyChristmas: "I'm Dreaming of a Snowy Christmas",
  'SalesvsProfitSuperstoreReport2023-2025':
    'Sales vs Profit Superstore Report 2023-2025',
  TheBattleatBigs2026MakeoverMonday: 'The Battle at Bigs 2026 Makeover Monday',
};

/** Common contractions that lose their apostrophe when squashed into a slug. */
const TITLE_WORDS: Record<string, string> = {
  Im: "I'm",
  Ive: "I've",
  ImNot: "I'm not",
  Dont: "Don't",
  Cant: "Can't",
  Wont: "Won't",
  Isnt: "Isn't",
  Arent: "Aren't",
  Didnt: "Didn't",
  Doesnt: "Doesn't",
  Youre: "You're",
  Thats: "That's",
  Whats: "What's",
  Whos: "Who's",
  Theres: "There's",
};

/**
 * Turn a workbook slug into a readable title.
 *
 * `LegoVoronoi` → `Lego Voronoi`, `B2VB-W18US…` → `B2VB W18 US …`,
 * `Report2023-2025` keeps its year range, hashtag tokens are dropped, and
 * known special cases (see `TITLE_OVERRIDES`) win over the generic rules.
 */
export function humanizeSlug(slug: string): string {
  const override = TITLE_OVERRIDES[slug.trim()];
  if (override) return override;

  const range = '\u0001';
  const clean = slug.trim();
  // Drop whitespace-delimited hashtag tokens ("My Viz #MakeoverMonday"), then
  // treat any remaining "#" glued inside a slug as a word break.
  const withoutTags = /\s/.test(clean)
    ? clean.replace(/(^|\s)#\S+/g, ' ')
    : clean;
  const spaced = withoutTags
    .replace(/#/g, ' ')
    // Keep year ranges such as 2023-2025 together through the next steps.
    .replace(/(\d{4})-(\d{4})/g, `$1${range}$2`)
    .replace(/[_\-]+/g, ' ')
    // "SalesvsProfit" → "Sales vs Profit".
    .replace(/([a-z])vs([A-Z])/g, '$1 vs $2')
    // "PointsbyDriverandRace" → "Points by Driver and Race": split glued
    // stop words when they sit between lowercase and uppercase runs. Runs
    // before the camel-case split, while the capital after them still exists.
    .replace(/([a-z]{3})(and|by|with|for|the|of|from)(?=[A-Z])/g, '$1 $2 ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    // "Hour48Four" → "Hour 48 Four", but leave short codes such as "B2VB" whole.
    .replace(/([a-z])(\d+)([A-Z])/g, '$1 $2 $3')
    .replace(/(\d{2,})([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    // "Hour48" → "Hour 48"; "W46" stays as it is.
    .replace(/([a-z]{2})(\d)/g, '$1 $2')
    .replace(new RegExp(range, 'g'), '-')
    .replace(/\s+/g, ' ')
    .trim();

  const titled = spaced
    .split(' ')
    .map((word) => TITLE_WORDS[word] ?? word)
    .join(' ');

  if (!titled) return '';
  return titled.charAt(0).toUpperCase() + titled.slice(1);
}
