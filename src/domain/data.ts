// 固定の合成データ。2026年11月の30日間を想定。すべて架空。
import type { Actor, DataUseConditions, HistoricalTiming, OutcomeLabel, Withdrawal } from './types.ts';

export const SCENARIO_PERIOD = { from: '2026-11-01', to: '2026-11-30', days: 30 } as const;

/** 振り返り（事後監査）時点のシミュレーション時刻 */
export const REVIEW_AT = '2026-12-15T09:00:00+09:00';

/** 当初（検知時点）のデータ利用条件。記録済みの判定はこの条件で行われた。 */
export const BASELINE_CONDITIONS: DataUseConditions = Object.freeze({ deviceAllowed: true });

/** 指示時刻順に並んだ合成出金（12件） */
export const WITHDRAWALS: readonly Withdrawal[] = Object.freeze([
  { id: 'W01', pseudonymId: 'C-7F3A', instructedAt: '2026-11-03T10:12:00+09:00', amount: 800_000, recentCount1h: 0, newDevice: true },
  { id: 'W06', pseudonymId: 'C-2B91', instructedAt: '2026-11-05T14:30:00+09:00', amount: 120_000, recentCount1h: 1, newDevice: false },
  { id: 'W02', pseudonymId: 'C-91D0', instructedAt: '2026-11-08T09:45:00+09:00', amount: 700_000, recentCount1h: 0, newDevice: true },
  { id: 'W10', pseudonymId: 'C-4C27', instructedAt: '2026-11-11T16:05:00+09:00', amount: 200_000, recentCount1h: 0, newDevice: false },
  { id: 'W04', pseudonymId: 'C-E5A8', instructedAt: '2026-11-13T11:20:00+09:00', amount: 50_000, recentCount1h: 0, newDevice: false },
  { id: 'W07', pseudonymId: 'C-0D66', instructedAt: '2026-11-15T21:40:00+09:00', amount: 550_000, recentCount1h: 0, newDevice: false },
  { id: 'W03', pseudonymId: 'C-7F3A', instructedAt: '2026-11-18T13:05:00+09:00', amount: 600_000, recentCount1h: 2, newDevice: false },
  { id: 'W11', pseudonymId: 'C-3A1F', instructedAt: '2026-11-20T10:30:00+09:00', amount: 450_000, recentCount1h: 0, newDevice: true },
  { id: 'W05', pseudonymId: 'C-B7C4', instructedAt: '2026-11-22T22:15:00+09:00', amount: 300_000, recentCount1h: 3, newDevice: true },
  { id: 'W08', pseudonymId: 'C-6E02', instructedAt: '2026-11-25T08:50:00+09:00', amount: 90_000, recentCount1h: 2, newDevice: true },
  { id: 'W12', pseudonymId: 'C-58AD', instructedAt: '2026-11-27T15:10:00+09:00', amount: 30_000, recentCount1h: 1, newDevice: false },
  { id: 'W09', pseudonymId: 'C-D419', instructedAt: '2026-11-29T23:30:00+09:00', amount: 1_000_000, recentCount1h: 4, newDevice: false },
].map((w) => Object.freeze(w)));

/** 事後ラベル（別レコード）。判定関数には渡さない。 */
export const OUTCOME_LABELS: readonly OutcomeLabel[] = Object.freeze([
  { txId: 'W01', outcome: '不正確定', confirmedAt: '2026-11-06T17:00:00+09:00' },
  { txId: 'W06', outcome: '正当', confirmedAt: '2026-11-07T11:00:00+09:00' },
  { txId: 'W02', outcome: '正当', confirmedAt: '2026-11-10T15:00:00+09:00' },
  { txId: 'W10', outcome: '正当', confirmedAt: '2026-11-12T10:00:00+09:00' },
  { txId: 'W04', outcome: '未確定', confirmedAt: null },
  { txId: 'W07', outcome: '不正確定', confirmedAt: '2026-11-19T18:00:00+09:00' },
  { txId: 'W03', outcome: '不正確定', confirmedAt: '2026-11-21T16:00:00+09:00' },
  { txId: 'W11', outcome: '正当', confirmedAt: '2026-11-22T12:00:00+09:00' },
  { txId: 'W05', outcome: '不正確定', confirmedAt: '2026-11-26T14:00:00+09:00' },
  { txId: 'W08', outcome: '正当', confirmedAt: '2026-11-27T13:00:00+09:00' },
  { txId: 'W12', outcome: '未確定', confirmedAt: null },
  { txId: 'W09', outcome: '不正確定', confirmedAt: '2026-12-02T10:00:00+09:00' },
].map((l) => Object.freeze(l)) as OutcomeLabel[]);

/**
 * 比較用の過去の送金時刻と模擬検知時刻。
 * 模擬検知は指示の1分後。W09 だけは当時の送金が即時実行されており、模擬検知より送金が先。
 */
export const HISTORICAL_TIMINGS: readonly HistoricalTiming[] = Object.freeze([
  ['W01', '2026-11-03T10:42:00+09:00', '2026-11-03T10:13:00+09:00'],
  ['W06', '2026-11-05T15:00:00+09:00', '2026-11-05T14:31:00+09:00'],
  ['W02', '2026-11-08T10:15:00+09:00', '2026-11-08T09:46:00+09:00'],
  ['W10', '2026-11-11T16:35:00+09:00', '2026-11-11T16:06:00+09:00'],
  ['W04', '2026-11-13T11:50:00+09:00', '2026-11-13T11:21:00+09:00'],
  ['W07', '2026-11-15T22:10:00+09:00', '2026-11-15T21:41:00+09:00'],
  ['W03', '2026-11-18T13:35:00+09:00', '2026-11-18T13:06:00+09:00'],
  ['W11', '2026-11-20T11:00:00+09:00', '2026-11-20T10:31:00+09:00'],
  ['W05', '2026-11-22T22:45:00+09:00', '2026-11-22T22:16:00+09:00'],
  ['W08', '2026-11-25T09:20:00+09:00', '2026-11-25T08:51:00+09:00'],
  ['W12', '2026-11-27T15:40:00+09:00', '2026-11-27T15:11:00+09:00'],
  ['W09', '2026-11-29T23:30:00+09:00', '2026-11-29T23:31:00+09:00'],
].map(([txId, transferredAt, simDetectedAt]) => Object.freeze({ txId, transferredAt, simDetectedAt })));

export const ACTORS: readonly Actor[] = Object.freeze([
  { id: 'OP-01', role: 'operator', label: '担当者A（OP-01）' },
  { id: 'OP-02', role: 'operator', label: '担当者B（OP-02）' },
  { id: 'SV-01', role: 'supervisor', label: 'スーパーバイザー／監査（SV-01）' },
  { id: 'DO-01', role: 'owner', label: 'データオーナー（DO-01）' },
]);

export const SYSTEM_ACTOR_ID = 'SYS-SCR';

export const ROLE_LABEL: Record<string, string> = {
  operator: '一般担当',
  supervisor: '監査',
  owner: 'データオーナー',
  system: 'システム',
};

/** 架空の通知宛先（実在しない予約ドメイン） */
export function mockRecipient(pseudonymId: string): string {
  return `${pseudonymId.toLowerCase()}@customer.example.invalid`;
}

export function findWithdrawal(id: string): Withdrawal {
  const w = WITHDRAWALS.find((x) => x.id === id);
  if (!w) throw new Error(`取引が見つかりません: ${id}`);
  return w;
}

export function findActor(id: string): Actor {
  const a = ACTORS.find((x) => x.id === id);
  if (!a) throw new Error(`実行者が見つかりません: ${id}`);
  return a;
}
