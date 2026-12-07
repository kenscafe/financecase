// 二者確認・顧客通知・事後点検の状態遷移。状態は追記専用の操作記録から導出する。
import { addMinutes, maxIso, toMs } from './clock.ts';
import { BASELINE_CONDITIONS, HISTORICAL_TIMINGS, REVIEW_AT, SYSTEM_ACTOR_ID, WITHDRAWALS, findWithdrawal, mockRecipient } from './data.ts';
import { RULE_VERSION, conditionLabel, screen } from './scoring.ts';
import type { Actor, Decision, DemoEvent, EventAction, ReviewChoice, ScreeningResult } from './types.ts';

export type CaseStatus =
  | '対象外'
  | '一次確認待ち'
  | '再確認待ち'
  | '確定：保留継続'
  | '確定：保留解除'
  | '再調査（保留継続）';

export interface ReviewRecord {
  actorId: string;
  choice: ReviewChoice;
  reason: string;
  at: string;
}

export interface CaseView {
  txId: string;
  screening: ScreeningResult;
  screenedAt: string;
  first?: ReviewRecord;
  second?: ReviewRecord;
  status: CaseStatus;
  decidedAt?: string;
  releasedAt?: string;
  previewedAt?: string;
  sentAt?: string;
  sentTo?: string;
  noticeText?: string;
  auditNotes: { actorId: string; text: string; at: string }[];
}

export type CommandResult = { ok: true; events: DemoEvent[] } | { ok: false; code: string; error: string };

export const NOTICE_TEXT_HOLD = '出金のお申し込みについて確認しています。取引状況はアプリ内でご確認ください。';
export const NOTICE_TEXT_RELEASE = '出金のお申し込みの確認が完了しました。取引状況はアプリ内でご確認ください。';

const STEP_MIN: Partial<Record<EventAction, number>> = {
  FIRST_REVIEW: 6,
  SECOND_REVIEW: 8,
  NOTICE_PREVIEWED: 2,
  NOTICE_SENT_MOCK: 1,
};

/** 初期状態の操作記録：全取引の当初判定（検知時点の利用条件で記録） */
export function initialEvents(): DemoEvent[] {
  return WITHDRAWALS.map((tx, i) => {
    const timing = HISTORICAL_TIMINGS.find((t) => t.txId === tx.id)!;
    const result = screen(tx, BASELINE_CONDITIONS);
    return {
      seq: i + 1,
      txId: tx.id,
      actorId: SYSTEM_ACTOR_ID,
      role: 'system' as const,
      at: timing.simDetectedAt,
      action: 'SCREENED' as const,
      detail: `${result.score}点・${result.decision}（${result.reasons.map((r) => r.label).join('、') || '該当ルールなし'}）`,
      ruleVersion: RULE_VERSION,
      dataCondition: conditionLabel(BASELINE_CONDITIONS),
      payload: { result: structuredClone(result) },
    };
  });
}

function ofTx(events: readonly DemoEvent[], txId: string): DemoEvent[] {
  return events.filter((e) => e.txId === txId);
}

export function recordedScreening(events: readonly DemoEvent[], txId: string): ScreeningResult {
  const e = ofTx(events, txId).find((x) => x.action === 'SCREENED');
  if (!e) throw new Error(`当初判定の記録がありません: ${txId}`);
  return e.payload!.result as ScreeningResult;
}

export function recordedDecision(events: readonly DemoEvent[], txId: string): Decision {
  return recordedScreening(events, txId).decision;
}

