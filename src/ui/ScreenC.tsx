import { useState } from 'react';
import { formatJst } from '../domain/clock.ts';
import { findActor } from '../domain/data.ts';
import { pocProposal } from '../domain/poc.ts';
import { RAG_QUESTIONS, type Citation } from '../domain/rag.ts';
import { revealedTxs, type Lang } from '../domain/state.ts';
import { caseView, timeline } from '../domain/workflow.ts';
import { CLAUSE_EN, POC_EN, POLICY_TITLE_EN, QUESTION_EN, recordedConditionText, roleLabel, t, timelineText } from '../i18n.ts';
import { StatusBadge, type ScreenProps } from './common.tsx';

/** 規程の表示（英語は参考訳。正本は日本語） */
function clauseView(lang: Lang, c: Citation) {
  if (lang === 'ja') return { docTitle: c.docTitle, no: c.clauseNo, title: c.clauseTitle, text: c.text };
  const en = CLAUSE_EN[`${c.docId}@${c.version}#${c.clauseNo}`];
  return {
    docTitle: POLICY_TITLE_EN[c.docId] ?? c.docTitle,
    no: en?.no ?? c.clauseNo,
    title: en?.title ?? c.clauseTitle,
    text: en?.text ?? c.text,
  };
}

const questionText = (lang: Lang, id: string, ja: string) => (lang === 'en' ? (QUESTION_EN[id]?.text ?? ja) : ja);

