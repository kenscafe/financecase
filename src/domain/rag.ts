// RAG の模擬：ロールと取引日で検索対象を絞り、条項を定型文で引用する。外部LLMは使わない。
import { jstDate } from './clock.ts';
import { POLICIES } from './policies.ts';
import type { PolicyDocument, Role, Withdrawal } from './types.ts';

export interface RagQuestion {
  id: string;
  text: string;
  tag: string;
  lead: string;
}

export const RAG_QUESTIONS: readonly RagQuestion[] = [
  { id: 'Q_CHECK', text: 'この取引で必要な確認は？', tag: 'check', lead: 'この取引の日付で有効な規程では、次の確認が必要です。' },
  { id: 'Q_NOTICE', text: '顧客への通知の条件は？', tag: 'notice', lead: 'この取引の日付で有効な規程では、顧客への通知は次の条件で行います。' },
  { id: 'Q_AUDIT', text: '事後点検で確認する項目は？', tag: 'audit', lead: '事後点検では次の項目を確認します。' },
];

export interface Citation {
  docId: string;
  docTitle: string;
  version: string;
  effectiveFrom: string;
  expiresOn: string | null;
  clauseNo: string;
  clauseTitle: string;
  text: string;
}

export interface RagAnswer {
  questionId: string;
  questionText: string;
  role: Role;
  txId: string;
  asOfDate: string;
  noBasis: boolean;
  answerText: string;
  citations: Citation[];
  /** 閲覧権限と有効期間で絞った後の引用候補（全条項） */
  candidates: Citation[];
}

export const NO_BASIS_TEXT = '参照可能な根拠なし';

export function isEffectiveOn(doc: PolicyDocument, date: string): boolean {
  return doc.effectiveFrom <= date && (doc.expiresOn === null || date < doc.expiresOn);
}

/** 閲覧時点のロールで検索対象を絞り、取引日に有効な版だけを返す */
export function searchableDocuments(role: Role, date: string): PolicyDocument[] {
  return POLICIES.filter((d) => d.viewableRoles.includes(role)).filter((d) => isEffectiveOn(d, date));
}

function toCitations(docs: PolicyDocument[], tag?: string): Citation[] {
  return docs.flatMap((d) =>
    d.clauses
      .filter((c) => tag === undefined || c.tags.includes(tag))
      .map((c) => ({
        docId: d.docId,
        docTitle: d.title,
        version: d.version,
        effectiveFrom: d.effectiveFrom,
        expiresOn: d.expiresOn,
        clauseNo: c.no,
        clauseTitle: c.title,
        text: c.text,
      })),
  );
}

export function askPolicy(questionId: string, role: Role, tx: Withdrawal): RagAnswer {
  const q = RAG_QUESTIONS.find((x) => x.id === questionId);
  if (!q) throw new Error(`未定義の問い: ${questionId}`);
  const asOfDate = jstDate(tx.instructedAt);
  const docs = searchableDocuments(role, asOfDate);
  const candidates = toCitations(docs);
  const citations = toCitations(docs, q.tag);
  const noBasis = citations.length === 0;
  const answerText = noBasis
    ? NO_BASIS_TEXT
    : [q.lead, ...citations.map((c) => `・${c.text}（${c.docId} 第${c.version}版 ${c.clauseNo}）`)].join('\n');
  return { questionId, questionText: q.text, role, txId: tx.id, asOfDate, noBasis, answerText, citations, candidates };
}