export function caseView(events: readonly DemoEvent[], txId: string): CaseView {
  const list = ofTx(events, txId);
  const scr = list.find((x) => x.action === 'SCREENED')!;
  const screening = scr.payload!.result as ScreeningResult;
  const toReview = (e?: DemoEvent): ReviewRecord | undefined =>
    e ? { actorId: e.actorId, choice: e.payload!.choice as ReviewChoice, reason: e.payload!.reason as string, at: e.at } : undefined;
  const first = toReview(list.find((x) => x.action === 'FIRST_REVIEW'));
  const second = toReview(list.find((x) => x.action === 'SECOND_REVIEW'));
  const decided = list.find((x) => x.action === 'CASE_DECIDED');
  const released = list.find((x) => x.action === 'HOLD_RELEASED');
  const preview = list.find((x) => x.action === 'NOTICE_PREVIEWED');
  const sent = list.find((x) => x.action === 'NOTICE_SENT_MOCK');

  let status: CaseStatus;
  if (screening.decision !== '要確認') status = '対象外';
  else if (!first) status = '一次確認待ち';
  else if (!second) status = '再確認待ち';
  else status = decided!.payload!.status as CaseStatus;

  return {
    txId,
    screening,
    screenedAt: scr.at,
    first,
    second,
    status,
    decidedAt: decided?.at,
    releasedAt: released?.at,
    previewedAt: preview?.at,
    sentAt: sent?.at,
    sentTo: sent?.payload?.to as string | undefined,
    noticeText: (sent?.payload?.text ?? preview?.payload?.text) as string | undefined,
    auditNotes: list
      .filter((x) => x.action === 'AUDIT_NOTE')
      .map((x) => ({ actorId: x.actorId, text: x.payload!.text as string, at: x.at })),
  };
}

/** 取引ごとのケース時計：その取引の最後の業務記録から固定分数だけ進める */
function nextCaseTime(events: readonly DemoEvent[], txId: string, action: EventAction): string {
  const last = ofTx(events, txId)
    .filter((e) => e.action !== 'AUDIT_NOTE')
    .reduce((acc, e) => maxIso(acc, e.at), '1970-01-01T00:00:00+09:00');
  return addMinutes(last, STEP_MIN[action] ?? 1);
}

function nextSeq(events: readonly DemoEvent[]): number {
  return events.reduce((m, e) => Math.max(m, e.seq), 0) + 1;
}

function fail(code: string, error: string): CommandResult {
  return { ok: false, code, error };
}

function baseEvent(
  events: readonly DemoEvent[],
  txId: string,
  actor: Actor,
  action: EventAction,
  at: string,
  detail: string,
  payload: Record<string, unknown>,
  seqOffset = 0,
): DemoEvent {
  return {
    seq: nextSeq(events) + seqOffset,
    txId,
    actorId: actor.id,
    role: actor.role,
    at,
    action,
    detail,
    ruleVersion: RULE_VERSION,
    dataCondition: conditionLabel(BASELINE_CONDITIONS),
    payload,
  };
}

export function firstReview(events: readonly DemoEvent[], txId: string, actor: Actor, choice: ReviewChoice, reason: string): CommandResult {
  if (actor.role !== 'operator') return fail('ROLE', '一次判断は一般担当のみ登録できます。');
  const cv = caseView(events, txId);
  if (cv.screening.decision !== '要確認') return fail('NOT_FLAGGED', 'この取引は要確認ではありません。');
  if (cv.first) return fail('ALREADY_FIRST', '一次判断は登録済みです。');
  if (!reason.trim()) return fail('NO_REASON', '理由を入力してください。');
  const at = nextCaseTime(events, txId, 'FIRST_REVIEW');
  return {
    ok: true,
    events: [baseEvent(events, txId, actor, 'FIRST_REVIEW', at, `一次判断：${choice}（${reason.trim()}）`, { choice, reason: reason.trim() })],
  };
}

export function secondReview(events: readonly DemoEvent[], txId: string, actor: Actor, choice: ReviewChoice, reason: string): CommandResult {
  if (actor.role !== 'operator') return fail('ROLE', '再確認は一般担当のみ登録できます。');
  const cv = caseView(events, txId);
  if (cv.screening.decision !== '要確認') return fail('NOT_FLAGGED', 'この取引は要確認ではありません。');
  if (!cv.first) return fail('NO_FIRST', '一次判断の前に再確認は登録できません。');
  if (cv.second) return fail('ALREADY_SECOND', '再確認は登録済みです。');
  if (cv.first.actorId === actor.id) return fail('SAME_ACTOR', '同一担当者による二回目の確認はできません。別の担当者に切り替えてください。');
  if (!reason.trim()) return fail('NO_REASON', '理由を入力してください。');
  const at = nextCaseTime(events, txId, 'SECOND_REVIEW');
  const agree = cv.first.choice === choice;
  const status: CaseStatus = !agree ? '再調査（保留継続）' : choice === '保留継続' ? '確定：保留継続' : '確定：保留解除';
  const out: DemoEvent[] = [
    baseEvent(events, txId, actor, 'SECOND_REVIEW', at, `再確認：${choice}（${reason.trim()}）`, { choice, reason: reason.trim() }),
    baseEvent(events, txId, actor, 'CASE_DECIDED', at, agree ? `二者一致：${status}` : `二者不一致のため${status}`, { status, agree }, 1),
  ];
  if (status === '確定：保留解除') {
    out.push(baseEvent(events, txId, actor, 'HOLD_RELEASED', at, '保留を解除（模擬）', {}, 2));
  }
  return { ok: true, events: out };
}

