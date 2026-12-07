// 受入条件3・4：二者確認と通知の拒否条件、不一致時の再調査、監査前の追跡。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findActor } from '../../src/domain/data.ts';
import { caseView, firstReview, initialEvents, previewNotice, secondReview, sendNotice, timeline, addAuditNote, type CommandResult } from '../../src/domain/workflow.ts';
import type { DemoEvent } from '../../src/domain/types.ts';

const A = findActor('OP-01');
const B = findActor('OP-02');
const SV = findActor('SV-01');
const DO = findActor('DO-01');

function apply(events: DemoEvent[], r: CommandResult): DemoEvent[] {
  assert.ok(r.ok, r.ok ? '' : r.error);
  return [...events, ...(r as { ok: true; events: DemoEvent[] }).events];
}

test('一次判断前の二次確認を拒否する', () => {
  const r = secondReview(initialEvents(), 'W01', B, '保留継続', '理由');
  assert.equal(r.ok, false);
  assert.equal(!r.ok && r.code, 'NO_FIRST');
});

test('同一担当者による二回目の確認を拒否する', () => {
  let ev = apply(initialEvents(), firstReview(initialEvents(), 'W01', A, '保留継続', '新規端末かつ高額'));
  const same = secondReview(ev, 'W01', A, '保留継続', '同じ人');
  assert.equal(!same.ok && same.code, 'SAME_ACTOR');
  const again = firstReview(ev, 'W01', A, '解除推奨', '再登録');
  assert.equal(!again.ok && again.code, 'ALREADY_FIRST');
  ev = apply(ev, secondReview(ev, 'W01', B, '保留継続', '同意'));
  assert.equal(caseView(ev, 'W01').status, '確定：保留継続');
});

test('二者確認前の通知（プレビュー・送信）を拒否する', () => {
  const ev0 = initialEvents();
  assert.equal((previewNotice(ev0, 'W01', A) as { code: string }).code, 'NOT_REVIEWED');
  assert.equal((sendNotice(ev0, 'W01', A) as { code: string }).code, 'NOT_REVIEWED');
  const ev1 = apply(ev0, firstReview(ev0, 'W01', A, '保留継続', '理由'));
  assert.equal((previewNotice(ev1, 'W01', A) as { code: string }).code, 'NOT_REVIEWED');
  assert.equal((sendNotice(ev1, 'W01', A) as { code: string }).code, 'NOT_REVIEWED');
});

test('二重クリックで同じ通知を重複登録しない', () => {
  let ev = initialEvents();
  ev = apply(ev, firstReview(ev, 'W01', A, '保留継続', '理由'));
  ev = apply(ev, secondReview(ev, 'W01', B, '保留継続', '理由'));
  assert.equal((sendNotice(ev, 'W01', A) as { code: string }).code, 'NO_PREVIEW');
  ev = apply(ev, previewNotice(ev, 'W01', A));
  ev = apply(ev, previewNotice(ev, 'W01', A)); // 2回目のプレビューは記録を増やさない
  const first = sendNotice(ev, 'W01', A);
  const ev2 = apply(ev, first);
  const second = sendNotice(ev2, 'W01', A);
  assert.equal(second.ok, false);
  assert.equal(!second.ok && second.code, 'DUPLICATE');
  assert.equal(ev2.filter((e) => e.action === 'NOTICE_SENT_MOCK').length, 1);
  assert.equal(ev2.filter((e) => e.action === 'NOTICE_PREVIEWED').length, 1);
  const cv = caseView(ev2, 'W01');
  assert.match(cv.sentTo!, /\.example\.invalid$/);
  assert.equal(cv.noticeText, '出金のお申し込みについて確認しています。取引状況はアプリ内でご確認ください。');
});

test('不一致は再調査扱い（保留継続）となり、監査役の点検前でも二者の判断と通知を追跡できる', () => {
  let ev = initialEvents();
  ev = apply(ev, firstReview(ev, 'W02', A, '保留継続', '新規端末かつ高額'));
  ev = apply(ev, secondReview(ev, 'W02', B, '解除推奨', '本人確認済みの端末変更'));
  const cv = caseView(ev, 'W02');
  assert.equal(cv.status, '再調査（保留継続）');
  assert.equal(cv.releasedAt, undefined);
  ev = apply(ev, previewNotice(ev, 'W02', A));
  ev = apply(ev, sendNotice(ev, 'W02', A));
  assert.equal(ev.some((e) => e.action === 'AUDIT_NOTE'), false);
  const kinds = timeline(ev, 'W02').map((r) => r.kind);
  assert.deepEqual(kinds, ['INSTRUCTED', 'SCREENED', 'FIRST_REVIEW', 'SECOND_REVIEW', 'CASE_DECIDED', 'NOTICE_PREVIEWED', 'NOTICE_SENT_MOCK']);
  const rows = timeline(ev, 'W02');
  assert.ok(rows.find((r) => r.kind === 'FIRST_REVIEW')!.actor === 'OP-01');
  assert.ok(rows.find((r) => r.kind === 'SECOND_REVIEW')!.actor === 'OP-02');
});

test('二者一致の解除推奨で保留解除を記録し、解除通知文になる', () => {
  let ev = initialEvents();
  ev = apply(ev, firstReview(ev, 'W02', A, '解除推奨', '本人確認済み'));
  ev = apply(ev, secondReview(ev, 'W02', B, '解除推奨', '同意'));
  const cv = caseView(ev, 'W02');
  assert.equal(cv.status, '確定：保留解除');
  assert.ok(cv.releasedAt);
  ev = apply(ev, previewNotice(ev, 'W02', A));
  assert.match(caseView(ev, 'W02').noticeText!, /確認が完了しました/);
});

test('要確認でない取引・権限外ロール・空の理由は拒否する', () => {
  const ev = initialEvents();
  assert.equal((firstReview(ev, 'W04', A, '保留継続', 'x') as { code: string }).code, 'NOT_FLAGGED');
  assert.equal((firstReview(ev, 'W01', SV, '保留継続', 'x') as { code: string }).code, 'ROLE');
  assert.equal((firstReview(ev, 'W01', DO, '保留継続', 'x') as { code: string }).code, 'ROLE');
  assert.equal((firstReview(ev, 'W01', A, '保留継続', '  ') as { code: string }).code, 'NO_REASON');
});

test('監査所見は追記のみで元記録を書き換えない', () => {
  let ev = initialEvents();
  ev = apply(ev, firstReview(ev, 'W01', A, '保留継続', '理由'));
  const snapshot = structuredClone(ev);
  assert.equal((addAuditNote(ev, 'W01', A, '所見') as { code: string }).code, 'ROLE');
  const after = apply(ev, addAuditNote(ev, 'W01', SV, '二者確認待ちのまま。要フォロー'));
  assert.deepEqual(after.slice(0, snapshot.length), snapshot);
  assert.equal(caseView(after, 'W01').auditNotes.length, 1);
});

test('操作記録に取引ID・実行者ID・役割・時刻・操作内容・判定版・利用条件が入る', () => {
  let ev = initialEvents();
  ev = apply(ev, firstReview(ev, 'W01', A, '保留継続', '理由'));
  const e = ev.at(-1)!;
  for (const k of ['txId', 'actorId', 'role', 'at', 'action', 'ruleVersion', 'dataCondition'] as const) {
    assert.ok(e[k], k);
  }
  assert.equal(e.role, 'operator');
});
