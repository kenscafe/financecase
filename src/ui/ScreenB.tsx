import { useState } from 'react';
import { formatJst } from '../domain/clock.ts';
import { findActor, findWithdrawal, mockRecipient } from '../domain/data.ts';
import { revealedTxs } from '../domain/state.ts';
import type { ReviewChoice } from '../domain/types.ts';
import { caseView, noticeTextFor, type ReviewRecord } from '../domain/workflow.ts';
import { Reasons, ScoreLine, StatusBadge, yen, type ScreenProps } from './common.tsx';

const PRESET_REASONS: Record<ReviewChoice, string[]> = {
  保留継続: ['高額かつ新規端末からの指示で、本人確認が取れていない', '短時間に出金が続いている', '過去の不正パターンに近い'],
  解除推奨: ['登録済みの連絡先で本人確認が取れた', '端末変更の届出があり整合する', '通常の利用傾向と一致する'],
};

function ReviewView({ title, rec, testId }: { title: string; rec?: ReviewRecord; testId: string }) {
  return (
    <div className="review-record" data-testid={testId}>
      <h3>{title}</h3>
      {rec ? (
        <dl className="kv">
          <dt>担当者</dt>
          <dd>{findActor(rec.actorId).label}</dd>
          <dt>判断</dt>
          <dd>
            <strong>{rec.choice}</strong>
          </dd>
          <dt>理由</dt>
          <dd>{rec.reason}</dd>
          <dt>時刻</dt>
          <dd>{formatJst(rec.at)}</dd>
        </dl>
      ) : (
        <p className="muted">未登録</p>
      )}
    </div>
  );
}

export function ScreenB({ state, dispatch }: ScreenProps) {
  const [choice, setChoice] = useState<ReviewChoice>('保留継続');
  const [reason, setReason] = useState(PRESET_REASONS['保留継続'][0]);
  const actor = findActor(state.actorId);
  const flagged = revealedTxs(state).filter((t) => caseView(state.events, t.id).screening.decision === '要確認');
  const selectedFlagged = flagged.find((t) => t.id === state.selectedTxId) ?? null;
  const cv = selectedFlagged ? caseView(state.events, selectedFlagged.id) : null;
  const reviewed = !!(cv?.first && cv?.second);

  const pick = (c: ReviewChoice) => {
    setChoice(c);
    setReason(PRESET_REASONS[c][0]);
  };

  return (
    <div className="screen grid2 grid-b">
      <section className="card" aria-label="要確認取引">
        <h2>要確認取引（{flagged.length}件）</h2>
        {flagged.length === 0 ? (
          <p className="muted">まだ要確認の取引がありません。画面Aで再生してください。</p>
        ) : (
          <ul className="case-list" data-testid="case-list">
            {flagged.map((t) => {
              const c = caseView(state.events, t.id);
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    className={`case-btn ${t.id === state.selectedTxId ? 'selected' : ''}`}
                    data-testid={`case-${t.id}`}
                    onClick={() => dispatch({ type: 'SELECT_TX', txId: t.id })}
                  >
                    <span className="case-id">{t.id}</span>
                    <span>{yen(t.amount)}</span>
                    <span>{c.screening.score}点</span>
                    <StatusBadge status={c.status} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card" aria-label="二者確認">
        {!cv || !selectedFlagged ? (
          <p className="muted">左の一覧から要確認取引を選んでください。</p>
        ) : (
          <>
            <h2>
              {selectedFlagged.id} の二者確認 <StatusBadge status={cv.status} />
            </h2>
            <ScoreLine result={cv.screening} />
            <Reasons result={cv.screening} />
            <p className="muted small">操作者：{actor.label}（表示上の役割切替はデモ操作）</p>

            <fieldset className="choice" disabled={reviewed}>
              <legend>判断</legend>
              <div className="btn-row">
                {(['保留継続', '解除推奨'] as ReviewChoice[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={choice === c}
                    data-testid={`choice-${c}`}
                    className={`btn btn-toggle ${choice === c ? 'on' : ''}`}
                    onClick={() => pick(c)}
                  >
                    {choice === c ? '✔ ' : ''}
                    {c}
                  </button>
                ))}
              </div>
              <label className="field">
                <span>理由（定型から選択）</span>
                <select data-testid="reason-preset" value={reason} onChange={(e) => setReason(e.target.value)}>
                  {PRESET_REASONS[choice].map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </label>
              <div className="btn-row">
                <button
                  type="button"
                  className="btn btn-primary"
                  data-testid="submit-first"
                  disabled={!!cv.first}
                  onClick={() => dispatch({ type: 'FIRST_REVIEW', choice, reason })}
                >
                  一次判断として登録
                </button>
                <button type="button" className="btn btn-primary" data-testid="submit-second" disabled={!!cv.second} onClick={() => dispatch({ type: 'SECOND_REVIEW', choice, reason })}>
                  再確認として登録
                </button>
              </div>
              <p className="muted small">一次判断と再確認は別の担当者が独立して登録します。不一致の場合は保留継続・再調査になります。</p>
            </fieldset>

            <div className="grid2 tight">
              <ReviewView title="一次判断（担当者A）" rec={cv.first} testId="first-record" />
              <ReviewView title="再確認（担当者B）" rec={cv.second} testId="second-record" />
            </div>

            <div className="notice-box">
              <h3>顧客通知（模擬）</h3>
              <div className="btn-row">
                <button type="button" className="btn" data-testid="preview-notice" onClick={() => dispatch({ type: 'PREVIEW_NOTICE' })}>
                  通知文をプレビュー
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  data-testid="send-notice"
                  disabled={!!cv.sentAt || !cv.previewedAt}
                  onClick={() => dispatch({ type: 'SEND_NOTICE' })}
                >
                  {cv.sentAt ? '✔ 模擬送信済み' : '架空宛先へ模擬送信'}
                </button>
              </div>
              {cv.previewedAt && reviewed && (
                <div className="notice-preview" data-testid="notice-preview">
                  <p className="small muted">宛先（架空）：{mockRecipient(findWithdrawal(cv.txId).pseudonymId)}</p>
                  <p className="notice-text">{cv.noticeText ?? noticeTextFor(cv)}</p>
                </div>
              )}
              {cv.sentAt && (
                <p className="sent" data-testid="notice-sent">
                  ✔ {formatJst(cv.sentAt)} に架空宛先へ模擬送信を記録しました。実際の配信は行っていません。
                </p>
              )}
              {!reviewed && <p className="muted small">二者の記録が揃うまで通知はできません。</p>}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
