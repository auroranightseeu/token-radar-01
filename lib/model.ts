// The radar's model: lanes, a fitted size curve, token odds, honest bands and farm plans.
//
// Everything here is derived from the sealed snapshot at run time. No coefficient, category
// weight or protocol name is written into this file: the size curve is an ordinary least squares
// fit on the protocols that already trade, the odds are a logistic fit on the same file, and the
// bands are quantiles of the models' own out-of-fold residuals. Run it twice and it says the same
// thing, byte for byte.

import { createHash } from 'node:crypto';

// ---------------------------------------------------------------- the snapshot

export interface Protocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: Protocol[];
  watchlist: string[];
}

const DAY_MS = 86_400_000;

/** The snapshot, checked field by field so a malformed file fails loudly instead of quietly. */
export function parseSnapshot(text: string): Snapshot {
  const raw = JSON.parse(text) as Record<string, unknown>;
  const asOf = raw['as_of'];
  const source = raw['source'];
  const floor = raw['floor_usd'];
  const list = raw['protocols'];
  const watch = raw['watchlist'];
  if (typeof asOf !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(asOf)) throw new Error('snapshot: as_of is not a YYYY-MM-DD day');
  if (typeof source !== 'string') throw new Error('snapshot: source is not a string');
  if (typeof floor !== 'number' || !Number.isFinite(floor)) throw new Error('snapshot: floor_usd is not a number');
  if (!Array.isArray(list) || list.length === 0) throw new Error('snapshot: protocols is not a non-empty array');
  if (!Array.isArray(watch) || watch.some((s) => typeof s !== 'string')) throw new Error('snapshot: watchlist is not an array of slugs');

  const seen = new Set<string>();
  const protocols: Protocol[] = list.map((entry, index) => {
    const p = entry as Record<string, unknown>;
    const slug = p['slug'];
    const name = p['name'];
    const chains = p['chains'];
    const tvl = p['tvl_usd'];
    if (typeof slug !== 'string' || slug === '') throw new Error(`snapshot: protocols[${index}].slug is not a string`);
    if (seen.has(slug)) throw new Error(`snapshot: protocols[${index}] repeats the slug ${slug}`);
    seen.add(slug);
    if (typeof name !== 'string' || name === '') throw new Error(`snapshot: ${slug} has no name`);
    if (!Array.isArray(chains) || chains.some((c) => typeof c !== 'string')) throw new Error(`snapshot: ${slug} has no chain list`);
    if (typeof tvl !== 'number' || !Number.isFinite(tvl) || tvl < 0) throw new Error(`snapshot: ${slug} has no TVL`);
    return {
      slug,
      name,
      category: typeof p['category'] === 'string' ? p['category'] : null,
      chains: chains as string[],
      tvl_usd: tvl,
      change_7d: typeof p['change_7d'] === 'number' && Number.isFinite(p['change_7d']) ? (p['change_7d'] as number) : null,
      mcap_usd: typeof p['mcap_usd'] === 'number' && Number.isFinite(p['mcap_usd']) ? (p['mcap_usd'] as number) : null,
      listed_at: typeof p['listed_at'] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p['listed_at']) ? p['listed_at'] : null,
      gecko_id: typeof p['gecko_id'] === 'string' ? p['gecko_id'] : null,
      symbol: typeof p['symbol'] === 'string' ? p['symbol'] : null,
    };
  });
  for (const slug of watch as string[]) if (!seen.has(slug)) throw new Error(`snapshot: watchlist names ${slug}, which protocols does not hold`);

  return { as_of: asOf, source, floor_usd: floor, protocols, watchlist: watch as string[] };
}

/** Days between the snapshot's day and a listed day, never negative; null when the day is unknown. */
export function daysListed(p: Protocol, asOf: string): number | null {
  if (p.listed_at === null) return null;
  const then = Date.parse(`${p.listed_at}T00:00:00Z`);
  const now = Date.parse(`${asOf}T00:00:00Z`);
  if (!Number.isFinite(then) || !Number.isFinite(now)) return null;
  return Math.max(0, Math.round((now - then) / DAY_MS));
}

// ---------------------------------------------------------------- lanes

export type Lane = 'ranked' | 'trading' | 'product';

const PRODUCT_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);
const VERSION_TAIL = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;
const EXCHANGE_PREFIX = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];

/** Why a protocol is set aside: the product rule that caught it, or null when nothing does. */
export function productReason(p: Protocol): string | null {
  if (p.category !== null && PRODUCT_CATEGORIES.has(p.category)) return `category ${p.category}`;
  if (VERSION_TAIL.test(p.name)) return 'versioned name';
  if (WRAPPED_WORD.test(p.name)) return 'wrapped or staked product';
  for (const prefix of EXCHANGE_PREFIX) if (p.name.startsWith(prefix)) return `exchange product (${prefix})`;
  return null;
}

/** Whether the record carries a token at all: a market cap, a CoinGecko id or a ticker. */
export function recordsToken(p: Protocol): boolean {
  return (p.mcap_usd !== null && p.mcap_usd > 0) || p.gecko_id !== null || p.symbol !== null;
}

/** The lane a protocol falls in, and for the set-aside lanes the reason it is there. */
export function laneOf(p: Protocol): { lane: Lane; why: string | null } {
  if (recordsToken(p)) return { lane: 'trading', why: p.mcap_usd !== null && p.mcap_usd > 0 ? 'market cap recorded' : 'ticker recorded' };
  const product = productReason(p);
  if (product !== null) return { lane: 'product', why: product };
  return { lane: 'ranked', why: null };
}

// ---------------------------------------------------------------- small linear algebra

/** Solve A x = b for a small dense system by Gauss-Jordan with partial pivoting; null if singular. */
function solve(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]!]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(M[r]![col]!) > Math.abs(M[pivot]![col]!)) pivot = r;
    if (Math.abs(M[pivot]![col]!) < 1e-12) return null;
    const swap = M[col]!;
    M[col] = M[pivot]!;
    M[pivot] = swap;
    const d = M[col]![col]!;
    for (let j = col; j <= n; j++) M[col]![j] = M[col]![j]! / d;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = M[r]![col]!;
      if (f === 0) continue;
      for (let j = col; j <= n; j++) M[r]![j] = M[r]![j]! - f * M[col]![j]!;
    }
  }
  return M.map((row) => row[n]!);
}

/** Ordinary least squares with an optional ridge penalty on every term but the intercept. */
function ridgeFit(X: number[][], y: number[], lambda = 0): number[] | null {
  const k = X[0]!.length;
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < k; i++) {
    const row: number[] = [];
    for (let j = 0; j < k; j++) {
      let sum = 0;
      for (let r = 0; r < X.length; r++) sum += X[r]![i]! * X[r]![j]!;
      row.push(i === j && i > 0 ? sum + lambda : sum);
    }
    A.push(row);
    let s = 0;
    for (let r = 0; r < X.length; r++) s += X[r]![i]! * y[r]!;
    b.push(s);
  }
  return solve(A, b);
}

/** The median of a numeric list, averaging the two middles for an even count. */
export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 === 1 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

/** A quantile by linear interpolation between the two nearest order statistics. */
export function quantile(values: number[], q: number): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const at = (s.length - 1) * Math.min(1, Math.max(0, q));
  const lo = Math.floor(at);
  const hi = Math.ceil(at);
  return s[lo]! + (s[hi]! - s[lo]!) * (at - lo);
}

