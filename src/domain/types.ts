// ドメイン型定義。氏名・口座番号・電話番号・実メールアドレスは意図的に持たない（要件6）。

/** 出金指示（合成データ）。判定関数にはここから許可済み項目だけを抜き出して渡す。 */
export interface Withdrawal {
  id: string;
  /** 仮名ID（実顧客IDではない） */
  pseudonymId: string;
  /** 指示時刻（ISO 8601, +09:00） */
  instructedAt: string;
  /** 金額（円） */
  amount: number;
  /** 直近1時間の出金回数（今回を除く） */
  recentCount1h: number;
  /** 新規端末フラグ */
  newDevice: boolean;
}

export type Outcome = '不正確定' | '正当' | '未確定';

/** 事後ラベル。取引とは別レコードで保持し、判定関数には渡さない。 */
export interface OutcomeLabel {
  txId: string;
  outcome: Outcome;
  /** 確定時刻。未確定は null */
  confirmedAt: string | null;
}

/** 比較用の過去の送金時刻と模擬検知時刻（取引とは別レコード）。 */
export interface HistoricalTiming {
  txId: string;
  /** 当時、実際に送金処理が行われた時刻 */
  transferredAt: string;
  /** 本デモのスクリーニングが検知結果を出した模擬時刻 */
  simDetectedAt: string;
}

/** データ利用条件 */
export interface DataUseConditions {
  /** 端末情報の利用を許可するか */
  deviceAllowed: boolean;
}

/** 判定関数への入力。端末項目は利用許可時のみ存在する。 */
export interface ScreeningInput {
  amount: number;
  recentCount1h: number;
  newDevice?: boolean;
}

export type Decision = '要確認' | '通常';

export interface ScoreReason {
  code: 'AMOUNT' | 'VELOCITY' | 'NEW_DEVICE';
  label: string;
  points: number;
  /** 端末由来の理由か */
  deviceDerived: boolean;
}

export interface ScreeningResult {
  score: number;
  decision: Decision;
  reasons: ScoreReason[];
  /** 判定に使用した項目名 */
  usedFields: string[];
  ruleVersion: string;
}

export type Role = 'operator' | 'supervisor' | 'owner';

export interface Actor {
  id: string;
  role: Role;
  label: string;
}

export type ReviewChoice = '保留継続' | '解除推奨';

export type EventAction =
  | 'SCREENED'
  | 'FIRST_REVIEW'
  | 'SECOND_REVIEW'
  | 'CASE_DECIDED'
  | 'HOLD_RELEASED'
  | 'NOTICE_PREVIEWED'
  | 'NOTICE_SENT_MOCK'
  | 'AUDIT_NOTE';

/** 追記専用の操作記録 */
export interface DemoEvent {
  seq: number;
  txId: string;
  actorId: string;
  role: Role | 'system';
  at: string;
  action: EventAction;
  detail: string;
  /** 参照した判定版 */
  ruleVersion: string;
  /** 参照したデータ利用条件 */
  dataCondition: string;
  /** 構造化データ（判定結果・判断内容など） */
  payload?: Record<string, unknown>;
}

export interface PolicyClause {
  no: string;
  title: string;
  text: string;
  /** 照会の問いとの対応付けに使うタグ */
  tags: string[];
}

export interface PolicyDocument {
  docId: string;
  title: string;
  version: string;
  effectiveFrom: string; // YYYY-MM-DD（この日から有効）
  expiresOn: string | null; // YYYY-MM-DD（この日から無効）。null は失効なし
  viewableRoles: Role[];
  clauses: PolicyClause[];
}
