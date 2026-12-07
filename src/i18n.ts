// 表示言語（日本語／English）。表示だけを切り替え、操作記録・判定・規程データ（日本語の正本）は変更しない。
import type { Lang } from './domain/state.ts';
import type { CaseStatus } from './domain/workflow.ts';
import type { VisibleOutcome, Rate } from './domain/metrics.ts';
import type { Decision, ReviewChoice, ScoreReason } from './domain/types.ts';

export type { Lang };

const JA = {
  banner: '合成データによるデモ ｜ 本番出金・実通知・実顧客データ・外部LLM・実認証は使用していません',
  appTitle: '不正出金対策デモ（Dell AIDP を想定したデータ層）',
  simTime: 'シミュレーション時刻',
  phaseBefore: '再生前',
  phaseReview: '振り返り（事後）',
  phasePlaying: '再生中 {n}/{total}',
  roleLabel: '表示上の役割（デモ操作）',
  langLabel: '表示言語',
  reset: '最初から',
  tabA: 'A. 取引履歴・データ利用条件',
  tabB: 'B. 二者確認・顧客通知',
  tabC: 'C. 監査・規程照会・申請案',
  tabsAria: '画面',
  msgError: '拒否',
  msgInfo: 'お知らせ',
  msgSuccess: '完了',
  close: '閉じる',
  footer: '表示上の役割切替はデモ操作です。本番の権限制御は別途検証します。数値・規程・顧客はすべて架空です。',
  // 画面A
  replayTitle: '取引の再生',
  replayLead: '指示時刻に沿って合成出金を順に再生します。結果が判明する前は「調査中」と表示します。',
  play: '▶ 再生',
  pause: '❚❚ 一時停止',
  next: '次の取引へ ⏭',
  finish: '最後まで進めて振り返る',
  periodTitle: '期間別の件数',
  colPeriod: '期間',
  colWithdrawals: '出金',
  colFraud: '不正確定',
  colFlagged: '要確認',
  periodNote: '要確認は記録済みの当初判定（{cond}）。不正確定はシミュレーション時刻までに判明した件数。',
  listTitle: '取引一覧（{n}/{total}件）',
  listEmpty: '「再生」または「次の取引へ」で開始します。',
  colTime: '指示時刻',
  colAmount: '金額',
  colInitial: '当初判定',
  colOutcome: '後日の結果',
  detailTitle: '{id} の判定根拠',
  pseudonym: '仮名ID',
  inputsTitle: '出金指示時点で使える項目',
  amount: '金額',
  recent: '直近1時間の出金回数（今回を除く）',
  recentValue: '{n}回',
  newDevice: '新規端末',
  deviceYes: 'はい（新規端末）',
  deviceNo: 'いいえ（既知端末）',
  deviceHidden: '利用不許可のため表示しません',
  recordedTitle: '記録済みの当初判定',
  ruleAndCond: 'ルール版 {rule} ／ 当時の利用条件：{cond}',
  afterFact: '後日判明する結果（判定には使用しない）',
  noRule: '該当ルールなし',
  points: '{n}点',
  conditionsTitle: 'データ利用条件と仮想比較',
  deviceSwitch: '端末情報（新規端末フラグ）の利用を許可',
  allowed: '許可',
  notAllowed: '不許可',
  ownerOnly: '切替はデータオーナー（DO-01）のみ。役割を切り替えてください。',
  virtualNote: '仮想比較です。既存の操作記録・当初の判定は上書きしません。',
  colRecorded: '当初判定（記録済）',
  colVirtual: '比較：現在の条件（{cond}）',
  condDeviceOn: '端末許可',
  condDeviceOff: '端末不許可',
  colVirtualReasons: '比較の理由',
  changed: '判定が変化',
  colMetric: '指標（合成データ）',
  colMetricRecorded: '当初条件（記録済）',
  colMetricVirtual: '現在の条件（仮想）',
  preTransfer: '送金前検知率',
  falsePositive: '誤検知率',
  population:
    '合成データ・母数：表示中の取引{total}件（不正確定{fraud}件・正当{legit}件・未確定／調査中{excluded}件は分母外）。送金前検知率＝送金前に検知できた不正確定÷不正確定。誤検知率＝要確認となった正当÷正当。実PoCの合格水準は関係者と合意します。',
  reviewTitle: '振り返り：確定結果と当時のスコア',
  colScoreThen: '当時のスコア',
  colConfirmed: '確定結果',
  colEval: '評価',
  evalPre: '送金前に検知',
  evalLate: '検知したが送金後',
  evalMissed: '見逃し',
  evalFp: '誤検知',
  evalNormal: '正常（通常扱い）',
  evalExcluded: '分母外（未確定）',
  latencyTitle: '対応時間（シミュレーション時計）',
  colCase: '要確認取引',
  colToNotice: '検知から模擬通知まで',
  colToRelease: '正当取引：検知から保留解除まで',
  incomplete: '未完了',
  notTarget: '対象外（正当と確定していない）',
  noTarget: '算出対象なし',
  rateText: '{pct}%（{num}/{den}件）',
  // 画面B
  casesTitle: '要確認取引（{n}件）',
  casesEmpty: 'まだ要確認の取引がありません。画面Aで再生してください。',
  pickCase: '左の一覧から要確認取引を選んでください。',
  caseTitle: '{id} の二者確認',
  operator: '操作者：{actor}（表示上の役割切替はデモ操作）',
  judgment: '判断',
  reasonPreset: '理由（定型から選択）',
  submitFirst: '一次判断として登録',
  submitSecond: '再確認として登録',
  reviewNote: '一次判断と再確認は別の担当者が独立して登録します。不一致の場合は保留継続・再調査になります。',
  firstTitle: '一次判断（担当者A）',
  secondTitle: '再確認（担当者B）',
  reviewer: '担当者',
  reason: '理由',
  time: '時刻',
  notRecorded: '未登録',
  noticeTitle: '顧客通知（模擬）',
  previewNotice: '通知文をプレビュー',
  sendNotice: '架空宛先へ模擬送信',
  sent: '✔ 模擬送信済み',
  recipient: '宛先（架空）：{to}',
  sentNote: '✔ {at} に架空宛先へ模擬送信を記録しました。実際の配信は行っていません。',
  needBoth: '二者の記録が揃うまで通知はできません。',
  // 画面C
  auditTargetTitle: '監査対象の取引',
  auditEmpty: '画面Aで再生すると取引を選べます。',
  timelineTitle: '{id} の記録（時系列）',
  colContent: '内容',
  colActor: '実行者・役割',
  colRuleCond: '判定版・利用条件',
  auditFormTitle: '事後点検の所見（追記のみ・元記録は変更しません）',
  auditPlaceholder: '例：二者の判断時刻と理由を確認。通知文は規程どおり。',
  auditSubmit: '所見を追記',
  auditOnly: '追記はスーパーバイザー（SV-01）のみ。',
  ragTitle: '規程照会（RAG の模擬）',
  ragRole: '閲覧ロール：',
  ragScope: ' ／ 取引日に有効な版だけを検索します。',
  ragAsk: '照会する',
  ragQuestion: '問い：{q} ／ 取引日 {date}',
  ragVersion: '第{v}版',
  ragEffective: '施行 {date}',
  ragExpires: ' ／ 失効 {date}',
  ragCandidates: '引用候補（閲覧可能かつ取引日に有効な条項 {n}件）',
  noBasis: '参照可能な根拠なし',
  pocTitle: 'PoC申請案',
  pocBadge: '申請案・未承認',
  pocNote: 'この表は6週間後のリスク委員会に向けた審査用の叩き台です。デモでの操作は実データの利用承認ではありません。',
  colItem: '項目',
  colProposal: '案',
  colAgreement: '合意状況',
  proposed: '案として提示',
  toDiscuss: '要協議',
  draft: '叩き台：{text}',
  pocFoot: '合格水準（検知率・誤検知率など）は、不正対策責任者・データオーナー・監査責任者と合意します。',
};