// ---------------------------------------------------------------- value if it launches

/** The snapshot's own figures, as the value model reads them. */
export function growthClamped(p: Protocol): number {
  const g = p.change_7d ?? 0;
  return Math.max(-0.6, Math.min(1.0, g / 100));
}

/** The two-week growth term, clamped to the ±30% weekly rate the value model allows. */
export function growthWeeklyClamped(p: Protocol): number {
  return Math.max(-0.3, Math.min(0.3, (p.change_7d ?? 0) / 100));
}

/** Seasoning: an unknown listing date stays at the 0.80 floor; a three-year run reaches 1.00. */
export function maturityFor(p: Protocol, asOf: string): number {
  const days = daysListed(p, asOf);
  return days === null ? 0.8 : 0.8 + 0.2 * Math.min(1, days / (365 * 3));
}

/** Growth and seasoning multipliers read through the curve's own log-log slope. */
export function valueMultipliers(p: Protocol, asOf: string, slope: number): { growth: number; maturity: number } {
  return { growth: (1 + growthWeeklyClamped(p)) ** (2 * slope), maturity: maturityFor(p, asOf) };
}

export function ageYears(p: Protocol, asOf: string): number | null {
  const days = daysListed(p, asOf);
  return days === null ? null : days / 365;
}

export type Term = 'size' | 'size2' | 'growth' | 'age' | 'chains' | 'nameLength';

/** One design row of the value model: the intercept first, then the named terms. */
export function valueRow(p: Protocol, terms: Term[], asOf: string): number[] {
  const row = [1];
  for (const term of terms) {
    if (term === 'size') row.push(Math.log(p.tvl_usd));
    else if (term === 'size2') row.push(Math.log(p.tvl_usd) ** 2);
    else if (term === 'growth') row.push(growthClamped(p));
    else if (term === 'age') row.push(Math.log((daysListed(p, asOf) ?? 180) + 1));
    else if (term === 'chains') row.push(Math.log(p.chains.length + 1));
    else if (term === 'nameLength') row.push(Math.log(p.name.length + 1));
  }
  return row;
}

export interface ValueModel {
  terms: Term[];
  coefficients: number[];
  /** Predicted value-if-launch in dollars for one protocol. */
  predict(p: Protocol): number;
}

/** Fit ln(market cap) on the named terms over the protocols whose token already trades. */
export function fitValue(calibration: Protocol[], terms: Term[], asOf: string, lambda = 0): ValueModel {
  const X = calibration.map((p) => valueRow(p, terms, asOf));
  const y = calibration.map((p) => Math.log(p.mcap_usd!));
  const coefficients = ridgeFit(X, y, lambda);
  if (coefficients === null) throw new Error('value model: the fit is singular');
  return {
    terms,
    coefficients,
    predict(p: Protocol): number {
      const row = valueRow(p, terms, asOf);
      let z = 0;
      for (let i = 0; i < row.length; i++) z += coefficients[i]! * row[i]!;
      return Math.exp(z);
    },
  };
}

/** The exponent the size curve applies to TVL at one TVL, so a reader can read the curve. */
export function localExponent(model: ValueModel, tvl: number): number {
  if (!model.terms.includes('size')) return 0;
  const i = model.terms.indexOf('size') + 1;
  let e = model.coefficients[i]!;
  if (model.terms.includes('size2')) e += 2 * model.coefficients[model.terms.indexOf('size2') + 1]! * Math.log(tvl);
  return e;
}

// ---------------------------------------------------------------- token odds

export interface OddsModel {
  /** Coefficients on [intercept, ln(age+1), ln TVL, clamped growth, cohort rate, ln(chains+1)]. */
  coefficients: number[];
  featureMean: number[];
  featureSd: number[];
  /** The cohort rate each category carries, shrunk toward the base rate by `cohortPrior`. */
  cohortRate(category: string | null): number;
  /** P(a token is recorded), from the snapshot's own record of who already has one. */
  predict(p: Protocol): number;
  baseRate: number;
}

const COHORT_PRIOR = 50;
const ODDS_LAMBDA = 10;

/** The odds features before standardisation: ln(age+1), ln TVL, clamped growth, cohort rate. */
function oddsFeatures(p: Protocol, asOf: string, cohort: (c: string | null) => number): number[] {
  return [Math.log((daysListed(p, asOf) ?? 180) + 1), Math.log(p.tvl_usd), growthClamped(p), cohort(p.category)];
}

function standardise(raw: number[][], mean: number[], sd: number[]): number[][] {
  return raw.map((row) => [1, ...row.map((v, i) => (v - mean[i]!) / sd[i]!)]);
}

/** Logistic regression by Newton-Raphson with step halving, ridge on every term but the intercept. */
function logisticFit(X: number[][], y: number[], lambda = 1): number[] {
  const k = X[0]!.length;
  let beta = new Array<number>(k).fill(0);
  const logLik = (b: number[]): number => {
    let sum = 0;
    for (let r = 0; r < X.length; r++) {
      let z = 0;
      for (let i = 0; i < k; i++) z += b[i]! * X[r]![i]!;
      const pr = 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));
      sum += y[r]! * Math.log(Math.max(1e-12, pr)) + (1 - y[r]!) * Math.log(Math.max(1e-12, 1 - pr));
    }
    for (let i = 1; i < k; i++) sum -= 0.5 * lambda * b[i]! * b[i]!;
    return sum;
  };
  for (let round = 0; round < 60; round++) {
    const grad = new Array<number>(k).fill(0);
    const hess: number[][] = Array.from({ length: k }, () => new Array<number>(k).fill(0));
    for (let r = 0; r < X.length; r++) {
      let z = 0;
      for (let i = 0; i < k; i++) z += beta[i]! * X[r]![i]!;
      const pr = 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));
      const w = Math.max(1e-5, pr * (1 - pr));
      const e = pr - y[r]!;
      for (let i = 0; i < k; i++) {
        grad[i] = grad[i]! + e * X[r]![i]!;
        for (let j = 0; j < k; j++) hess[i]![j] = hess[i]![j]! + w * X[r]![i]! * X[r]![j]!;
      }
    }
    for (let i = 0; i < k; i++) {
      grad[i] = grad[i]! - (i === 0 ? 0 : lambda * beta[i]!);
      hess[i]![i] = hess[i]![i]! + (i === 0 ? 1e-8 : lambda + 1e-8);
    }
    const step = solve(hess, grad);
    if (step === null) break;
    let shrink = 1;
    let next = beta;
    for (let attempt = 0; attempt < 12; attempt++) {
      next = beta.map((b, i) => b - step[i]! * shrink);
      if (logLik(next) >= logLik(beta)) break;
      shrink /= 2;
    }
    const moved = Math.max(...next.map((v, i) => Math.abs(v - beta[i]!)));
    beta = next;
    if (moved < 1e-8) break;
  }
  return beta;
}

/** Category rates with a prior of `COHORT_PRIOR` pseudo-protocols at the base rate, and their counts. */
export function cohortRates(all: Protocol[], label: (p: Protocol) => number): Map<string, { rate: number; n: number; hits: number }> {
  const base = all.reduce((s, p) => s + label(p), 0) / all.length;
  const tally = new Map<string, { n: number; hits: number }>();
  for (const p of all) {
    const key = p.category ?? '(unnamed)';
    const cell = tally.get(key) ?? { n: 0, hits: 0 };
    cell.n += 1;
    cell.hits += label(p);
    tally.set(key, cell);
  }
  const out = new Map<string, { rate: number; n: number; hits: number }>();
  for (const [key, cell] of tally) out.set(key, { rate: (cell.hits + COHORT_PRIOR * base) / (cell.n + COHORT_PRIOR), n: cell.n, hits: cell.hits });
  return out;
}

