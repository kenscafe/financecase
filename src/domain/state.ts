// アプリ全体の状態とリデューサー（純粋関数）。状態はメモリ内のみで、再読込・「最初から」で初期化。
import { BASELINE_CONDITIONS, REVIEW_AT, WITHDRAWALS, findActor } from './data.ts';
import { askPolicy, type RagAnswer } from './rag.ts';
import type { DataUseConditions, DemoEvent, ReviewChoice } from './types.ts';
import { addAuditNote, firstReview, initialEvents, previewNotice, secondReview, sendNotice, type CommandResult } from './workflow.ts';
import { toMs } from './clock.ts';

export type Tab = 'A' | 'B' | 'C';
export type Lang = 'ja' | 'en';

export interface Message {
  kind: 'error' | 'info' | 'success';
  /** 表示言語の切替に使うメッセージコード */
  code: string;
  /** 日本語の文面（記録・テスト用） */
  text: string;
}

export interface AppState {
  /** 表示言語。表示だけに影響し、記録・判定には影響しない */
  lang: Lang;
  tab: Tab;
  actorId: string;
  events: DemoEvent[];
  /** データオーナーが選んだ現在の利用条件（仮想比較にのみ使う） */
  conditions: DataUseConditions;
  /** -1: 再生前、0..n-1: 再生中の取引、n: 振り返り */
  replayIndex: number;
  playing: boolean;
  selectedTxId: string | null;
  ragAnswer: RagAnswer | null;
  message: Message | null;
}

export type Action =
  | { type: 'RESET' }
  | { type: 'SET_LANG'; lang: Lang }
  | { type: 'SET_TAB'; tab: Tab }
  | { type: 'SET_ACTOR'; actorId: string }
  | { type: 'SELECT_TX'; txId: string }
  | { type: 'REPLAY_NEXT' }
  | { type: 'REPLAY_PLAY' }
  | { type: 'REPLAY_PAUSE' }
  | { type: 'REPLAY_FINISH' }
  | { type: 'SET_DEVICE_ALLOWED'; allowed: boolean }
  | { type: 'FIRST_REVIEW'; choice: ReviewChoice; reason: string }
  | { type: 'SECOND_REVIEW'; choice: ReviewChoice; reason: string }
  | { type: 'PREVIEW_NOTICE' }
  | { type: 'SEND_NOTICE' }
  | { type: 'AUDIT_NOTE'; text: string }
  | { type: 'ASK_RAG'; questionId: string }
  | { type: 'DISMISS_MESSAGE' };

export const SCENARIO_START = '2026-11-01T00:00:00+09:00';

export function initialState(): AppState {
  return {
    lang: 'ja',
    tab: 'A',
    actorId: 'OP-01',
    events: initialEvents(),
    conditions: { ...BASELINE_CONDITIONS },
    replayIndex: -1,
    playing: false,
    selectedTxId: null,
    ragAnswer: null,
    message: null,
  };
}

/** 固定シミュレーション時計 */
export function simClock(state: Pick<AppState, 'replayIndex'>): string {
  if (state.replayIndex < 0) return SCENARIO_START;
  if (state.replayIndex >= WITHDRAWALS.length) return REVIEW_AT;
  return WITHDRAWALS[state.replayIndex].instructedAt;
}

export function isReview(state: Pick<AppState, 'replayIndex'>): boolean {
  return state.replayIndex >= WITHDRAWALS.length;
}

/** 時計の時点までに指示された取引 */
export function revealedTxs(state: Pick<AppState, 'replayIndex'>) {
  const clock = toMs(simClock(state));
  return WITHDRAWALS.filter((w) => toMs(w.instructedAt) <= clock);
}

function applyCommand(state: AppState, result: CommandResult, successCode: string, success: string): AppState {
  if (!result.ok) {
    return { ...state, message: { kind: result.code === 'DUPLICATE' ? 'info' : 'error', code: result.code, text: result.error } };
  }
  return {
    ...state,
    events: [...state.events, ...result.events],
    message: result.events.length ? { kind: 'success', code: successCode, text: success } : state.message,
  };
}

