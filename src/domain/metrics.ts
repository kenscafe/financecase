// 集計。未確定・調査中は検知率／誤検知率の分母から外す。分母ゼロは「算出対象なし」。
import { diffMinutes, isBefore, jstDate, toMs } from './clock.ts';
import { REVIEW_AT } from './data.ts';
import { caseView } from './workflow.ts';
import type { Decision, DemoEvent, HistoricalTiming, Outcome, OutcomeLabel, Withdrawal } from './types.ts';

export type VisibleOutcome = Outcome | '調査中';

export const NO_TARGET = '算出対象なし';
export const INCOMPLETE = '未完了';

/** シミュレーション時刻 clock 時点で画面に出してよい結果 */
export function visibleOutcome(label: OutcomeLabel | undefined, clock: string): VisibleOutcome {
  if (!label) return '調査中';
  if (label.confirmedAt && !isBefore(clock, label.confirmedAt)) return label.outcome;
  if (label.outcome === '未確定' && !isBefore(clock, REVIEW_AT)) return '未確定';
  return '調査中';
}

export interface Rate {
  numerator: number;
  denominator: number;
  text: string;
}

export function rate(numerator: number, denominator: number): Rate {
  if (denominator === 0) return { numerator, denominator, text: NO_TARGET };
  const pct = Math.round((numerator / denominator) * 1000) / 10;
  return { numerator, denominator, text: `${pct}%（${numerator}/${denominator}件）` };
}

export interface MetricInput {
  txs: readonly Withdrawal[];
  decisions: ReadonlyMap<string, Decision>;
  labels: readonly OutcomeLabel[];
  timings: readonly HistoricalTiming[];
  clock: string;
}

export interface DetectionMetrics {
  preTransferDetection: Rate;
  falsePositive: Rate;
  /** 母数（合成データ） */
  population: { total: number; fraud: number; legit: number; excluded: number };
}

export function detectionMetrics(m: MetricInput): DetectionMetrics {
  let fraud = 0;
  let fraudPre = 0;
  let legit = 0;
  let legitFlagged = 0;
  let excluded = 0;
  for (const tx of m.txs) {
    const outcome = visibleOutcome(m.labels.find((l) => l.txId === tx.id), m.clock);
    const flagged = m.decisions.get(tx.id) === '要確認';
    if (outcome === '不正確定') {
      fraud++;
      const t = m.timings.find((x) => x.txId === tx.id);
      if (flagged && t && isBefore(t.simDetectedAt, t.transferredAt)) fraudPre++;
    } else if (outcome === '正当') {
      legit++;
      if (flagged) legitFlagged++;
    } else {
      excluded++;
    }
  }
  return {
    preTransferDetection: rate(fraudPre, fraud),
    falsePositive: rate(legitFlagged, legit),
    population: { total: m.txs.length, fraud, legit, excluded },
  };
}

export interface CaseLatency {
  txId: string;
  /** 検知から模擬通知まで */
  toNotice: string;
  toNoticeMinutes: number | null;
  /** 正当取引のみ：検知から保留解除まで。正当以外は null */
  toRelease: string | null;
  toReleaseMinutes: number | null;
}

export function caseLatencies(
  events: readonly DemoEvent[],
  txs: readonly Withdrawal[],
  labels: readonly OutcomeLabel[],
  clock: string,
  fmt: (minutes: number) => string,
): CaseLatency[] {
  return txs
    .filter((tx) => caseView(events, tx.id).screening.decision === '要確認')
    .map((tx) => {
      const cv = caseView(events, tx.id);
      const noticeMin = cv.sentAt ? diffMinutes(cv.screenedAt, cv.sentAt) : null;
      const isLegit = visibleOutcome(labels.find((l) => l.txId === tx.id), clock) === '正当';
      const releaseMin = isLegit && cv.releasedAt ? diffMinutes(cv.screenedAt, cv.releasedAt) : null;
      return {
        txId: tx.id,
        toNotice: noticeMin === null ? INCOMPLETE : fmt(noticeMin),
        toNoticeMinutes: noticeMin,
        toRelease: isLegit ? (releaseMin === null ? INCOMPLETE : fmt(releaseMin)) : null,
        toReleaseMinutes: releaseMin,
      };
    });
}

export interface PeriodRow {
  label: string;
  from: string;
  to: string; // 含む
  withdrawals: number;
  fraudConfirmed: number;
  flagged: number;
}

export const PERIODS: readonly { label: string; from: string; to: string }[] = [
  { label: '第1週（11/1〜11/7）', from: '2026-11-01', to: '2026-11-07' },
  { label: '第2週（11/8〜11/14）', from: '2026-11-08', to: '2026-11-14' },
  { label: '第3週（11/15〜11/21）', from: '2026-11-15', to: '2026-11-21' },
  { label: '第4週（11/22〜11/28）', from: '2026-11-22', to: '2026-11-28' },
  { label: '第5週（11/29〜11/30）', from: '2026-11-29', to: '2026-11-30' },
];

/** 期間別集計。clock 以前に指示された取引のみを数え、結果は clock 時点で判明分のみ。 */
export function periodSummary(
  txs: readonly Withdrawal[],
  decisions: ReadonlyMap<string, Decision>,
  labels: readonly OutcomeLabel[],
  clock: string,
): PeriodRow[] {
  const shown = txs.filter((t) => toMs(t.instructedAt) <= toMs(clock));
  return PERIODS.map((p) => {
    const inP = shown.filter((t) => {
      const d = jstDate(t.instructedAt);
      return d >= p.from && d <= p.to;
    });
    return {
      ...p,
      withdrawals: inP.length,
      fraudConfirmed: inP.filter((t) => visibleOutcome(labels.find((l) => l.txId === t.id), clock) === '不正確定').length,
      flagged: inP.filter((t) => decisions.get(t.id) === '要確認').length,
    };
  });
}