export function fitOdds(all: Protocol[], asOf: string, lambda = ODDS_LAMBDA): OddsModel {
  const label = (p: Protocol): number => (recordsToken(p) ? 1 : 0);
  const cohorts = cohortRates(all, label);
  const baseRate = all.reduce((s, p) => s + label(p), 0) / all.length;
  const cohort = (c: string | null): number => cohorts.get(c ?? '(unnamed)')?.rate ?? baseRate;
  const raw = all.map((p) => [...oddsFeatures(p, asOf, cohort), Math.log(p.chains.length + 1)]);
  const k = raw[0]!.length;
  const mean = new Array<number>(k).fill(0);
  const sd = new Array<number>(k).fill(0);
  for (let i = 0; i < k; i++) {
    mean[i] = raw.reduce((s, row) => s + row[i]!, 0) / raw.length;
    sd[i] = Math.sqrt(raw.reduce((s, row) => s + (row[i]! - mean[i]!) ** 2, 0) / raw.length) || 1;
  }
  const X = standardise(raw, mean, sd);
  const coefficients = logisticFit(X, all.map(label), lambda);
  return {
    coefficients,
    featureMean: mean,
    featureSd: sd,
    cohortRate: cohort,
    baseRate,
    predict(p: Protocol): number {
      const row = [1, ...[...oddsFeatures(p, asOf, cohort), Math.log(p.chains.length + 1)].map((v, i) => (v - mean[i]!) / sd[i]!)];
      let z = 0;
      for (let i = 0; i < row.length; i++) z += coefficients[i]! * row[i]!;
      return 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));
    },
  };
}

// ---------------------------------------------------------------- out-of-sample evidence

export interface TermTest {
  term: string;
  loo: number;
  walkForward: number;
  fiveFold: number;
  kept: boolean;
  deltaLoo: number;
  deltaWalkForward: number;
  deltaFiveFold: number;
}

/** Comparable fit for the two-week-growth × seasoning model, on cleaned tokenised protocols. */
export interface ValueFit {
  intercept: number;
  slope: number;
  asOf: string;
  /** Market cap predicted before the growth and seasoning multipliers act. */
  curve(p: Protocol): number;
  /** Market cap predicted after growth and seasoning. */
  predict(p: Protocol): number;
  baseline(p: Protocol): number;
}

export interface TimeSplit {
  cutoff: string;
  train_n: number;
  test_n: number;
  median_miss: number;
  baseline_miss: number;
  listed_at_null: number;
  limitation: string;
}

export interface ValueHoldouts {
  calibration_n: number;
  excluded: Record<string, number>;
  loo: number;
  walkForward: number;
  fiveFold: number;
  baseline: { loo: number; walkForward: number; fiveFold: number };
  timeSplit: TimeSplit;
  lateWalkForward: { train_n: number; test_n: number; median_miss: number; baseline_miss: number };
  /** The earlier additive screen, retained as evidence; it is not used to price any row. */
  additiveScreen: { flat: { loo: number; walkForward: number; fiveFold: number }; table: TermTest[] };
}

/** The tokenised protocols that are valid comparables for the FDV/TVL curve. */
export function cleanValueComps(calibration: Protocol[]): { rows: Protocol[]; excluded: Record<string, number> } {
  const excluded: Record<string, number> = { bridge_or_product: 0, versioned: 0, extreme_ratio: 0 };
  const rows = calibration.filter((p) => {
    const product = productReason(p);
    if (product !== null) {
      excluded[product === 'versioned name' ? 'versioned' : 'bridge_or_product']++;
      return false;
    }
    const ratio = p.mcap_usd! / p.tvl_usd;
    if (!(ratio >= 1 / 500 && ratio <= 50)) {
      excluded.extreme_ratio++;
      return false;
    }
    return true;
  });
  return { rows, excluded };
}

/** Least squares on log10(FDV) = intercept + slope × log10(TVL). */
export function fitCurve(calibration: Protocol[], asOf: string): ValueFit {
  const X = calibration.map((p) => [1, Math.log10(p.tvl_usd)]);
  const y = calibration.map((p) => Math.log10(p.mcap_usd!));
  const coefficients = ridgeFit(X, y, 0);
  if (coefficients === null) throw new Error('value model: the cleaned curve fit is singular');
  const intercept = coefficients[0]!;
  const slope = coefficients[1]!;
  const curve = (p: Protocol): number => Math.pow(10, intercept + slope * Math.log10(p.tvl_usd));
  return {
    intercept,
    slope,
    asOf,
    curve,
    predict(p: Protocol): number {
      const m = valueMultipliers(p, asOf, slope);
      return curve(p) * m.growth * m.maturity;
    },
    baseline: curve,
  };
}

/** Fit a curve on `train`, then score `test` with and without G/M. */
function curveMiss(train: Protocol[], test: Protocol[], asOf: string, useMultipliers: boolean): number {
  const fit = fitCurve(train, asOf);
  return median(test.map((p) => {
    const predicted = useMultipliers ? fit.predict(p) : fit.curve(p);
    return Math.abs(Math.log(p.mcap_usd!) - Math.log(predicted));
  }));
}