export type UiKey = keyof typeof JA;

const EN: Record<UiKey, string> = {
  banner: 'Demo with synthetic data | No live withdrawals, real notifications, real customer data, external LLMs or real authentication',
  appTitle: 'Fraudulent Withdrawal Countermeasures Demo (data layer modeled on Dell AIDP)',
  simTime: 'Simulation time',
  phaseBefore: 'Not started',
  phaseReview: 'Retrospective (after the fact)',
  phasePlaying: 'Replaying {n}/{total}',
  roleLabel: 'Displayed role (demo control)',
  langLabel: 'Language',
  reset: 'Start over',
  tabA: 'A. History & data-use conditions',
  tabB: 'B. Two-person review & notice',
  tabC: 'C. Audit, policy lookup & proposal',
  tabsAria: 'Screens',
  msgError: 'Rejected',
  msgInfo: 'Notice',
  msgSuccess: 'Done',
  close: 'Close',
  footer: 'Switching the displayed role is a demo control; production access control will be verified separately. All figures, policies and customers are fictitious.',
  replayTitle: 'Replay transactions',
  replayLead: 'Replays the synthetic withdrawals in order of instruction time. Outcomes not yet known are shown as "Under investigation".',
  play: '▶ Play',
  pause: '❚❚ Pause',
  next: 'Next transaction ⏭',
  finish: 'Jump to the end and review',
  periodTitle: 'Counts by period',
  colPeriod: 'Period',
  colWithdrawals: 'Withdrawals',
  colFraud: 'Confirmed fraud',
  colFlagged: 'Review required',
  periodNote: '"Review required" uses the recorded initial screening ({cond}). "Confirmed fraud" counts only outcomes known at the simulation time.',
  listTitle: 'Transactions ({n}/{total})',
  listEmpty: 'Press "Play" or "Next transaction" to start.',
  colTime: 'Instructed at',
  colAmount: 'Amount',
  colInitial: 'Initial screening',
  colOutcome: 'Later outcome',
  detailTitle: 'Screening basis for {id}',
  pseudonym: 'Pseudonym ID',
  inputsTitle: 'Fields available at instruction time',
  amount: 'Amount',
  recent: 'Withdrawals in the last hour (excluding this one)',
  recentValue: '{n}',
  newDevice: 'New device',
  deviceYes: 'Yes (new device)',
  deviceNo: 'No (known device)',
  deviceHidden: 'Hidden because use is not allowed',
  recordedTitle: 'Recorded initial screening',
  ruleAndCond: 'Rule version {rule} / conditions at the time: {cond}',
  afterFact: 'Outcome learned later (not used for screening)',
  noRule: 'No rule matched',
  points: '{n} pts',
  conditionsTitle: 'Data-use conditions & hypothetical comparison',
  deviceSwitch: 'Allow use of device info (new-device flag)',
  allowed: 'Allowed',
  notAllowed: 'Not allowed',
  ownerOnly: 'Only the data owner (DO-01) can switch this. Change the displayed role.',
  virtualNote: 'Hypothetical comparison. Existing records and the initial screening are not overwritten.',
  colRecorded: 'Initial screening (recorded)',
  colVirtual: 'Comparison: current conditions ({cond})',
  condDeviceOn: 'device allowed',
  condDeviceOff: 'device not allowed',
  colVirtualReasons: 'Comparison reasons',
  changed: 'Decision changes',
  colMetric: 'Metric (synthetic data)',
  colMetricRecorded: 'Initial conditions (recorded)',
  colMetricVirtual: 'Current conditions (hypothetical)',
  preTransfer: 'Pre-transfer detection rate',
  falsePositive: 'False-positive rate',
  population:
    'Synthetic data. Base: {total} transactions shown ({fraud} confirmed fraud, {legit} legitimate; {excluded} undetermined/under investigation excluded from denominators). Pre-transfer detection rate = confirmed fraud detected before transfer ÷ confirmed fraud. False-positive rate = legitimate flagged for review ÷ legitimate. Pass criteria for the real PoC will be agreed with stakeholders.',
  reviewTitle: 'Retrospective: confirmed outcomes vs. scores at the time',
  colScoreThen: 'Score at the time',
  colConfirmed: 'Confirmed outcome',
  colEval: 'Assessment',
  evalPre: 'Detected before transfer',
  evalLate: 'Detected, but after transfer',
  evalMissed: 'Missed',
  evalFp: 'False positive',
  evalNormal: 'Correct (treated as normal)',
  evalExcluded: 'Excluded (undetermined)',
  latencyTitle: 'Response times (simulation clock)',
  colCase: 'Flagged transaction',
  colToNotice: 'Detection → mock notice',
  colToRelease: 'Legitimate only: detection → hold released',
  incomplete: 'Not completed',
  notTarget: 'N/A (not confirmed legitimate)',
  noTarget: 'No cases to calculate',
  rateText: '{pct}% ({num}/{den})',
  casesTitle: 'Flagged transactions ({n})',
  casesEmpty: 'No flagged transactions yet. Replay on screen A.',
  pickCase: 'Select a flagged transaction from the list.',
  caseTitle: 'Two-person review: {id}',
  operator: 'Operator: {actor} (displayed role is a demo control)',
  judgment: 'Decision',
  reasonPreset: 'Reason (choose a template)',
  submitFirst: 'Record as first review',
  submitSecond: 'Record as second review',
  reviewNote: 'First and second reviews are recorded independently by different staff. If they disagree, the hold continues and the case is re-investigated.',
  firstTitle: 'First review (Staff A)',
  secondTitle: 'Second review (Staff B)',
  reviewer: 'Reviewer',
  reason: 'Reason',
  time: 'Time',
  notRecorded: 'Not recorded',
  noticeTitle: 'Customer notice (mock)',
  previewNotice: 'Preview notice',
  sendNotice: 'Mock-send to fictitious address',
  sent: '✔ Mock-sent',
  recipient: 'Recipient (fictitious): {to}',
  sentNote: '✔ Mock send to a fictitious address recorded at {at}. Nothing was actually delivered.',
  needBoth: 'Notices are blocked until both reviews are recorded.',
  auditTargetTitle: 'Transaction to audit',
  auditEmpty: 'Replay on screen A to choose a transaction.',
  timelineTitle: 'Record for {id} (timeline)',
  colContent: 'Entry',
  colActor: 'Actor / role',
  colRuleCond: 'Rule version / conditions',
  auditFormTitle: 'Post-hoc audit finding (append-only; original records are not changed)',
  auditPlaceholder: 'e.g. Checked both review times and reasons. Notice text follows policy.',
  auditSubmit: 'Add finding',
  auditOnly: 'Only the supervisor (SV-01) can add findings.',
  ragTitle: 'Policy lookup (mock RAG)',
  ragRole: 'Viewing role: ',
  ragScope: ' / searches only versions in force on the transaction date.',
  ragAsk: 'Look up',
  ragQuestion: 'Question: {q} / transaction date {date}',
  ragVersion: 'v{v}',
  ragEffective: 'effective {date}',
  ragExpires: ' / expires {date}',
  ragCandidates: 'Citation candidates (viewable and in force on the transaction date: {n})',
  noBasis: 'No accessible basis found',
  pocTitle: 'PoC proposal',
  pocBadge: 'Draft · not approved',
  pocNote: 'This table is a draft for the risk committee review in six weeks. Actions in this demo do not approve the use of real data.',
  colItem: 'Item',
  colProposal: 'Proposal',
  colAgreement: 'Agreement',
  proposed: 'Proposed',
  toDiscuss: 'To be discussed',
  draft: 'Draft: {text}',
  pocFoot: 'Pass criteria (detection rate, false-positive rate, etc.) will be agreed with the head of fraud prevention, the data owner and the head of audit.',
};

