// 表示言語の切替：訳語の欠落がないこと、切替が記録・判定に影響しないこと。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACTORS } from '../../src/domain/data.ts';
import { PERIODS } from '../../src/domain/metrics.ts';
import { pocProposal } from '../../src/domain/poc.ts';
import { POLICIES } from '../../src/domain/policies.ts';
import { RAG_QUESTIONS } from '../../src/domain/rag.ts';
import { initialState, reducer, type Action, type AppState } from '../../src/domain/state.ts';
import { NOTICE_TEXT_HOLD, NOTICE_TEXT_RELEASE, timeline } from '../../src/domain/workflow.ts';
import {
  ACTOR_EN, CLAUSE_EN, MESSAGE_EN, NOTICE_EN, PERIOD_EN, POC_EN, POLICY_TITLE_EN, QUESTION_EN, UI, t, timelineText, rateText, durationText, yenText,
} from '../../src/i18n.ts';
import { rate } from '../../src/domain/metrics.ts';

test('UI文言は日英で同じキーを持ち、英語に日本語が残っていない', () => {
  assert.deepEqual(Object.keys(UI.en).sort(), Object.keys(UI.ja).sort());
  for (const [k, v] of Object.entries(UI.en)) {
    assert.ok(v.trim(), k);
    assert.doesNotMatch(v, /[぀-ヿ一-龯]/, `英語文言に日本語: ${k}`);
  }
});

test('規程・問い・申請案・期間・実行者・通知文に英訳がある', () => {
  for (const d of POLICIES) {
    assert.ok(POLICY_TITLE_EN[d.docId], d.docId);
    for (const c of d.clauses) assert.ok(CLAUSE_EN[`${d.docId}@${d.version}#${c.no}`], `${d.docId}@${d.version}#${c.no}`);
  }
  for (const q of RAG_QUESTIONS) assert.ok(QUESTION_EN[q.id], q.id);
  for (const r of pocProposal({ deviceAllowed: true })) assert.ok(POC_EN[r.key], r.key);
  assert.ok(POC_EN.device.proposalOff);
  for (const p of PERIODS) assert.ok(PERIOD_EN[p.label], p.label);
  for (const a of ACTORS) assert.ok(ACTOR_EN[a.id], a.id);
  assert.ok(NOTICE_EN[NOTICE_TEXT_HOLD] && NOTICE_EN[NOTICE_TEXT_RELEASE]);
});

const script: Action[] = [
  { type: 'REPLAY_NEXT' },
  { type: 'FIRST_REVIEW', choice: '保留継続', reason: '短時間に出金が続いている' },
  { type: 'SET_ACTOR', actorId: 'OP-02' },
  { type: 'SECOND_REVIEW', choice: '解除推奨', reason: '通常の利用傾向と一致する' },
  { type: 'PREVIEW_NOTICE' },
  { type: 'SEND_NOTICE' },
  { type: 'SEND_NOTICE' },
];

test('操作で出るメッセージコードはすべて英訳がある', () => {
  let s: AppState = initialState();
  const codes = new Set<string>();
  for (const a of [...script, { type: 'SET_DEVICE_ALLOWED', allowed: false } as Action, { type: 'SELECT_TX', txId: 'W09' } as Action, { type: 'FIRST_REVIEW', choice: '保留継続', reason: 'x' } as Action]) {
    s = reducer(s, a);
    if (s.message) codes.add(s.message.code);
  }
  for (const c of ['NO_FIRST', 'SAME_ACTOR', 'NOT_REVIEWED', 'ROLE', 'NOT_FLAGGED', 'ALREADY_FIRST', 'ALREADY_SECOND', 'NO_REASON', 'NO_PREVIEW', 'NO_TEXT', 'NO_TX']) codes.add(c);
  for (const c of codes) assert.ok(MESSAGE_EN[c], c);
});

test('言語を切り替えても操作記録・判定は変わらず、「最初から」でも言語は維持', () => {
  const ja = script.reduce(reducer, initialState());
  const en = script.reduce(reducer, reducer(initialState(), { type: 'SET_LANG', lang: 'en' }));
  assert.deepEqual(en.events, ja.events);
  const toggled = reducer(ja, { type: 'SET_LANG', lang: 'en' });
  assert.deepEqual(toggled.events, ja.events);
  assert.equal(toggled.lang, 'en');
  const reset = reducer(toggled, { type: 'RESET' });
  assert.equal(reset.lang, 'en');
  assert.deepEqual(reset.events, initialState().events);
});

test('時系列・指標・金額・時間の英語表示', () => {
  const s = script.reduce(reducer, initialState());
  const rows = timeline(s.events, 'W01').map((r) => timelineText('en', r));
  assert.match(rows[0], /^Withdrawal instruction ¥800,000/);
  assert.match(rows[1], /70 pts · Review required \(Amount of ¥500,000 or more, Instructed from a new device\)/);
  assert.match(rows.join('\n'), /First review: Keep hold \(Repeated withdrawals in a short time\)/);
  assert.match(rows.join('\n'), /Disagreement → Re-investigation \(hold kept\)/);
  for (const r of rows) assert.doesNotMatch(r, /[぀-ヿ一-龯]/, r);
  assert.equal(rateText('en', rate(3, 5)), '60% (3/5)');
  assert.equal(rateText('en', rate(0, 0)), 'No cases to calculate');
  assert.equal(rateText('ja', rate(3, 5)), '60%（3/5件）');
  assert.equal(durationText('en', 17), '17 min');
  assert.equal(durationText('ja', 17), '17分');
  assert.equal(yenText('en', 800000), '¥800,000');
  assert.equal(t('en', 'points', { n: 70 }), '70 pts');
});