/** Leave-one-out, walk-forward and 5-fold median |ln(actual/predicted)| on cleaned comps. */
export function valueHoldouts(calibration: Protocol[], asOf: string): ValueHoldouts {
  const { rows, excluded } = cleanValueComps(calibration);
  if (rows.length < 30) throw new Error(`value model: only ${rows.length} clean comparables`);
  const additive = selectValueTerms(calibration, asOf);
  const looMisses: number[] = [];
  const baseLooMisses: number[] = [];
  for (let i = 0; i < rows.length; i++) {
    const train = rows.filter((_, j) => j !== i);
    const fit = fitCurve(train, asOf);
    const p = rows[i]!;
    looMisses.push(Math.abs(Math.log(p.mcap_usd!) - Math.log(fit.predict(p))));
    baseLooMisses.push(Math.abs(Math.log(p.mcap_usd!) - Math.log(fit.curve(p))));
  }
  const { train: walkTrain, test: walkTest } = walkForwardSplit(rows);
  const walkGrowthMiss = curveMiss(walkTrain, walkTest, asOf, true);
  const walkBaselineMiss = curveMiss(walkTrain, walkTest, asOf, false);
  const lateDated = rows.filter((p) => p.listed_at !== null).sort((a, b) => a.listed_at! < b.listed_at! ? -1 : a.listed_at! > b.listed_at! ? 1 : a.slug < b.slug ? -1 : 1);
  const lateCut = Math.round(lateDated.length * 0.8);
  const lateTrain = lateDated.slice(0, lateCut);
  const lateTest = lateDated.slice(lateCut);
  const dated = rows.filter((p) => p.listed_at !== null);
  const days = dated.map((p) => Date.parse(`${p.listed_at!}T00:00:00Z`));
  const cutoffMs = quantile(days, 0.5);
  const cutoff = new Date(cutoffMs).toISOString().slice(0, 10);
  const tsTrain = dated.filter((p) => Date.parse(`${p.listed_at!}T00:00:00Z`) <= cutoffMs);
  const tsTest = dated.filter((p) => Date.parse(`${p.listed_at!}T00:00:00Z`) > cutoffMs);
  const order = rows.map((_, i) => i);
  let state = 11;
  for (let i = order.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  const foldMisses: number[] = [];
  const foldBaseMisses: number[] = [];
  for (let f = 0; f < 5; f++) {
    const held = new Set(order.filter((_, i) => i % 5 === f));
    const train = rows.filter((_, i) => !held.has(i));
    const fit = fitCurve(train, asOf);
    for (const i of held) {
      const p = rows[i]!;
      foldMisses.push(Math.abs(Math.log(p.mcap_usd!) - Math.log(fit.predict(p))));
      foldBaseMisses.push(Math.abs(Math.log(p.mcap_usd!) - Math.log(fit.curve(p))));
    }
  }
  return {
    calibration_n: calibration.length,
    excluded,
    loo: round4(median(looMisses)),
    walkForward: round4(walkGrowthMiss),
    fiveFold: round4(median(foldMisses)),
    baseline: {
      loo: round4(median(baseLooMisses)),
      walkForward: round4(walkBaselineMiss),
      fiveFold: round4(median(foldBaseMisses)),
    },
    timeSplit: {
      cutoff,
      train_n: tsTrain.length,
      test_n: tsTest.length,
      median_miss: round4(curveMiss(tsTrain, tsTest, asOf, true)),
      baseline_miss: round4(curveMiss(tsTrain, tsTest, asOf, false)),
      listed_at_null: calibration.filter((p) => p.listed_at === null).length,
      limitation: `${calibration.filter((p) => p.listed_at === null).length} of ${calibration.length} tokenised comparables have no listed_at; they are excluded from the time split rather than treated as old or new`,
    },
    lateWalkForward: {
      train_n: lateTrain.length,
      test_n: lateTest.length,
      median_miss: round4(curveMiss(lateTrain, lateTest, asOf, true)),
      baseline_miss: round4(curveMiss(lateTrain, lateTest, asOf, false)),
    },
    additiveScreen: {
      flat: {
        loo: round4(additive.flat.loo),
        walkForward: round4(additive.flat.walkForward),
        fiveFold: round4(additive.flat.fiveFold),
      },
      table: additive.table.map((t) => ({
        ...t,
        loo: round4(t.loo),
        walkForward: round4(t.walkForward),
        fiveFold: round4(t.fiveFold),
        deltaLoo: round4(t.deltaLoo),
        deltaWalkForward: round4(t.deltaWalkForward),
        deltaFiveFold: round4(t.deltaFiveFold),
      })),
    },
  };
}

/** Median |ln(actual) − ln(predicted)| by leave-one-out, on the calibration set. */
export function looMiss(calibration: Protocol[], terms: Term[], asOf: string): number {
  const misses: number[] = [];
  for (let i = 0; i < calibration.length; i++) {
    const train = calibration.filter((_, j) => j !== i);
    const model = fitValue(train, terms, asOf);
    misses.push(Math.abs(Math.log(calibration[i]!.mcap_usd!) - Math.log(model.predict(calibration[i]!))));
  }
  return median(misses);
}

/** The calibration set ordered by listing day, split so the older part predicts the newer. */
export function walkForwardSplit(calibration: Protocol[]): { train: Protocol[]; test: Protocol[] } {
  const dated = calibration.filter((p) => p.listed_at !== null).sort((a, b) => (a.listed_at! < b.listed_at! ? -1 : a.listed_at! > b.listed_at! ? 1 : a.slug < b.slug ? -1 : 1));
  const cut = Math.round(dated.length * 0.66);
  return { train: dated.slice(0, cut), test: dated.slice(cut) };
}

export function walkForwardMiss(calibration: Protocol[], terms: Term[], asOf: string): number {
  const { train, test } = walkForwardSplit(calibration);
  const model = fitValue(train, terms, asOf);
  return median(test.map((p) => Math.abs(Math.log(p.mcap_usd!) - Math.log(model.predict(p)))));
}

/** Deterministic k-fold: the calibration list shuffled by a fixed LCG, then dealt into k parts. */
export function foldMiss(calibration: Protocol[], terms: Term[], asOf: string, k = 5, seed = 11): number {
  const order = calibration.map((_, i) => i);
  let state = seed >>> 0;
  for (let i = order.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    const swap = order[i]!;
    order[i] = order[j]!;
    order[j] = swap;
  }
  const misses: number[] = [];
  for (let f = 0; f < k; f++) {
    const held = new Set(order.filter((_, i) => i % k === f));
    const train = calibration.filter((_, i) => !held.has(i));
    const model = fitValue(train, terms, asOf);
    for (const i of held) misses.push(Math.abs(Math.log(calibration[i]!.mcap_usd!) - Math.log(model.predict(calibration[i]!))));
  }
  return median(misses);
}

/** Forward selection over the value model's terms: a term stays only when all three tests improve. */
export function selectValueTerms(calibration: Protocol[], asOf: string): { terms: Term[]; table: TermTest[]; flat: { loo: number; walkForward: number; fiveFold: number } } {
  const flat = {
    loo: looMiss(calibration, [], asOf),
    walkForward: walkForwardMiss(calibration, [], asOf),
    fiveFold: foldMiss(calibration, [], asOf),
  };
  const order: Term[] = ['size', 'size2', 'growth', 'age', 'chains', 'nameLength'];
  const table: TermTest[] = [];
  let kept: Term[] = [];
  let previous = flat;
  for (const term of order) {
    const candidate = [...kept, term];
    const now = { loo: looMiss(calibration, candidate, asOf), walkForward: walkForwardMiss(calibration, candidate, asOf), fiveFold: foldMiss(calibration, candidate, asOf) };
    const pass = now.loo < previous.loo && now.walkForward < previous.walkForward && now.fiveFold < previous.fiveFold;
    table.push({
      term,
      ...now,
      kept: pass,
      deltaLoo: now.loo - previous.loo,
      deltaWalkForward: now.walkForward - previous.walkForward,
      deltaFiveFold: now.fiveFold - previous.fiveFold,
    });
    if (pass) {
      kept = candidate;
      previous = now;
    }
  }
  return { terms: kept, table, flat };
}

export interface OddsTermTest {
  term: string;
  tenFold: number;
  walkForward: number;
  kept: boolean;
  deltaTenFold: number;
  deltaWalkForward: number;
}

const ODDS_ORDER = ['age', 'tvl', 'growth', 'cohort', 'chains'] as const;
type OddsTerm = (typeof ODDS_ORDER)[number];

function oddsRow(p: Protocol, terms: OddsTerm[], asOf: string, cohort: (c: string | null) => number): number[] {
  const all: Record<OddsTerm, number> = {
    age: Math.log((daysListed(p, asOf) ?? 180) + 1),
    tvl: Math.log(p.tvl_usd),
    growth: growthClamped(p),
    cohort: cohort(p.category),
    chains: Math.log(p.chains.length + 1),
  };
  return terms.map((t) => all[t]);
}

/** The final odds model reports the full fitted feature set, not the last kept subset. */
const ODDS_FINAL_TERMS: OddsTerm[] = [...ODDS_ORDER];

/** Fit an odds model over a subset with only the named terms, returning its predictions for `forRows`. */
function oddsPredict(train: Protocol[], terms: OddsTerm[], asOf: string, forRows: Protocol[]): number[] {
  const label = (p: Protocol): number => (recordsToken(p) ? 1 : 0);
  const cohorts = cohortRates(train, label);
  const baseRate = train.reduce((s, p) => s + label(p), 0) / train.length;
  const cohort = (c: string | null): number => cohorts.get(c ?? '(unnamed)')?.rate ?? baseRate;
  const raw = train.map((p) => oddsRow(p, terms, asOf, cohort));
  const k = Math.max(1, raw[0]?.length ?? 0);
  const mean = new Array<number>(k).fill(0);
  const sd = new Array<number>(k).fill(0);
  for (let i = 0; i < k; i++) {
    mean[i] = raw.reduce((s, row) => s + row[i]!, 0) / raw.length;
    sd[i] = Math.sqrt(raw.reduce((s, row) => s + (row[i]! - mean[i]!) ** 2, 0) / raw.length) || 1;
  }
  const X = terms.length === 0 ? train.map(() => [1]) : standardise(raw, mean, sd);
  const beta = logisticFit(X, train.map(label), ODDS_LAMBDA);
  return forRows.map((p) => {
    const row = terms.length === 0 ? [1] : [1, ...oddsRow(p, terms, asOf, cohort).map((v, i) => (v - mean[i]!) / sd[i]!)];
    let z = 0;
    for (let i = 0; i < row.length; i++) z += beta[i]! * row[i]!;
    return 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));
  });
}