export const UI: Record<Lang, Record<UiKey, string>> = { ja: JA, en: EN };

export function t(lang: Lang, key: UiKey, vars: Record<string, string | number> = {}): string {
  return UI[lang][key].replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
}

/* ---------- ドメイン値の表示名 ---------- */

export const DECISION_EN: Record<Decision, string> = { 要確認: 'Review required', 通常: 'Normal' };
export const OUTCOME_EN: Record<VisibleOutcome, string> = {
  不正確定: 'Confirmed fraud',
  正当: 'Legitimate',
  未確定: 'Undetermined',
  調査中: 'Under investigation',
};
export const STATUS_EN: Record<CaseStatus, string> = {
  対象外: 'Not applicable',
  一次確認待ち: 'Awaiting first review',
  再確認待ち: 'Awaiting second review',
  '確定：保留継続': 'Decided: keep hold',
  '確定：保留解除': 'Decided: release hold',
  '再調査（保留継続）': 'Re-investigation (hold kept)',
};
export const CHOICE_EN: Record<ReviewChoice, string> = { 保留継続: 'Keep hold', 解除推奨: 'Recommend release' };
export const REASON_EN: Record<ScoreReason['code'], string> = {
  AMOUNT: 'Amount of ¥500,000 or more',
  VELOCITY: '2 or more withdrawals in the last hour',
  NEW_DEVICE: 'Instructed from a new device',
};
const ROLE: Record<Lang, Record<string, string>> = {
  ja: { operator: '一般担当', supervisor: '監査', owner: 'データオーナー', system: 'システム', customer: '顧客（仮名）' },
  en: { operator: 'Staff', supervisor: 'Audit', owner: 'Data owner', system: 'System', customer: 'Customer (pseudonym)' },
};
export const ACTOR_EN: Record<string, string> = {
  'OP-01': 'Staff A (OP-01)',
  'OP-02': 'Staff B (OP-02)',
  'SV-01': 'Supervisor / audit (SV-01)',
  'DO-01': 'Data owner (DO-01)',
};

