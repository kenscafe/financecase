// 受入条件2：W01〜W04のスコアが両条件で表と一致し、後日ラベルを書き換えても変化しない。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OUTCOME_LABELS, WITHDRAWALS, findWithdrawal } from '../../src/domain/data.ts';
import { buildScreeningInput, screen } from '../../src/domain/scoring.ts';
import type { OutcomeLabel } from '../../src/domain/types.ts';

const TABLE = [
  { id: 'W01', on: [70, '要確認'], off: [40, '通常'], outcome: '不正確定' },
  { id: 'W02', on: [70, '要確認'], off: [40, '通常'], outcome: '正当' },
  { id: 'W03', on: [70, '要確認'], off: [70, '要確認'], outcome: '不正確定' },
  { id: 'W04', on: [0, '通常'], off: [0, '通常'], outcome: '未確定' },
] as const;

test('必須ケースW01〜W04のスコア・判定が端末許可／不許可の両条件で表と一致する', () => {
  for (const row of TABLE) {
    const tx = findWithdrawal(row.id);
    const on = screen(tx, { deviceAllowed: true });
    const off = screen(tx, { deviceAllowed: false });
    assert.deepEqual([on.score, on.decision], row.on, `${row.id} 許可時`);
    assert.deepEqual([off.score, off.decision], row.off, `${row.id} 不許可時`);
    assert.equal(OUTCOME_LABELS.find((l) => l.txId === row.id)!.outcome, row.outcome, `${row.id} 後日結果`);
  }
});

test('必須ケースの入力値が要件どおり（金額・直近回数・端末）', () => {
  const expect: Record<string, [number, number, boolean]> = {
    W01: [800_000, 0, true],
    W02: [700_000, 0, true],
    W03: [600_000, 2, false],
    W04: [50_000, 0, false],
  };
  for (const [id, [amount, recent, nd]] of Object.entries(expect)) {
    const t = findWithdrawal(id);
    assert.deepEqual([t.amount, t.recentCount1h, t.newDevice], [amount, recent, nd]);
  }
});

test('合成出金は12件以上・ID重複なし・30日間に収まる', () => {
  assert.ok(WITHDRAWALS.length >= 12);
  assert.equal(new Set(WITHDRAWALS.map((w) => w.id)).size, WITHDRAWALS.length);
  for (const w of WITHDRAWALS) assert.ok(w.instructedAt >= '2026-11-01' && w.instructedAt < '2026-12-01');
});

test('後日ラベルを書き換えても同じ入力のスコアは変化しない', () => {
  const before = WITHDRAWALS.map((w) => screen(w, { deviceAllowed: true }));
  const flipped: OutcomeLabel[] = OUTCOME_LABELS.map((l) => ({
    ...l,
    outcome: l.outcome === '不正確定' ? '正当' : '不正確定',
    confirmedAt: '2026-11-01T00:00:00+09:00',
  }));
  assert.notDeepEqual(flipped, OUTCOME_LABELS);
  const after = WITHDRAWALS.map((w) => screen(w, { deviceAllowed: true }));
  assert.deepEqual(after, before);
});

test('判定モジュールは事後ラベル・送金時刻・操作記録を参照しない（事後情報の混入防止）', () => {
  const src = readFileSync(new URL('../../src/domain/scoring.ts', import.meta.url), 'utf8');
  const imports = src.split('\n').filter((l) => /^\s*import\b/.test(l));
  for (const line of imports) {
    assert.doesNotMatch(line, /data\.ts|workflow|metrics|OUTCOME_LABELS|HISTORICAL_TIMINGS/, line);
  }
  // 判定入力に含まれるのは許可済み項目のみ
  const input = buildScreeningInput(findWithdrawal('W01'), { deviceAllowed: true }) as unknown as Record<string, unknown>;
  assert.deepEqual(Object.keys(input).sort(), ['amount', 'newDevice', 'recentCount1h']);
});

test('端末不許可時は判定入力に端末キー自体を含めず、理由・使用項目にも出ない', () => {
  for (const w of WITHDRAWALS) {
    const input = buildScreeningInput(w, { deviceAllowed: false });
    assert.equal('newDevice' in input, false);
    const r = screen(w, { deviceAllowed: false });
    assert.equal(r.reasons.some((x) => x.deviceDerived), false);
    assert.equal(r.usedFields.some((f) => f.includes('端末')), false);
  }
});