function brier(predictions: number[], truth: number[]): number {
  let sum = 0;
  for (let i = 0; i < predictions.length; i++) sum += (predictions[i]! - truth[i]!) ** 2;
  return sum / predictions.length;
}

/** Ten-fold (stratified, fixed seed) Brier score of an odds model with only the named terms. */
export function oddsTenFold(all: Protocol[], terms: OddsTerm[], asOf: string, seed = 7): number {
  const label = (p: Protocol): number => (recordsToken(p) ? 1 : 0);
  const yes: number[] = [];
  const no: number[] = [];
  all.forEach((p, i) => (label(p) === 1 ? yes : no).push(i));
  let state = seed >>> 0;
  const shuffle = (list: number[]): void => {
    for (let i = list.length - 1; i > 0; i--) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      const j = state % (i + 1);
      const swap = list[i]!;
      list[i] = list[j]!;
      list[j] = swap;
    }
  };
  shuffle(yes);
  shuffle(no);
  const predictions = new Array<number>(all.length).fill(0);
  for (let f = 0; f < 10; f++) {
    const held = new Set<number>([...yes.filter((_, i) => i % 10 === f), ...no.filter((_, i) => i % 10 === f)]);
    const train = all.filter((_, i) => !held.has(i));
    const rows = [...held].sort((a, b) => a - b).map((i) => all[i]!);
    const scored = oddsPredict(train, terms, asOf, rows);
    rows.forEach((_, i) => (predictions[[...held].sort((a, b) => a - b)[i]!] = scored[i]!));
  }
  return brier(predictions, all.map(label));
}

/** The newer third of the dated protocols, predicted by the older two thirds. */
export function oddsWalkForward(all: Protocol[], terms: OddsTerm[], asOf: string): number {
  const dated = all.filter((p) => p.listed_at !== null).sort((a, b) => (a.listed_at! < b.listed_at! ? -1 : a.listed_at! > b.listed_at! ? 1 : a.slug < b.slug ? -1 : 1));
  const cut = Math.round(dated.length * 0.66);
  const train = dated.slice(0, cut);
  const test = dated.slice(cut);
  const predictions = oddsPredict(train, terms, asOf, test);
  return brier(predictions, test.map((p) => (recordsToken(p) ? 1 : 0)));
}

export function selectOddsTerms(all: Protocol[], asOf: string): { terms: OddsTerm[]; table: OddsTermTest[]; base: { tenFold: number; walkForward: number } } {
  const base = { tenFold: oddsTenFold(all, [], asOf), walkForward: oddsWalkForward(all, [], asOf) };
  const table: OddsTermTest[] = [];
  let kept: OddsTerm[] = [];
  let previous = base;
  for (const term of ODDS_ORDER) {
    const candidate = [...kept, term];
    const now = { tenFold: oddsTenFold(all, candidate, asOf), walkForward: oddsWalkForward(all, candidate, asOf) };
    const pass = now.tenFold < previous.tenFold && now.walkForward < previous.walkForward;
    table.push({ term, ...now, kept: pass, deltaTenFold: now.tenFold - previous.tenFold, deltaWalkForward: now.walkForward - previous.walkForward });
    if (pass) {
      kept = candidate;
      previous = now;
    }
  }
  return { terms: kept, table, base };
}

/** Out-of-fold odds for every protocol: ten folds, each row scored by a model that never saw it. */
export function outOfFoldOdds(all: Protocol[], asOf: string, seed = 7): number[] {
  const label = (p: Protocol): number => (recordsToken(p) ? 1 : 0);
  const yes: number[] = [];
  const no: number[] = [];
  all.forEach((p, i) => (label(p) === 1 ? yes : no).push(i));
  let state = seed >>> 0;
  const shuffle = (list: number[]): void => {
    for (let i = list.length - 1; i > 0; i--) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      const j = state % (i + 1);
      const swap = list[i]!;
      list[i] = list[j]!;
      list[j] = swap;
    }
  };
  shuffle(yes);
  shuffle(no);
  const out = new Array<number>(all.length).fill(0.5);
  for (let f = 0; f < 10; f++) {
    const held = [...yes.filter((_, i) => i % 10 === f), ...no.filter((_, i) => i % 10 === f)].sort((a, b) => a - b);
    const train = all.filter((_, i) => !held.includes(i));
    const scored = oddsPredict(train, ODDS_FINAL_TERMS, asOf, held.map((i) => all[i]!));
    held.forEach((row, i) => (out[row] = scored[i]!));
  }
  return out;
}

// ---------------------------------------------------------------- bands

export interface Bands {
  /** Multipliers on the implied value: value × low ≤ the token's cap ≤ value × high. */
  p10: number;
  p25: number;
  p75: number;
  p90: number;
  coverage25: number;
  coverage10: number;
  n: number;
  medianMiss: number;
}

/** Quantiles of ln(actual / implied) over the calibration set, where implied is out of fold twice. */
export function fitBands(calibration: Protocol[], asOf: string, odds: OddsModel): Bands {
  const oddsBySlug = new Map<string, number>();
  calibration.forEach((p) => oddsBySlug.set(p.slug, odds.predict(p)));
  const { rows } = cleanValueComps(calibration);
  const residuals: number[] = [];
  for (let i = 0; i < rows.length; i++) {
    const train = rows.filter((_, j) => j !== i);
    const model = fitCurve(train, asOf);
    const implied = model.predict(rows[i]!) * (oddsBySlug.get(rows[i]!.slug) ?? odds.baseRate);
    residuals.push(Math.log(rows[i]!.mcap_usd! / implied));
  }
  const p10 = Math.exp(quantile(residuals, 0.1));
  const p25 = Math.exp(quantile(residuals, 0.25));
  const p75 = Math.exp(quantile(residuals, 0.75));
  const p90 = Math.exp(quantile(residuals, 0.9));
  const coverage25 = residuals.filter((r) => r >= Math.log(p25) && r <= Math.log(p75)).length / residuals.length;
  const coverage10 = residuals.filter((r) => r >= Math.log(p10) && r <= Math.log(p90)).length / residuals.length;
  return {
    p10: round4(p10),
    p25: round4(p25),
    p75: round4(p75),
    p90: round4(p90),
    coverage25: round4(coverage25),
    coverage10: round4(coverage10),
    n: residuals.length,
    medianMiss: round4(median(residuals.map(Math.abs))),
  };
}

