// 受入条件7：未確定取引、分母ゼロ、未通知を含む入力で集計が定義どおりになる。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatDuration } from '../../src/domain/clock.ts';
import { BASELINE_CONDITIONS, HISTORICAL_TIMINGS, OUTCOME_LABELS, REVIEW_AT, WITHDRAWALS, findActor } from '../../src/domain/data.ts';
import { caseLatencies, detectionMetrics, INCOMPLETE, NO_TARGET, periodSummary, visibleOutcome } from '../../src/domain/metrics.ts';
import { screen } from '../../src/domain/scoring.ts';
import type { Decision, DemoEvent, OutcomeLabel } from '../../src/domain/types.ts';
import { firstReview, initialEvents, previewNotice, recordedDecision, secondReview, sendNotice, type CommandResult } from '../../src/domain/workflow.ts';

const recorded = new Map<string, Decision>(WITHDRAWALS.map((w) => [w.id, recordedDecision(initialEvents(), w.id)]));
const virtualOff = new Map<string, Decision>(WITHDRAWALS.map((w) => [w.id, screen(w, { deviceAllowed: false }).decision]));
const base = { txs: WITHDRAWALS, labels: OUTCOME_LABELS, timings: HISTORICAL_TIMINGS, clock: REVIEW_AT };

test('送金前検知率：送金前に検知できた不正確定÷不正確定（未確定は分母外、送金後検知は分子外）', () => {
  const m = detectionMetrics({ ...base, decisions: recorded });
  // 不正確定: W01 W03 W05 W07 W09。要確認: W01 W03 W05 W09。W09 は送金が模擬検知より先。
  assert.equal(m.preTransferDetection.numerator, 3);
  assert.equal(m.preTransferDetection.denominator, 5);
  assert.equal(m.preTransferDetection.text, '60%（3/5件）');
  assert.equal(m.population.excluded, 2); // W04, W12（未確定）
});

test('誤検知率：要確認となった正当÷正当（未確定は分母外）', () => {
  const m = detectionMetrics({ ...base, decisions: recorded });
  // 正当: W02 W06 W08 W10 W11。要確認: W02 W08
  assert.deepEqual([m.falsePositive.numerator, m.falsePositive.denominator], [2, 5]);
  assert.equal(m.falsePositive.text, '40%（2/5件）');
});

test('端末不許可の仮想比較では検知率と誤検知率の双方が下がる', () => {
  const m = detectionMetrics({ ...base, decisions: virtualOff });
  assert.equal(m.preTransferDetection.text, '20%（1/5件）');
  assert.equal(m.falsePositive.text, '0%（0/5件）');
});

test('分母ゼロは「算出対象なし」', () => {
  const allUndetermined: OutcomeLabel[] = OUTCOME_LABELS.map((l) => ({ ...l, outcome: '未確定', confirmedAt: null }));
  const m = detectionMetrics({ ...base, labels: allUndetermined, decisions: recorded });
  assert.equal(m.preTransferDetection.text, NO_TARGET);
  assert.equal(m.falsePositive.text, NO_TARGET);
  assert.equal(m.preTransferDetection.denominator, 0);
  // 再生開始前（どの結果も未判明）も分母ゼロ
  const early = detectionMetrics({ ...base, clock: '2026-11-01T00:00:00+09:00', decisions: recorded });
  assert.equal(early.falsePositive.text, NO_TARGET);
});

test('結果判明前は「調査中」、未確定は振り返り時点で「未確定」', () => {
  const w01 = OUTCOME_LABELS.find((l) => l.txId === 'W01')!;
  assert.equal(visibleOutcome(w01, '2026-11-03T10:12:00+09:00'), '調査中');
  assert.equal(visibleOutcome(w01, w01.confirmedAt!), '不正確定');
  const w04 = OUTCOME_LABELS.find((l) => l.txId === 'W04')!;
  assert.equal(visibleOutcome(w04, '2026-11-30T00:00:00+09:00'), '調査中');
  assert.equal(visibleOutcome(w04, REVIEW_AT), '未確定');
});

function apply(ev: DemoEvent[], r: CommandResult): DemoEvent[] {
  assert.ok(r.ok);
  return [...ev, ...(r as { ok: true; events: DemoEvent[] }).events];
}

test('検知→模擬通知と、正当取引の検知→保留解除を別々に表示し、未完了は「未完了」', () => {
  const A = findActor('OP-01');
  const B = findActor('OP-02');
  let ev = initialEvents();
  // W01：通知済み（不正）
  ev = apply(ev, firstReview(ev, 'W01', A, '保留継続', 'r'));
  ev = apply(ev, secondReview(ev, 'W01', B, '保留継続', 'r'));
  ev = apply(ev, previewNotice(ev, 'W01', A));
  ev = apply(ev, sendNotice(ev, 'W01', A));
  // W02：正当・保留解除済み・未通知
  ev = apply(ev, firstReview(ev, 'W02', A, '解除推奨', 'r'));
  ev = apply(ev, secondReview(ev, 'W02', B, '解除推奨', 'r'));
  const rows = caseLatencies(ev, WITHDRAWALS, OUTCOME_LABELS, REVIEW_AT, formatDuration);
  const w01 = rows.find((r) => r.txId === 'W01')!;
  const w02 = rows.find((r) => r.txId === 'W02')!;
  const w08 = rows.find((r) => r.txId === 'W08')!;
  assert.equal(w01.toNotice, '17分'); // 6+8+2+1
  assert.equal(w01.toRelease, null); // 不正確定は解除時間の対象外
  assert.equal(w02.toNotice, INCOMPLETE); // 未通知
  assert.equal(w02.toRelease, '14分'); // 6+8
  assert.equal(w08.toRelease, INCOMPLETE); // 正当だが未解除
  assert.equal(rows.some((r) => r.txId === 'W04'), false); // 要確認でない取引は対象外
});

test('期間別集計は時計以前の取引だけを数え、結果は判明分のみ', () => {
  const atW01 = periodSummary(WITHDRAWALS, recorded, OUTCOME_LABELS, '2026-11-03T10:12:00+09:00');
  assert.deepEqual(atW01.map((r) => [r.withdrawals, r.fraudConfirmed, r.flagged]), [[1, 0, 1], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]);
  const end = periodSummary(WITHDRAWALS, recorded, OUTCOME_LABELS, REVIEW_AT);
  assert.equal(end.reduce((s, r) => s + r.withdrawals, 0), 12);
  assert.equal(end.reduce((s, r) => s + r.fraudConfirmed, 0), 5);
  assert.equal(end.reduce((s, r) => s + r.flagged, 0), 6);
  assert.equal(BASELINE_CONDITIONS.deviceAllowed, true);
});
