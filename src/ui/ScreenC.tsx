import { useState } from 'react';
import { formatJst } from '../domain/clock.ts';
import { ROLE_LABEL, findActor } from '../domain/data.ts';
import { pocProposal, TO_BE_DISCUSSED } from '../domain/poc.ts';
import { RAG_QUESTIONS } from '../domain/rag.ts';
import { revealedTxs } from '../domain/state.ts';
import { caseView, timeline } from '../domain/workflow.ts';
import { StatusBadge, type ScreenProps } from './common.tsx';

export function ScreenC({ state, dispatch }: ScreenProps) {
  const [note, setNote] = useState('');
  const [questionId, setQuestionId] = useState(RAG_QUESTIONS[0].id);
  const actor = findActor(state.actorId);
  const shown = revealedTxs(state);
  const txId = shown.some((t) => t.id === state.selectedTxId) ? state.selectedTxId : null;
  const cv = txId ? caseView(state.events, txId) : null;
  const answer = state.ragAnswer && state.ragAnswer.txId === txId ? state.ragAnswer : null;

  return (
    <div className="screen">
      <section className="card" aria-label="取引の選択">
        <h2>監査対象の取引</h2>
        {shown.length === 0 ? (
          <p className="muted">画面Aで再生すると取引を選べます。</p>
        ) : (
          <div className="chip-row" data-testid="audit-tx-list">
            {shown.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`chip ${t.id === txId ? 'on' : ''}`}
                aria-pressed={t.id === txId}
                data-testid={`audit-select-${t.id}`}
                onClick={() => dispatch({ type: 'SELECT_TX', txId: t.id })}
              >
                {t.id}
              </button>
            ))}
          </div>
        )}
      </section>

      {txId && cv && (
        <div className="grid2">
          <section className="card" aria-label="時系列">
            <h2>
              {txId} の記録（時系列） <StatusBadge status={cv.status} />
            </h2>
            <div className="table-wrap">
              <table data-testid="timeline">
                <thead>
                  <tr>
                    <th>時刻</th>
                    <th>内容</th>
                    <th>実行者・役割</th>
                    <th>判定版・利用条件</th>
                  </tr>
                </thead>
                <tbody>
                  {timeline(state.events, txId).map((r, i) => (
                    <tr key={i} data-kind={r.kind} className={r.kind === 'AUDIT_NOTE' ? 'audit-row' : ''}>
                      <td className="nowrap">{formatJst(r.at)}</td>
                      <td>{r.label}</td>
                      <td>
                        {r.actor}
                        <br />
                        <span className="muted small">{ROLE_LABEL[r.role] ?? r.role}</span>
                      </td>
                      <td className="small">
                        {r.ruleVersion ?? '—'}
                        {r.dataCondition && (
                          <>
                            <br />
                            {r.dataCondition}
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="audit-form">
              <h3>事後点検の所見（追記のみ・元記録は変更しません）</h3>
              <textarea
                data-testid="audit-note"
                rows={2}
                value={note}
                placeholder="例：二者の判断時刻と理由を確認。通知文は規程どおり。"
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
                所見を追記
              </button>
              {actor.role !== 'supervisor' && <p className="muted small">追記はスーパーバイザー（SV-01）のみ。</p>}
            </div>
          </section>

          <section className="card" aria-label="規程照会">
            <h2>規程照会（RAG の模擬）</h2>
            <p className="muted small">
              閲覧ロール：<strong data-testid="rag-role">{ROLE_LABEL[actor.role]}</strong> ／ 取引日に有効な版だけを検索します。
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
                  {q.text}
                </button>
              ))}
            </div>
            <button type="button" className="btn btn-primary" data-testid="rag-ask" onClick={() => dispatch({ type: 'ASK_RAG', questionId })}>
              照会する
            </button>
            {answer && (
              <div className="rag-answer" data-testid="rag-answer">
                <p className="small muted">
                  問い：{answer.questionText} ／ 取引日 {answer.asOfDate}
                </p>
                {answer.noBasis ? (
                  <p className="no-basis" data-testid="rag-no-basis">
                    {answer.answerText}
                  </p>
                ) : (
                  <>
                    <p>{answer.answerText.split('\n')[0]}</p>
                    <ul className="citations" data-testid="rag-citations">
                      {answer.citations.map((c) => (
                        <li key={`${c.docId}-${c.version}-${c.clauseNo}`} data-doc={c.docId} data-version={c.version}>
                          <blockquote>{c.text}</blockquote>
                          <span className="cite">
                            {c.docId} {c.docTitle} 第{c.version}版 {c.clauseNo}「{c.clauseTitle}」 施行 {c.effectiveFrom}
                            {c.expiresOn ? ` ／ 失効 ${c.expiresOn}` : ''}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                <details>
                  <summary>引用候補（閲覧可能かつ取引日に有効な条項 {answer.candidates.length}件）</summary>
                  <ul className="small" data-testid="rag-candidates">
                    {answer.candidates.map((c) => (
                      <li key={`${c.docId}-${c.version}-${c.clauseNo}`}>
                        {c.docId} 第{c.version}版 {c.clauseNo} {c.clauseTitle}
                      </li>
                    ))}
                  </ul>
                </details>
              </div>
            )}
          </section>
        </div>
      )}

      <section className="card poc" aria-label="PoC申請案" data-testid="poc">
        <h2>
          PoC申請案 <span className="badge badge-pending">申請案・未承認</span>
        </h2>
        <p className="note">この表は6週間後のリスク委員会に向けた審査用の叩き台です。デモでの操作は実データの利用承認ではありません。</p>
        <div className="table-wrap">
          <table data-testid="poc-table">
            <thead>
              <tr>
                <th>項目</th>
                <th>案</th>
                <th>合意状況</th>
              </tr>
            </thead>
            <tbody>
              {pocProposal(state.conditions).map((r) => (
                <tr key={r.item}>
                  <td className="nowrap">{r.item}</td>
                  <td>{r.agreed ? r.proposal : <><strong>{TO_BE_DISCUSSED}</strong><br /><span className="muted small">叩き台：{r.proposal}</span></>}</td>
                  <td>{r.agreed ? <span className="badge badge-info">案として提示</span> : <span className="badge badge-pending">{TO_BE_DISCUSSED}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted small">合格水準（検知率・誤検知率など）は、不正対策責任者・データオーナー・監査責任者と合意します。</p>
      </section>
    </div>
  );
}