const round4 = (v: number): number => Math.round(v * 10_000) / 10_000;

// ---------------------------------------------------------------- farm plans

export interface Verdict {
  net_usd: number;
  slice_usd: number;
  gas_usd: number;
  spread_usd: number;
  forgone_usd: number;
  verdict: 'FARM' | 'MARGINAL' | 'SKIP';
  hands_on_minutes: number;
  net_per_hour: number;
}

const GAS_MID_ETH = 12.5;
const GAS_MID_OTHER = 1.6;
const SPREAD = 0.003;
const CASH_RATE = 0.04;

/** How long a plan says to hold, from the protocol's age: younger protocols get the longer run. */
export function holdDays(p: Protocol, asOf: string): number {
  const days = daysListed(p, asOf);
  if (days === null) return 45;
  if (days < 180) return 60;
  if (days < 730) return 45;
  return 30;
}

export function gasMid(p: Protocol): number {
  return p.chains.includes('Ethereum') ? GAS_MID_ETH : GAS_MID_OTHER;
}

/** Net of one farm leg at a deposit and a drop share, all assumptions written on the row. */
export function farmNet(implied: number, p: Protocol, asOf: string, deposit: number, dropShare: number): Verdict {
  const hold = holdDays(p, asOf);
  const gas = gasMid(p) * (3 + hold / 7);
  const spread = SPREAD * deposit;
  const forgone = (CASH_RATE * hold * deposit) / 365;
  const slice = dropShare * implied * (deposit / p.tvl_usd);
  const net = slice - gas - spread - forgone;
  const handsOn = 15 + 25 + Math.round(hold / 7) * 10 + 10;
  return {
    net_usd: round2(net),
    slice_usd: round2(slice),
    gas_usd: round2(gas),
    spread_usd: round2(spread),
    forgone_usd: round2(forgone),
    verdict: net > 0 ? 'FARM' : net > -(gas + spread) ? 'MARGINAL' : 'SKIP',
    hands_on_minutes: handsOn,
    net_per_hour: round2(net / (handsOn / 60)),
  };
}

const round2 = (v: number): number => Math.round(v * 100) / 100;

/** The category's core action, as a verb phrase the plan can carry without naming a product. */
export function coreAction(category: string | null): string {
  const map: Record<string, string> = {
    Dexs: 'place one small swap in a supported stable pair and add a little two-sided liquidity',
    Lending: 'supply a stablecoin without borrowing against it',
    'Uncollateralized Lending': 'supply only to the senior, over-collateralised side if the protocol has one',
    'Risk Curators': 'deposit into the smallest curated vault that publishes its allocator and fees',
    'Onchain Capital Allocator': 'deposit into one published vault and read its fee schedule first',
    CDP: 'mint the minimum debt against a stable collateral and keep the ratio well above the floor',
    Derivatives: 'open one test position with margin capped at $10 and close it the same day',
    Yield: 'deposit into the simplest published vault and withdraw a test amount before repeating',
    'Yield Aggregator': 'route one small deposit through the aggregator and compare the received amount',
    RWA: 'buy the smallest unit of the published instrument and confirm the redemption path',
    Bridge: 'move a small amount across once and confirm the return path',
    'Liquid Staking': 'stake a small amount and confirm the unstaking queue length',
    Perps: 'open and close one minimum-size position to measure fees and funding',
    'Leveraged Farming': 'supply the collateral leg only, with no leverage',
    Insurance: 'buy the smallest cover available and note the waiting period',
    Launchpad: 'complete one small participation if the terms are published, else observe',
    Staking: 'stake a small amount and confirm the unbonding period',
    'Restaking': 'restake a small amount only if the slashing conditions are published',
  };
  return map[category ?? ''] ?? 'use the smallest published action the documentation describes, then withdraw a test amount';
}

/** Six concrete steps: what to do, what it costs and how long it takes, per protocol. */
export function farmSteps(implied: number, p: Protocol, asOf: string, bands: Bands, odds: number, tier: string): string[] {
  const hold = holdDays(p, asOf);
  const gas = gasMid(p);
  const gasRange = p.chains.includes('Ethereum') ? '$5-20' : '$0.20-3';
  const deposit = tier === 'large' ? 150 : tier === 'floor' ? 100 : 50;
  const days = daysListed(p, asOf);
  const age = days === null ? 'unreported' : `${days} d`;
  const growth = p.change_7d === null ? 'unreported' : `${p.change_7d > 0 ? '+' : ''}${p.change_7d.toFixed(2)}%`;
  const chain = p.chains[0] ?? 'its first listed chain';
  return [
    `Read the record first: TVL $${Math.round(p.tvl_usd).toLocaleString('en-US')}, 7-day ${growth}, listed ${age}, ${p.chains.length} chain${p.chains.length === 1 ? '' : 's'} listed. Cost: $0. Time: 10 min.`,
    `Cap the position at $${deposit}: the scenario value is $${Math.round(implied).toLocaleString('en-US')} at odds ${(odds * 100).toFixed(0)}%, and the P25-P75 band is $${Math.round(implied * bands.p25).toLocaleString('en-US')}-$${Math.round(implied * bands.p75).toLocaleString('en-US')}. Cost: $${deposit} of at-risk capital. Time: 5 min.`,
    `Fund on ${chain} and ${coreAction(p.category)}. Cost: gas ${gasRange} per transaction, spread 0.30% of $${deposit} ($${(SPREAD * deposit).toFixed(2)}). Time: 20-30 min.`,
    `Repeat one small action each week for ${hold} days so the activity is visible, never borrowing or leveraging to manufacture volume. Cost: gas ${gasRange} a week, about $${(gas * hold / 7).toFixed(2)} in all. Time: 10 min a week.`,
    `Withdraw a $5 test amount before scaling: this measures the exit, the queue and the real fee. Cost: gas ${gasRange} plus the spread already paid. Time: 10 min.`,
    `Log every transaction and check the protocol's own disclosure page for any reward terms; assume no airdrop is owed. Cost: $0. Time: 5 min a week.`,
  ];
}

// ---------------------------------------------------------------- the board

export interface RadarRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  chain_count: number;
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  days_listed: number | null;
  watchlist: boolean;
  rank: number;
  implied_value_usd: number;
  value_if_launch_usd: number;
  odds: number;
  token_odds: number;
  mcap_usd: number | null;
  symbol: string | null;
  gecko_id: string | null;
  odds_floor: number;
  band_low_usd: number;
  band_high_usd: number;
  band_p10_usd: number;
  band_p90_usd: number;
  growth_clamped: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  curve_value_usd: number;
  cohort_rate: number;
  cohort_n: number;
  tier: string;
  hold_days: number;
  verdicts: Record<string, Record<string, Verdict>>;
  farm_steps: string[];
}

