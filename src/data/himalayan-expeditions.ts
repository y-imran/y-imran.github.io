import data from './himalayan-expeditions.json';

export interface HimalayanTotals {
  expeditions: number;
  peaks: number;
  peaksWithExpeditions: number;
  unclimbedPeaks: number;
  firstAscents: number;
  members: number;
  hired: number;
  memberDeaths: number;
  hiredDeaths: number;
  memberInjuries: number;
  successfulExpeditions: number;
  successMain: number;
  successSub: number;
  failedExpeditions: number;
  oxygenExpeditions: number;
  summitSuccessRate: number;
  oxygenSuccessRate: number;
  noOxygenSuccessRate: number;
  deathRatePer1000: number;
}

export interface HimalayanMeta {
  title: string;
  years: { min: number; max: number };
  seasons: string[];
  totals: HimalayanTotals;
}

export interface HimalayanData {
  meta: HimalayanMeta;
  outcomes: {
    groups: { id: string; label: string; count: number }[];
    reasons: { label: string; count: number; group: string }[];
  };
  years: {
    year: number;
    expeditions: number;
    success: number;
    successMain: number;
    successSub: number;
    failures: number;
    oxygenExpeditions: number;
    members: number;
    memberDeaths: number;
    hired: number;
    hiredDeaths: number;
    firstAscents: number;
    peaks: number;
    successRate: number;
  }[];
  yearSeason: {
    year: number;
    season: string;
    expeditions: number;
    success: number;
    failures: number;
    oxygenExpeditions: number;
    members: number;
    memberDeaths: number;
    hired: number;
    hiredDeaths: number;
    successRate: number;
  }[];
  seasons: {
    season: string;
    expeditions: number;
    success: number;
    successMain: number;
    successSub: number;
    failures: number;
    oxygenExpeditions: number;
    members: number;
    memberDeaths: number;
    hired: number;
    hiredDeaths: number;
    successRate: number;
    deathRatePer1000: number;
  }[];
  peaks: {
    id: string;
    name: string;
    alternativeName: string | null;
    height: number | null;
    status: string | null;
    firstAscentYear: number | null;
    firstAscentCountry: string | null;
    firstAscentExpeditionId: string | null;
    expeditions: number;
    success: number;
    successMain: number;
    successSub: number;
    failures: number;
    oxygenExpeditions: number;
    members: number;
    memberDeaths: number;
    hired: number;
    hiredDeaths: number;
    firstYear: number | null;
    lastYear: number | null;
    seasons: Record<string, number>;
    outcomes: Record<string, number>;
    successRate: number;
    deathRatePer1000: number;
    unclimbed: boolean;
  }[];
  people: {
    total: number;
    hired: number;
    successful: number;
    died: number;
    injured: number;
    oxygenUsed: number;
    successRate: number;
    deathRatePer1000: number;
    roleGroups: {
      id: string;
      label: string;
      count: number;
      success: number;
      deaths: number;
      injured: number;
      successRate: number;
      deathRatePer1000: number;
    }[];
    roles: { label: string; count: number }[];
    rolesOther: number;
    citizenships: { label: string; count: number }[];
    citizenshipsOther: number;
    sex: { label: string; count: number }[];
    ageBands: { id: string; label: string; count: number }[];
  };
  risk: {
    deathCauses: { label: string; count: number }[];
    injuryTypes: { label: string; count: number }[];
    deathHeights: { id: string; label: string; count: number }[];
  };
  expeditionIndex: {
    columns: string[];
    seasonCodes: string[];
    outcomeCodes: string[];
    rows: (string | number | null)[][];
  };
  filterIndex: {
    columns: string[];
    peakIds: string[];
    rows: number[][];
  };
}

export const himalayan = data as unknown as HimalayanData;

export const formatNumber = (value: number): string => new Intl.NumberFormat('en-US').format(value);

export const formatPercent = (value: number, digits = 1): string =>
  `${value.toFixed(digits)}%`;

export default himalayan;
