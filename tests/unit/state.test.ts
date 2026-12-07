// 受入条件5・6・7（リセット）：利用条件の切替、規程照会、役割変更、リセット。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WITHDRAWALS, findWithdrawal } from '../../src/domain/data.ts';
import { askPolicy, NO_BASIS_TEXT, searchableDocuments } from '../../src/domain/rag.ts';
import { screen } from '../../src/domain/scoring.ts';
import { initialState, reducer, revealedTxs, simClock, type Action, type AppState } from '../../src/domain/state.ts';
import { caseView } from '../../src/domain/workflow.ts';

function run(actions: Action[], s: AppState = initialState()): AppState {
  return actions.reduce(reducer, s);
}

const toW01: Action[] = [{ type: 'REPLAY_NEXT' }];

test('端末の不許可への切替で比較結果だけが変わり、記録済みの判断・時刻は変化しない', () => {
  const s1 = run([
    ...toW01,
    { type: 'FIRST_REVIEW', choice: '保留継続', reason: '高額・新規端末' },
    { type: 'SET_ACTOR', actorId: 'OP-02' },
    { type: 'SECOND_REVIEW', choice: '保留継続', reason: '同意' },
    { type: 'SET_ACTOR', actorId: 'DO-01' },
  ]);
  const before = structuredClone(s1.events);
  const s2 = reducer(s1, { type: 'SET_DEVICE_ALLOWED', allowed: false });
  assert.equal(s2.conditions.deviceAllowed, false);
  assert.deepEqual(s2.events, before, '記録済みの判断・時刻が変化していない');
  assert.equal(caseView(s2.events, 'W01').screening.score, 70, '当初判定は70点のまま');
  // 比較（仮想）結果は変わる
  const virtual = screen(findWithdrawal('W01'), s2.conditions);
  assert.equal(virtual.score, 40);
  assert.equal(virtual.decision, '通常');
  assert.equal(virtual.reasons.some((r) => r.deviceDerived), false);
});

test('データオーナー以外は利用条件を切り替えられない', () => {
  const s = run([{ type: 'SET_DEVICE_ALLOWED', allowed: false }]);
  assert.equal(s.conditions.deviceAllowed, true);
  assert.equal(s.message?.kind, 'error');
});

test('同じ問いで、取引日が改定日前なら旧版、施行日以降なら新版を引用する', () => {
  const w01 = askPolicy('Q_CHECK', 'operator', findWithdrawal('W01')); // 11/03
  const w03 = askPolicy('Q_CHECK', 'operator', findWithdrawal('W03')); // 11/18
  assert.ok(w01.citations.length > 0 && w01.citations.every((c) => c.docId === 'POL-WD-001' && c.version === '1.0'));
  assert.ok(w03.citations.length > 0 && w03.citations.every((c) => c.docId === 'POL-WD-001' && c.version === '2.0'));
  // 境界：改定日前日は旧版、改定日当日は新版
  const base = findWithdrawal('W07');
  const eve = askPolicy('Q_CHECK', 'operator', { ...base, instructedAt: '2026-11-15T23:59:00+09:00' });
  const day = askPolicy('Q_CHECK', 'operator', { ...base, instructedAt: '2026-11-16T00:00:00+09:00' });
  assert.deepEqual([...new Set(eve.citations.map((c) => c.version))], ['1.0']);
  assert.deepEqual([...new Set(day.citations.map((c) => c.version))], ['2.0']);
});

test('監査限定文書は一般担当者の回答・引用候補に出ない', () => {
  for (const w of WITHDRAWALS) {
    for (const q of ['Q_CHECK', 'Q_NOTICE', 'Q_AUDIT']) {
      const a = askPolicy(q, 'operator', w);
      assert.equal(a.citations.some((c) => c.docId === 'POL-AUD-001'), false);
      assert.equal(a.candidates.some((c) => c.docId === 'POL-AUD-001'), false);
      assert.equal(a.answerText.includes('POL-AUD-001'), false);
      const o = askPolicy(q, 'owner', w);
      assert.equal(o.candidates.some((c) => c.docId === 'POL-AUD-001'), false);
    }
  }
  assert.equal(askPolicy('Q_AUDIT', 'operator', findWithdrawal('W01')).answerText, NO_BASIS_TEXT);
  const sv = askPolicy('Q_CHECK', 'supervisor', findWithdrawal('W01'));
  assert.ok(sv.citations.some((c) => c.docId === 'POL-AUD-001'));
  assert.equal(searchableDocuments('operator', '2026-11-20').some((d) => d.docId === 'POL-AUD-001'), false);
});

test('役割変更時は前の回答を消去する', () => {
  const s1 = run([...toW01, { type: 'SET_ACTOR', actorId: 'SV-01' }, { type: 'ASK_RAG', questionId: 'Q_CHECK' }]);
  assert.ok(s1.ragAnswer);
  const s2 = reducer(s1, { type: 'SET_ACTOR', actorId: 'OP-01' });
  assert.equal(s2.ragAnswer, null);
});

test('再生は指示時刻順に進み、未指示の取引は操作できない', () => {
  let s = initialState();
  assert.equal(revealedTxs(s).length, 0);
  s = reducer(s, { type: 'REPLAY_NEXT' });
  assert.equal(s.selectedTxId, 'W01');
  assert.equal(simClock(s), findWithdrawal('W01').instructedAt);
  s = reducer(s, { type: 'SELECT_TX', txId: 'W03' });
  s = reducer(s, { type: 'FIRST_REVIEW', choice: '保留継続', reason: 'x' });
  assert.equal(s.message?.text, 'まだ指示されていない取引です。');
  const times = WITHDRAWALS.map((w) => w.instructedAt);
  assert.deepEqual([...times].sort(), times);
});

test('リセット後に操作履歴が消え、同じシナリオを再演できる', () => {
  const script: Action[] = [
    ...toW01,
    { type: 'FIRST_REVIEW', choice: '保留継続', reason: '高額・新規端末' },
    { type: 'SET_ACTOR', actorId: 'OP-02' },
    { type: 'SECOND_REVIEW', choice: '保留継続', reason: '同意' },
    { type: 'PREVIEW_NOTICE' },
    { type: 'SEND_NOTICE' },
  ];
  const first = run(script);
  const reset = reducer(first, { type: 'RESET' });
  assert.deepEqual(reset, initialState());
  assert.equal(reset.events.some((e) => e.action !== 'SCREENED'), false);
  const second = run(script, reset);
  assert.deepEqual(second.events, first.events, '同じ操作で同じ記録（時刻も同一）');
});