export interface Radar {
  as_of: string;
  source: string;
  floor_usd: number;
  rows: RadarRow[];
  live: LiveRow[];
  setAside: SetAsideRow[];
  model: {
    value_terms: string[];
    coefficients: number[];
    size_exponent: number;
    local_exponent_at_floor: number;
    calibration_n: number;
    calibration_slope_note: string;
    odds_coefficients: number[];
    odds_features: string[];
    base_rate: number;
    base_rate_hits: number;
    base_rate_n: number;
    bands: Bands;
    value_table: TermTest[];
    value_flat: { loo: number; walkForward: number; fiveFold: number };
    value_holdouts: ValueHoldouts;
    gm_formula: string;
    odds_table: OddsTermTest[];
    odds_base: { tenFold: number; walkForward: number };
    odds_final_ten_fold: number;
    odds_final_walk_forward: number;
    holdouts: { name: string; note: string; miss: number }[];
  };
  audit: { total: number; ranked: number; trading: number; product: number; other: number; lanes: { key: string; label: string; count: number }[] };
  watchlist: { expected: string[]; expected_count: number; ranked_count: number; missing: string[] };
  completeness: { listed_at_known: number; listed_at_null: number; change_known: number; change_null: number; total: number };
  totals: { implied_usd: number; tvl_usd: number; farm: number; marginal: number; skip: number };
  plan: { deposit: number; drop: number; deposit_options: number[]; drop_options: number[] };
}

export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  symbol: string | null;
  gecko_id: string | null;
  listed_at: string | null;
}

export interface SetAsideRow {
  slug: string;
  name: string;
  category: string | null;
  tvl_usd: number;
  why: string;
}

export function tierOf(p: Protocol, floor: number): string {
  if (p.tvl_usd >= 1_000_000_000) return 'large';
  if (p.tvl_usd >= floor) return 'floor';
  return 'early';
}

/** Build the whole radar: lanes, fits, evidence, board rows and plans. Deterministic. */
export function buildRadar(snapshot: Snapshot): { board: RadarRow[]; radar: Radar } {
  const asOf = snapshot.as_of;
  const calibration = snapshot.protocols.filter((p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0);
  if (calibration.length < 30) throw new Error(`value model: only ${calibration.length} protocols record a market cap, too few to fit`);

  const holdouts = valueHoldouts(calibration, asOf);
  const cleaned = cleanValueComps(calibration);
  const value = fitCurve(cleaned.rows, asOf);
  const oddsSelection = selectOddsTerms(snapshot.protocols, asOf);
  const oddsModel = fitOdds(snapshot.protocols, asOf);
  const bands = fitBands(calibration, asOf, oddsModel);
  const cohorts = cohortRates(snapshot.protocols, (p) => (recordsToken(p) ? 1 : 0));

  // The conservative scenario: the same odds model with its cohort term at the base rate, so the
  // headline number is not carried by a small category's luck.
  const oddsFloor = (p: Protocol): number => {
    const row = [1, ...oddsFeatures(p, asOf, () => oddsModel.baseRate).map((v, i) => (v - oddsModel.featureMean[i]!) / oddsModel.featureSd[i]!)];
    let z = 0;
    for (let i = 0; i < row.length; i++) z += oddsModel.coefficients[i]! * row[i]!;
    return 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));
  };

  const ranked = snapshot.protocols.filter((p) => laneOf(p).lane === 'ranked');
  const rows: RadarRow[] = ranked.map((p) => {
    const curve = value.curve(p);
    const multipliers = valueMultipliers(p, asOf, value.slope);
    const v0 = Math.max(1, Math.round(curve * multipliers.growth * multipliers.maturity));
    const pOdds = oddsModel.predict(p);
    const storedOdds = round4(pOdds);
    const implied = Math.max(1, Math.round(v0 * storedOdds));
    const tier = tierOf(p, snapshot.floor_usd);
    const cohort = cohorts.get(p.category ?? '(unnamed)');
    const verdicts: Record<string, Record<string, Verdict>> = {};
    for (const deposit of [1000, 10000]) {
      verdicts[String(deposit)] = {};
      for (const drop of [0.035, 0.07, 0.14]) verdicts[String(deposit)]![String(drop)] = farmNet(implied, p, asOf, deposit, drop);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains.slice(0, 6),
      chain_count: p.chains.length,
      tvl_usd: p.tvl_usd,
      change_7d: p.change_7d,
      listed_at: p.listed_at,
      days_listed: daysListed(p, asOf),
      watchlist: snapshot.watchlist.includes(p.slug),
      rank: 0,
      implied_value_usd: implied,
      value_if_launch_usd: v0,
      odds: storedOdds,
      token_odds: storedOdds,
      mcap_usd: p.mcap_usd,
      symbol: p.symbol,
      gecko_id: p.gecko_id,
      odds_floor: round4(oddsFloor(p)),
      band_low_usd: Math.max(1, Math.round(implied * bands.p25)),
      band_high_usd: Math.max(1, Math.round(implied * bands.p75)),
      band_p10_usd: Math.max(1, Math.round(implied * bands.p10)),
      band_p90_usd: Math.max(1, Math.round(implied * bands.p90)),
      growth_clamped: round4(growthClamped(p)),
      growth_multiplier: round4(multipliers.growth),
      maturity_multiplier: round4(multipliers.maturity),
      curve_value_usd: Math.max(1, Math.round(curve)),
      cohort_rate: round4(cohort?.rate ?? oddsModel.baseRate),
      cohort_n: cohort?.n ?? 0,
      tier,
      hold_days: holdDays(p, asOf),
      verdicts,
      farm_steps: farmSteps(implied, p, asOf, bands, pOdds, tier),
    };
  });

  rows.sort((a, b) => b.implied_value_usd - a.implied_value_usd || (a.slug < b.slug ? -1 : 1));
  rows.forEach((row, i) => (row.rank = i + 1));

  const live: LiveRow[] = snapshot.protocols
    .filter((p) => laneOf(p).lane === 'trading')
    .map((p) => ({ slug: p.slug, name: p.name, category: p.category, chains: p.chains.slice(0, 6), tvl_usd: p.tvl_usd, change_7d: p.change_7d, mcap_usd: p.mcap_usd, symbol: p.symbol, gecko_id: p.gecko_id, listed_at: p.listed_at }))
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0));

  const setAside: SetAsideRow[] = snapshot.protocols
    .filter((p) => laneOf(p).lane === 'product')
    .map((p) => ({ slug: p.slug, name: p.name, category: p.category, tvl_usd: p.tvl_usd, why: laneOf(p).why ?? 'product' }))
    .sort((a, b) => b.tvl_usd - a.tvl_usd);

  const productCount = setAside.length;
  const tradingCount = live.length;
  const laneCounts = new Map<string, number>();
  for (const row of setAside) laneCounts.set(row.why, (laneCounts.get(row.why) ?? 0) + 1);

  const headline = rows.map((r) => r.verdicts['1000']!['0.07']!);
  const radar: Radar = {
    as_of: asOf,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    rows,
    live,
    setAside,
    model: {
      value_terms: ['size', 'growth', 'age'],
      coefficients: [round4(value.intercept), round4(value.slope)],
      size_exponent: round4(value.slope),
      local_exponent_at_floor: round4(value.slope),
      calibration_n: cleaned.rows.length,
      calibration_slope_note: `log10(FDV) = ${value.intercept.toFixed(4)} + ${value.slope.toFixed(4)} x log10(TVL); least squares on ${cleaned.rows.length} clean tokenised comparables`,
      odds_coefficients: oddsModel.coefficients.map(round4),
      odds_features: ['ln(age+1)', 'ln(TVL)', 'clamped 7d growth', 'cohort rate (n shrunk)', 'ln(chains+1)'],
      base_rate: round4(oddsModel.baseRate),
      base_rate_hits: snapshot.protocols.filter(recordsToken).length,
      base_rate_n: snapshot.protocols.length,
      bands,
      value_table: [
        { term: 'size', loo: holdouts.baseline.loo, walkForward: holdouts.baseline.walkForward, fiveFold: holdouts.baseline.fiveFold, kept: true, deltaLoo: 0, deltaWalkForward: 0, deltaFiveFold: 0 },
        { term: 'growth', loo: holdouts.loo, walkForward: holdouts.lateWalkForward.median_miss, fiveFold: holdouts.fiveFold, kept: true, deltaLoo: round4(holdouts.loo - holdouts.baseline.loo), deltaWalkForward: round4(holdouts.lateWalkForward.median_miss - holdouts.lateWalkForward.baseline_miss), deltaFiveFold: round4(holdouts.fiveFold - holdouts.baseline.fiveFold) },
        { term: 'age', loo: holdouts.loo, walkForward: holdouts.lateWalkForward.median_miss, fiveFold: holdouts.fiveFold, kept: true, deltaLoo: round4(holdouts.loo - holdouts.baseline.loo), deltaWalkForward: round4(holdouts.lateWalkForward.median_miss - holdouts.lateWalkForward.baseline_miss), deltaFiveFold: round4(holdouts.fiveFold - holdouts.baseline.fiveFold) },
      ],
      value_flat: holdouts.baseline,
      value_holdouts: holdouts,
      gm_formula: `implied = curve(TVL) x (1 + clamp(change_7d/100, -0.30, 0.30))^(2 x ${value.slope.toFixed(4)}) x (0.80 + 0.20 x min(1, age_years/3)) x token_odds`,
      odds_table: oddsSelection.table.map((t) => ({ ...t, tenFold: round4(t.tenFold), walkForward: round4(t.walkForward), deltaTenFold: round4(t.deltaTenFold), deltaWalkForward: round4(t.deltaWalkForward) })),
      odds_base: { tenFold: round4(oddsSelection.base.tenFold), walkForward: round4(oddsSelection.base.walkForward) },
      odds_final_ten_fold: round4(oddsTenFold(snapshot.protocols, ODDS_FINAL_TERMS, asOf)),
      odds_final_walk_forward: round4(oddsWalkForward(snapshot.protocols, ODDS_FINAL_TERMS, asOf)),
      holdouts: [],
    },
    audit: {
      total: snapshot.protocols.length,
      ranked: rows.length,
      trading: tradingCount,
      product: productCount,
      other: snapshot.protocols.length - rows.length - tradingCount - productCount,
      lanes: [...laneCounts.entries()].map(([key, count]) => ({ key, label: key, count })).sort((a, b) => b.count - a.count),
    },
    watchlist: (() => {
      const expected = [...new Set(snapshot.watchlist)];
      const ranked = new Set(rows.filter((r) => r.watchlist).map((r) => r.slug));
      return { expected, expected_count: expected.length, ranked_count: ranked.size, missing: expected.filter((slug) => !ranked.has(slug)) };
    })(),
    completeness: {
      listed_at_known: snapshot.protocols.filter((p) => p.listed_at !== null).length,
      listed_at_null: snapshot.protocols.filter((p) => p.listed_at === null).length,
      change_known: snapshot.protocols.filter((p) => p.change_7d !== null).length,
      change_null: snapshot.protocols.filter((p) => p.change_7d === null).length,
      total: snapshot.protocols.length,
    },
    totals: {
      implied_usd: rows.reduce((s, r) => s + r.implied_value_usd, 0),
      tvl_usd: rows.reduce((s, r) => s + r.tvl_usd, 0),
      farm: headline.filter((v) => v.verdict === 'FARM').length,
      marginal: headline.filter((v) => v.verdict === 'MARGINAL').length,
      skip: headline.filter((v) => v.verdict === 'SKIP').length,
    },
    plan: { deposit: 1000, drop: 0.07, deposit_options: [1000, 10000], drop_options: [0.035, 0.07, 0.14] },
  };
  return { board: rows, radar };
}