export function noticeTextFor(cv: CaseView): string {
  return cv.status === '確定：保留解除' ? NOTICE_TEXT_RELEASE : NOTICE_TEXT_HOLD;
}

export function previewNotice(events: readonly DemoEvent[], txId: string, actor: Actor): CommandResult {
  if (actor.role !== 'operator') return fail('ROLE', '通知は一般担当のみ操作できます。');
  const cv = caseView(events, txId);
  if (!cv.first || !cv.second) return fail('NOT_REVIEWED', '二者確認の完了前に通知はできません。');
  if (cv.previewedAt) return { ok: true, events: [] };
  const at = nextCaseTime(events, txId, 'NOTICE_PREVIEWED');
  const text = noticeTextFor(cv);
  return { ok: true, events: [baseEvent(events, txId, actor, 'NOTICE_PREVIEWED', at, '通知文をプレビュー', { text })] };
}

export function sendNotice(events: readonly DemoEvent[], txId: string, actor: Actor): CommandResult {
  if (actor.role !== 'operator') return fail('ROLE', '通知は一般担当のみ操作できます。');
  const cv = caseView(events, txId);
  if (!cv.first || !cv.second) return fail('NOT_REVIEWED', '二者確認の完了前に通知はできません。');
  if (cv.sentAt) return fail('DUPLICATE', 'この通知は模擬送信済みです（重複登録しません）。');
  if (!cv.previewedAt) return fail('NO_PREVIEW', '先に通知文をプレビューしてください。');
  const at = nextCaseTime(events, txId, 'NOTICE_SENT_MOCK');
  const to = mockRecipient(findWithdrawal(txId).pseudonymId);
  const text = noticeTextFor(cv);
  return {
    ok: true,
    events: [baseEvent(events, txId, actor, 'NOTICE_SENT_MOCK', at, `架空宛先 ${to} へ模擬送信（実配信なし）`, { to, text })],
  };
}

export function addAuditNote(events: readonly DemoEvent[], txId: string, actor: Actor, text: string): CommandResult {
  if (actor.role !== 'supervisor') return fail('ROLE', '所見はスーパーバイザーのみ追記できます。');
  if (!text.trim()) return fail('NO_TEXT', '所見を入力してください。');
  const notes = events.filter((e) => e.action === 'AUDIT_NOTE').length;
  const at = addMinutes(REVIEW_AT, 5 * (notes + 1));
  return { ok: true, events: [baseEvent(events, txId, actor, 'AUDIT_NOTE', at, `事後点検の所見：${text.trim()}`, { text: text.trim() })] };
}

/** 時系列表示用：取引ごとのイベント（指示を先頭に） */
export interface TimelineRow {
  at: string;
  label: string;
  actor: string;
  role: string;
  ruleVersion?: string;
  dataCondition?: string;
  kind: string;
  payload?: Record<string, unknown>;
}

export function timeline(events: readonly DemoEvent[], txId: string): TimelineRow[] {
  const tx = findWithdrawal(txId);
  const rows = [
    {
      at: tx.instructedAt,
      label: `出金指示 ${tx.amount.toLocaleString('ja-JP')}円（仮名ID ${tx.pseudonymId}）`,
      actor: tx.pseudonymId,
      role: 'customer',
      kind: 'INSTRUCTED',
      payload: { amount: tx.amount, pseudonymId: tx.pseudonymId } as Record<string, unknown>,
    },
    ...ofTx(events, txId).map((e) => ({
      at: e.at,
      label: e.detail,
      actor: e.actorId,
      role: e.role,
      ruleVersion: e.ruleVersion,
      dataCondition: e.dataCondition,
      kind: e.action,
      payload: e.payload,
    })),
  ];
  return (rows as TimelineRow[]).sort((a, b) => toMs(a.at) - toMs(b.at));
}