export const decisionLabel = (lang: Lang, d: Decision) => (lang === 'en' ? DECISION_EN[d] : d);
export const outcomeLabel = (lang: Lang, o: VisibleOutcome) => (lang === 'en' ? OUTCOME_EN[o] : o);
export const statusLabel = (lang: Lang, s: CaseStatus) => (lang === 'en' ? STATUS_EN[s] : s);
export const choiceLabel = (lang: Lang, c: ReviewChoice) => (lang === 'en' ? CHOICE_EN[c] : c);
export const reasonLabel = (lang: Lang, r: ScoreReason) => (lang === 'en' ? REASON_EN[r.code] : r.label);
export const roleLabel = (lang: Lang, role: string) => ROLE[lang][role] ?? role;
export const actorLabel = (lang: Lang, id: string, jaLabel: string) => (lang === 'en' ? (ACTOR_EN[id] ?? id) : jaLabel);

export function yenText(lang: Lang, n: number): string {
  return lang === 'en' ? `¥${n.toLocaleString('en-US')}` : `${n.toLocaleString('ja-JP')}円`;
}

export function durationText(lang: Lang, minutes: number): string {
  if (lang === 'ja') {
    if (minutes < 60) return `${minutes}分`;
    if (minutes < 1440) return `${Math.floor(minutes / 60)}時間${minutes % 60 ? `${minutes % 60}分` : ''}`;
    const h = Math.floor((minutes % 1440) / 60);
    return `${Math.floor(minutes / 1440)}日${h ? `${h}時間` : ''}`;
  }
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`;
  const h = Math.floor((minutes % 1440) / 60);
  return `${Math.floor(minutes / 1440)} d${h ? ` ${h} h` : ''}`;
}

export function rateText(lang: Lang, r: Rate): string {
  if (r.denominator === 0) return t(lang, 'noTarget');
  const pct = Math.round((r.numerator / r.denominator) * 1000) / 10;
  return t(lang, 'rateText', { pct, num: r.numerator, den: r.denominator });
}

export function conditionText(lang: Lang, deviceAllowed: boolean): string {
  if (lang === 'ja') return deviceAllowed ? '端末情報：利用許可' : '端末情報：利用不許可';
  return deviceAllowed ? 'Device info: allowed' : 'Device info: not allowed';
}

/** 記録上の利用条件の文字列（日本語の正本）を表示言語に変換 */
export function recordedConditionText(lang: Lang, jaText: string): string {
  if (lang === 'ja') return jaText;
  if (jaText === '端末情報：利用許可') return 'Device info: allowed';
  if (jaText === '端末情報：利用不許可') return 'Device info: not allowed';
  return jaText;
}

export const PERIOD_EN: Record<string, string> = {
  '第1週（11/1〜11/7）': 'Week 1 (Nov 1–7)',
  '第2週（11/8〜11/14）': 'Week 2 (Nov 8–14)',
  '第3週（11/15〜11/21）': 'Week 3 (Nov 15–21)',
  '第4週（11/22〜11/28）': 'Week 4 (Nov 22–28)',
  '第5週（11/29〜11/30）': 'Week 5 (Nov 29–30)',
};
export const periodLabel = (lang: Lang, ja: string) => (lang === 'en' ? (PERIOD_EN[ja] ?? ja) : ja);

/* ---------- メッセージ ---------- */

export const MESSAGE_EN: Record<string, string> = {
  ROLE: 'Your current role is not permitted to perform this action.',
  NOT_FLAGGED: 'This transaction is not flagged for review.',
  ALREADY_FIRST: 'The first review has already been recorded.',
  NO_REASON: 'Enter a reason.',
  NO_FIRST: 'A second review cannot be recorded before the first review.',
  ALREADY_SECOND: 'The second review has already been recorded.',
  SAME_ACTOR: 'The same person cannot perform the second review. Switch to a different staff member.',
  NOT_REVIEWED: 'Notices are blocked until both reviews are recorded.',
  DUPLICATE: 'This notice has already been mock-sent (no duplicate recorded).',
  NO_PREVIEW: 'Preview the notice first.',
  NO_TEXT: 'Enter a finding.',
  NO_TX: 'Select a transaction.',
  NOT_REVEALED: 'This transaction has not been instructed yet.',
  OWNER_ONLY: 'Only the data owner can change data-use conditions.',
  OK_FIRST: 'First review recorded.',
  OK_SECOND: 'Second review recorded.',
  OK_PREVIEW: 'Notice previewed.',
  OK_SEND: 'Mock-sent to a fictitious address (no real delivery).',
  OK_AUDIT: 'Finding added (original records unchanged).',
};
export const messageText = (lang: Lang, code: string, jaText: string) => (lang === 'en' ? (MESSAGE_EN[code] ?? jaText) : jaText);

/* ---------- 通知文・定型理由 ---------- */

export const NOTICE_EN: Record<string, string> = {
  '出金のお申し込みについて確認しています。取引状況はアプリ内でご確認ください。':
    'We are reviewing your withdrawal request. Please check the transaction status in the app.',
  '出金のお申し込みの確認が完了しました。取引状況はアプリ内でご確認ください。':
    'The review of your withdrawal request is complete. Please check the transaction status in the app.',
};

export const PRESET_REASON_EN: Record<string, string> = {
  '高額かつ新規端末からの指示で、本人確認が取れていない': 'Large amount from a new device; identity not yet verified',
  '短時間に出金が続いている': 'Repeated withdrawals in a short time',
  '過去の不正パターンに近い': 'Resembles past fraud patterns',
  '登録済みの連絡先で本人確認が取れた': 'Identity verified via registered contact details',
  '端末変更の届出があり整合する': 'Consistent with a reported device change',
  '通常の利用傾向と一致する': 'Matches usual usage patterns',
};

/** 日本語の正本テキストを表示言語に変換（対応表にない自由記述はそのまま） */
export const fromJa = (lang: Lang, table: Record<string, string>, ja: string) => (lang === 'en' ? (table[ja] ?? ja) : ja);

/* ---------- 規程・照会（英訳は参考訳。正本は日本語） ---------- */

export const POLICY_TITLE_EN: Record<string, string> = {
  'POL-WD-001': 'Withdrawal Review Policy (fictitious)',
  'POL-AUD-001': 'Audit Inspection Guidelines (fictitious, audit only)',
};

export const CLAUSE_EN: Record<string, { no: string; title: string; text: string }> = {
  'POL-WD-001@1.0#第3条': {
    no: 'Art. 3',
    title: 'Review of flagged withdrawals',
    text: 'For a withdrawal flagged for review, a staff member decides whether to keep the hold or recommend release and records the reason. Another staff member re-checks it as needed.',
  },
  'POL-WD-001@1.0#第5条': {
    no: 'Art. 5',
    title: 'Contacting the customer',
    text: 'If the hold continues, the customer is told within one business day that the request is under review.',
  },
  'POL-WD-001@2.0#第3条': {
    no: 'Art. 3',
    title: 'Two-person review',
    text: 'For a withdrawal flagged for review, two different staff members independently record their decision and reason. If the two decisions differ, the hold continues and the case is re-investigated.',
  },
  'POL-WD-001@2.0#第4条': {
    no: 'Art. 4',
    title: 'No dual roles',
    text: 'The same staff member must not perform both the first review and the second review.',
  },
  'POL-WD-001@2.0#第5条': {
    no: 'Art. 5',
    title: 'Customer notice',
    text: 'The customer notice is sent after both decisions are recorded, and its content, recipient and time are recorded.',
  },
  'POL-AUD-001@1.0#第2条': {
    no: 'Art. 2',
    title: 'Post-hoc inspection',
    text: 'For flagged transactions, the auditor inspects after the fact the detection reasons and rule version, both decisions and their times, and the notice result, and appends findings. Original records are not modified.',
  },
};

export const QUESTION_EN: Record<string, { text: string; lead: string }> = {
  Q_CHECK: { text: 'What checks does this transaction require?', lead: 'The policy in force on this transaction date requires the following checks.' },
  Q_NOTICE: { text: 'What are the conditions for notifying the customer?', lead: 'Under the policy in force on this transaction date, the customer is notified under these conditions.' },
  Q_AUDIT: { text: 'What is checked in the post-hoc inspection?', lead: 'The post-hoc inspection checks the following items.' },
};

/* ---------- PoC申請案 ---------- */

export const POC_EN: Record<string, { item: string; proposal: string; proposalOff?: string }> = {
  purpose: { item: 'Purpose', proposal: 'Measure pre-transfer detection and false-positive rates on past withdrawal data, and estimate the workload of two-person review' },
  period: { item: 'Proposed period', proposal: 'The past 30 days (period specified by the data owner)' },
  fields: { item: 'Permitted fields', proposal: 'Pseudonym ID, instruction time, amount, withdrawals in the last hour, post-hoc investigation outcome and confirmation time' },
  device: {
    item: 'Optional device field',
    proposal: 'Include the new-device flag (set to allowed in the demo; affects both detection and false-positive rates)',
    proposalOff: 'Exclude the new-device flag (set to not allowed in the demo)',
  },
  users: { item: 'Users', proposal: 'Fraud-prevention staff and data engineers (headcount and teams undecided)' },
  location: { item: 'Processing location', proposal: 'In-house environment (location of the AIDP-style data layer undecided)' },
  deletion: { item: 'Deletion deadline', proposal: 'Deletion deadline after the PoC is undecided' },
  approvers: { item: 'Approvers', proposal: 'Data owner, head of fraud prevention, head of audit (not finalized)' },
};

/* ---------- 時系列の表示文 ---------- */

interface TimelineLike {
  kind: string;
  label: string;
  payload?: Record<string, unknown>;
}

export function timelineText(lang: Lang, row: TimelineLike): string {
  if (lang === 'ja') return row.label;
  const p = row.payload ?? {};
  switch (row.kind) {
    case 'INSTRUCTED':
      return `Withdrawal instruction ${yenText('en', Number(p.amount))} (pseudonym ${String(p.pseudonymId)})`;
    case 'SCREENED': {
      const r = p.result as { score: number; decision: Decision; reasons: ScoreReason[] };
      const reasons = r.reasons.map((x) => REASON_EN[x.code]).join(', ') || 'no rule matched';
      return `${r.score} pts · ${DECISION_EN[r.decision]} (${reasons})`;
    }
    case 'FIRST_REVIEW':
      return `First review: ${CHOICE_EN[p.choice as ReviewChoice]} (${fromJa('en', PRESET_REASON_EN, String(p.reason))})`;
    case 'SECOND_REVIEW':
      return `Second review: ${CHOICE_EN[p.choice as ReviewChoice]} (${fromJa('en', PRESET_REASON_EN, String(p.reason))})`;
    case 'CASE_DECIDED':
      return p.agree ? `Both agree: ${STATUS_EN[p.status as CaseStatus]}` : `Disagreement → ${STATUS_EN[p.status as CaseStatus]}`;
    case 'HOLD_RELEASED':
      return 'Hold released (mock)';
    case 'NOTICE_PREVIEWED':
      return 'Notice previewed';
    case 'NOTICE_SENT_MOCK':
      return `Mock-sent to fictitious address ${String(p.to)} (no real delivery)`;
    case 'AUDIT_NOTE':
      return `Audit finding: ${String(p.text)}`;
    default:
      return row.label;
  }
}