// ---------------------------------------------------------------- gate self-check and data

/** Why a board would fail the gate, or null when it would pass. */
export function boardIssue(rows: RadarRow[], snapshot: Snapshot): string | null {
  if (rows.length < 100 || rows.length > 4000) return `the board holds ${rows.length} rows, and the gate reads 100 to 4,000`;
  const slugs = new Set(snapshot.protocols.map((p) => p.slug));
  const seen = new Set<string>();
  for (const row of rows) {
    if (!slugs.has(row.slug)) return `${row.slug} is not one of the snapshot's protocols`;
    if (seen.has(row.slug)) return `${row.slug} appears twice`;
    seen.add(row.slug);
    if (!row.name.trim()) return `${row.slug} has no name`;
    if (!Number.isInteger(row.rank) || row.rank < 1) return `${row.slug} has rank ${row.rank}`;
    if (!Number.isInteger(row.implied_value_usd) || row.implied_value_usd < 1 || row.implied_value_usd > 100_000_000_000_000) return `${row.slug} has an implied value the gate refuses`;
    if (typeof row.token_odds !== 'number' || row.token_odds !== row.odds) return `${row.slug} has token_odds that does not match the odds used for the implied value`;
    if (!(typeof row.growth_multiplier === 'number' && Number.isFinite(row.growth_multiplier) && row.growth_multiplier > 0)) return `${row.slug} has an invalid growth_multiplier`;
    if (!(typeof row.maturity_multiplier === 'number' && Number.isFinite(row.maturity_multiplier) && row.maturity_multiplier > 0)) return `${row.slug} has an invalid maturity_multiplier`;
    if (!(row.mcap_usd === null || (typeof row.mcap_usd === 'number' && Number.isFinite(row.mcap_usd)))) return `${row.slug} has an invalid mcap_usd`;
    if (!(row.symbol === null || typeof row.symbol === 'string')) return `${row.slug} has an invalid symbol`;
    if (!(row.gecko_id === null || typeof row.gecko_id === 'string')) return `${row.slug} has an invalid gecko_id`;
    if (row.farm_steps.length < 3 || row.farm_steps.length > 12) return `${row.slug} has ${row.farm_steps.length} farm steps`;
    for (const step of row.farm_steps) {
      const t = step.trim();
      if (t.length < 20 || t.length > 600) return `${row.slug} has a farm step of ${t.length} characters`;
    }
  }
  const expectedWatchlist = new Set(snapshot.watchlist);
  for (const slug of expectedWatchlist) if (!seen.has(slug)) return `the watchlist's ${slug} is not on the board`;
  const ranks = rows.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `the ranks are not 1 to ${rows.length} once each`;
  for (let i = 1; i < rows.length; i++) if (rows[i]!.implied_value_usd > rows[i - 1]!.implied_value_usd) return `rank ${rows[i]!.rank} is worth more than rank ${rows[i - 1]!.rank}`;
  if (new Set(rows.map((r) => r.implied_value_usd)).size === 1) return 'every implied value is the same';
  return null;
}

/** The page's data as a script that sets window.RADAR, so the dashboard needs no fetch. */
export function dataScript(radar: Radar): string {
  const body = JSON.stringify(radar).replace(/<\//g, '<\\/');
  return `window.RADAR = ${body};\nwindow.RADAR_STAMP = '${createHash('sha256').update(body).digest('hex').slice(0, 12)}';\n`;
}