function requireTx(state: AppState): string | Message {
  if (!state.selectedTxId) return { kind: 'error', code: 'NO_TX', text: '取引を選択してください。' };
  if (!revealedTxs(state).some((t) => t.id === state.selectedTxId)) {
    return { kind: 'error', code: 'NOT_REVEALED', text: 'まだ指示されていない取引です。' };
  }
  return state.selectedTxId;
}

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'RESET':
      // 表示言語は表示設定のため維持し、シナリオ状態だけを初期化する
      return { ...initialState(), lang: state.lang };
    case 'SET_LANG':
      return { ...state, lang: action.lang };
    case 'SET_TAB':
      return { ...state, tab: action.tab, message: null };
    case 'SET_ACTOR':
      // 役割変更時は前の回答を消去する（要件5C）
      return { ...state, actorId: action.actorId, ragAnswer: null, message: null };
    case 'SELECT_TX':
      return { ...state, selectedTxId: action.txId, ragAnswer: null, message: null };
    case 'REPLAY_NEXT': {
      if (isReview(state)) return { ...state, playing: false };
      const idx = state.replayIndex + 1;
      const done = idx >= WITHDRAWALS.length;
      return {
        ...state,
        replayIndex: idx,
        playing: done ? false : state.playing,
        selectedTxId: done ? state.selectedTxId : WITHDRAWALS[idx].id,
        ragAnswer: null,
      };
    }
    case 'REPLAY_PLAY':
      if (isReview(state)) return state;
      return { ...state, playing: true };
    case 'REPLAY_PAUSE':
      return { ...state, playing: false };
    case 'REPLAY_FINISH':
      return { ...state, replayIndex: WITHDRAWALS.length, playing: false };
    case 'SET_DEVICE_ALLOWED': {
      if (findActor(state.actorId).role !== 'owner') {
        return { ...state, message: { kind: 'error', code: 'OWNER_ONLY', text: 'データ利用条件はデータオーナーのみ切り替えられます。' } };
      }
      // 記録済みの判断・時刻（events）には一切触れない
      return { ...state, conditions: { deviceAllowed: action.allowed }, message: null };
    }
    case 'FIRST_REVIEW':
    case 'SECOND_REVIEW':
    case 'PREVIEW_NOTICE':
    case 'SEND_NOTICE':
    case 'AUDIT_NOTE': {
      const tx = requireTx(state);
      if (typeof tx !== 'string') return { ...state, message: tx };
      const actor = findActor(state.actorId);
      switch (action.type) {
        case 'FIRST_REVIEW':
          return applyCommand(state, firstReview(state.events, tx, actor, action.choice, action.reason), 'OK_FIRST', '一次判断を登録しました。');
        case 'SECOND_REVIEW':
          return applyCommand(state, secondReview(state.events, tx, actor, action.choice, action.reason), 'OK_SECOND', '再確認を登録しました。');
        case 'PREVIEW_NOTICE':
          return applyCommand(state, previewNotice(state.events, tx, actor), 'OK_PREVIEW', '通知文をプレビューしました。');
        case 'SEND_NOTICE':
          return applyCommand(state, sendNotice(state.events, tx, actor), 'OK_SEND', '架空宛先へ模擬送信しました（実配信なし）。');
        case 'AUDIT_NOTE':
          return applyCommand(state, addAuditNote(state.events, tx, actor, action.text), 'OK_AUDIT', '所見を追記しました（元記録は変更していません）。');
      }
      return state;
    }
    case 'ASK_RAG': {
      const tx = requireTx(state);
      if (typeof tx !== 'string') return { ...state, message: tx };
      const actor = findActor(state.actorId);
      const tw = WITHDRAWALS.find((w) => w.id === tx)!;
      return { ...state, ragAnswer: askPolicy(action.questionId, actor.role, tw), message: null };
    }
    case 'DISMISS_MESSAGE':
      return { ...state, message: null };
  }
}