export function ScreenC({ state, dispatch }: ScreenProps) {
  const lang = state.lang;
  const [note, setNote] = useState('');
  const [questionId, setQuestionId] = useState(RAG_QUESTIONS[0].id);
  const actor = findActor(state.actorId);
  const shown = revealedTxs(state);
  const txId = shown.some((tx) => tx.id === state.selectedTxId) ? state.selectedTxId : null;
  const cv = txId ? caseView(state.events, txId) : null;
  const answer = state.ragAnswer && state.ragAnswer.txId === txId ? state.ragAnswer : null;
  const lead = answer
    ? lang === 'en'
      ? QUESTION_EN[answer.questionId]?.lead
      : RAG_QUESTIONS.find((q) => q.id === answer.questionId)?.lead
    : '';

  return (
    <div className="screen">
      <section className="card" aria-label={t(lang, 'auditTargetTitle')}>
        <h2>{t(lang, 'auditTargetTitle')}</h2>
        {shown.length === 0 ? (
          <p className="muted">{t(lang, 'auditEmpty')}</p>
        ) : (
          <div className="chip-row" data-testid="audit-tx-list">
            {shown.map((tx) => (
              <button
                key={tx.id}
                type="button"
                className={`chip ${tx.id === txId ? 'on' : ''}`}
                aria-pressed={tx.id === txId}
                data-testid={`audit-select-${tx.id}`}
                onClick={() => dispatch({ type: 'SELECT_TX', txId: tx.id })}
              >
                {tx.id}
              </button>
            ))}
          </div>
        )}
      </section>

      {txId && cv && (
        <div className="grid2">
          <section className="card" aria-label={t(lang, 'timelineTitle', { id: txId })}>
            <h2>
              {t(lang, 'timelineTitle', { id: txId })} <StatusBadge status={cv.status} lang={lang} />
            </h2>
            <div className="table-wrap">
              <table data-testid="timeline">
                <thead>
                  <tr>
                    <th>{t(lang, 'time')}</th>
                    <th>{t(lang, 'colContent')}</th>
                    <th>{t(lang, 'colActor')}</th>
                    <th>{t(lang, 'colRuleCond')}</th>
                  </tr>
                </thead>
                <tbody>
                  {timeline(state.events, txId).map((r, i) => (
                    <tr key={i} data-kind={r.kind} className={r.kind === 'AUDIT_NOTE' ? 'audit-row' : ''}>
                      <td className="nowrap">{formatJst(r.at)}</td>
                      <td>{timelineText(lang, r)}</td>
                      <td>
                        {r.actor}
                        <br />
                        <span className="muted small">{roleLabel(lang, r.role)}</span>
                      </td>
                      <td className="small">
                        {r.ruleVersion ?? '—'}
                        {r.dataCondition && (
                          <>
                            <br />
                            {recordedConditionText(lang, r.dataCondition)}
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="audit-form">
              <h3>{t(lang, 'auditFormTitle')}</h3>
              <textarea
                data-testid="audit-note"
                rows={2}
                value={note}
                placeholder={t(lang, 'auditPlaceholder')}
                disabled={actor.role !== 'supervisor'}
                onChange={(e) => setNote(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-primary"
                data-testid="audit-submit"
                disabled={actor.role !== 'supervisor'}
                onClick={() => {
                  dispatch({ type: 'AUDIT_NOTE', text: note });
                  setNote('');
                }}
              >
                {t(lang, 'auditSubmit')}
              </button>
              {actor.role !== 'supervisor' && <p className="muted small">{t(lang, 'auditOnly')}</p>}
            </div>
          </section>

          <section className="card" aria-label={t(lang, 'ragTitle')}>
            <h2>{t(lang, 'ragTitle')}</h2>
            <p className="muted small">
              {t(lang, 'ragRole')}
              <strong data-testid="rag-role">{roleLabel(lang, actor.role)}</strong>
              {t(lang, 'ragScope')}
            </p>
            <div className="chip-row">
              {RAG_QUESTIONS.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  className={`chip ${questionId === q.id ? 'on' : ''}`}
                  aria-pressed={questionId === q.id}
                  data-testid={`rag-q-${q.id}`}
                  onClick={() => setQuestionId(q.id)}
                >
                  {questionText(lang, q.id, q.text)}
                </button>
              ))}
            </div>
            <button type="button" className="btn btn-primary" data-testid="rag-ask" onClick={() => dispatch({ type: 'ASK_RAG', questionId })}>
              {t(lang, 'ragAsk')}
            </button>
            {answer && (
              <div className="rag-answer" data-testid="rag-answer">
                <p className="small muted">
                  {t(lang, 'ragQuestion', { q: questionText(lang, answer.questionId, answer.questionText), date: answer.asOfDate })}
                </p>
                {answer.noBasis ? (
                  <p className="no-basis" data-testid="rag-no-basis">
                    {t(lang, 'noBasis')}
                  </p>
                ) : (
                  <>
                    <p>{lead}</p>
                    <ul className="citations" data-testid="rag-citations">
                      {answer.citations.map((c) => {
                        const v = clauseView(lang, c);
                        return (
                          <li key={`${c.docId}-${c.version}-${c.clauseNo}`} data-doc={c.docId} data-version={c.version}>
                            <blockquote>{v.text}</blockquote>
                            <span className="cite">
                              {c.docId} {v.docTitle} {t(lang, 'ragVersion', { v: c.version })} {v.no} 「{v.title}」{' '}
                              {t(lang, 'ragEffective', { date: c.effectiveFrom })}
                              {c.expiresOn ? t(lang, 'ragExpires', { date: c.expiresOn }) : ''}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                )}
                <details>
                  <summary>{t(lang, 'ragCandidates', { n: answer.candidates.length })}</summary>
                  <ul className="small" data-testid="rag-candidates">
                    {answer.candidates.map((c) => {
                      const v = clauseView(lang, c);
                      return (
                        <li key={`${c.docId}-${c.version}-${c.clauseNo}`}>
                          {c.docId} {t(lang, 'ragVersion', { v: c.version })} {v.no} {v.title}
                        </li>
                      );
                    })}
                  </ul>
                </details>
              </div>
            )}
          </section>
        </div>
      )}

      <section className="card poc" aria-label={t(lang, 'pocTitle')} data-testid="poc">
        <h2>
          {t(lang, 'pocTitle')} <span className="badge badge-pending">{t(lang, 'pocBadge')}</span>
        </h2>
        <p className="note">{t(lang, 'pocNote')}</p>
        <div className="table-wrap">
          <table data-testid="poc-table">
            <thead>
              <tr>
                <th>{t(lang, 'colItem')}</th>
                <th>{t(lang, 'colProposal')}</th>
                <th>{t(lang, 'colAgreement')}</th>
              </tr>
            </thead>
            <tbody>
              {pocProposal(state.conditions).map((r) => {
                const en = POC_EN[r.key];
                const item = lang === 'en' ? en.item : r.item;
                const proposal =
                  lang === 'en' ? (r.key === 'device' && !state.conditions.deviceAllowed ? en.proposalOff! : en.proposal) : r.proposal;
                return (
                  <tr key={r.key}>
                    <td className="nowrap">{item}</td>
                    <td>
                      {r.agreed ? (
                        proposal
                      ) : (
                        <>
                          <strong>{t(lang, 'toDiscuss')}</strong>
                          <br />
                          <span className="muted small">{t(lang, 'draft', { text: proposal })}</span>
                        </>
                      )}
                    </td>
                    <td>
                      {r.agreed ? (
                        <span className="badge badge-info">{t(lang, 'proposed')}</span>
                      ) : (
                        <span className="badge badge-pending">{t(lang, 'toDiscuss')}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="muted small">{t(lang, 'pocFoot')}</p>
      </section>
    </div>
  );
}
