import { useState } from 'react';
import { formatJst } from '../domain/clock.ts';
import { findActor, findWithdrawal, mockRecipient } from '../domain/data.ts';
import { revealedTxs, type Lang } from '../domain/state.ts';
import type { ReviewChoice } from '../domain/types.ts';
import { caseView, noticeTextFor, type ReviewRecord } from '../domain/workflow.ts';
import { actorLabel, choiceLabel, fromJa, NOTICE_EN, PRESET_REASON_EN, t, yenText, type UiKey } from '../i18n.ts';
import { Reasons, ScoreLine, StatusBadge, type ScreenProps } from './common.tsx';

/** 定型理由（記録は日本語の正本で保存し、表示だけ翻訳する） */
const PRESET_REASONS: Record<ReviewChoice, string[]> = {
  保留継続: ['高額かつ新規端末からの指示で、本人確認が取れていない', '短時間に出金が続いている', '過去の不正パターンに近い'],
  解除推奨: ['登録済みの連絡先で本人確認が取れた', '端末変更の届出があり整合する', '通常の利用傾向と一致する'],
};

function ReviewView({ titleKey, rec, testId, lang }: { titleKey: UiKey; rec?: ReviewRecord; testId: string; lang: Lang }) {
  return (
    <div className="review-record" data-testid={testId}>
      <h3>{t(lang, titleKey)}</h3>
      {rec ? (
        <dl className="kv">
          <dt>{t(lang, 'reviewer')}</dt>
          <dd>{actorLabel(lang, rec.actorId, findActor(rec.actorId).label)}</dd>
          <dt>{t(lang, 'judgment')}</dt>
          <dd>
            <strong>{choiceLabel(lang, rec.choice)}</strong>
          </dd>
          <dt>{t(lang, 'reason')}</dt>
          <dd>{fromJa(lang, PRESET_REASON_EN, rec.reason)}</dd>
          <dt>{t(lang, 'time')}</dt>
          <dd>{formatJst(rec.at)}</dd>
        </dl>
      ) : (
        <p className="muted">{t(lang, 'notRecorded')}</p>
      )}
    </div>
  );
}

export function ScreenB({ state, dispatch }: ScreenProps) {
  const lang = state.lang;
  const [choice, setChoice] = useState<ReviewChoice>('保留継続');
  const [reason, setReason] = useState(PRESET_REASONS['保留継続'][0]);
  const actor = findActor(state.actorId);
  const flagged = revealedTxs(state).filter((tx) => caseView(state.events, tx.id).screening.decision === '要確認');
  const selectedFlagged = flagged.find((tx) => tx.id === state.selectedTxId) ?? null;
  const cv = selectedFlagged ? caseView(state.events, selectedFlagged.id) : null;
  const reviewed = !!(cv?.first && cv?.second);

  const pick = (c: ReviewChoice) => {
    setChoice(c);
    setReason(PRESET_REASONS[c][0]);
  };

  return (
    <div className="screen grid2 grid-b">
      <section className="card" aria-label={t(lang, 'casesTitle', { n: flagged.length })}>
        <h2>{t(lang, 'casesTitle', { n: flagged.length })}</h2>
        {flagged.length === 0 ? (
          <p className="muted">{t(lang, 'casesEmpty')}</p>
        ) : (
          <ul className="case-list" data-testid="case-list">
            {flagged.map((tx) => {
              const c = caseView(state.events, tx.id);
              return (
                <li key={tx.id}>
                  <button
                    type="button"
                    className={`case-btn ${tx.id === state.selectedTxId ? 'selected' : ''}`}
                    data-testid={`case-${tx.id}`}
                    onClick={() => dispatch({ type: 'SELECT_TX', txId: tx.id })}
                  >
                    <span className="case-id">{tx.id}</span>
                    <span>{yenText(lang, tx.amount)}</span>
                    <span>{t(lang, 'points', { n: c.screening.score })}</span>
                    <StatusBadge status={c.status} lang={lang} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card" aria-label={t(lang, 'tabB')}>
        {!cv || !selectedFlagged ? (
          <p className="muted">{t(lang, 'pickCase')}</p>
        ) : (
          <>
            <h2>
              {t(lang, 'caseTitle', { id: selectedFlagged.id })} <StatusBadge status={cv.status} lang={lang} />
            </h2>
            <ScoreLine result={cv.screening} lang={lang} />
            <Reasons result={cv.screening} lang={lang} />
            <p className="muted small">{t(lang, 'operator', { actor: actorLabel(lang, actor.id, actor.label) })}</p>

            <fieldset className="choice" disabled={reviewed}>
              <legend>{t(lang, 'judgment')}</legend>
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
                    {choiceLabel(lang, c)}
                  </button>
                ))}
              </div>
              <label className="field">
                <span>{t(lang, 'reasonPreset')}</span>
                <select data-testid="reason-preset" value={reason} onChange={(e) => setReason(e.target.value)}>
                  {PRESET_REASONS[choice].map((r) => (
                    <option key={r} value={r}>
                      {fromJa(lang, PRESET_REASON_EN, r)}
                    </option>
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
                  {t(lang, 'submitFirst')}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  data-testid="submit-second"
                  disabled={!!cv.second}
                  onClick={() => dispatch({ type: 'SECOND_REVIEW', choice, reason })}
                >
                  {t(lang, 'submitSecond')}
                </button>
              </div>
              <p className="muted small">{t(lang, 'reviewNote')}</p>
            </fieldset>

            <div className="grid2 tight">
              <ReviewView titleKey="firstTitle" rec={cv.first} testId="first-record" lang={lang} />
              <ReviewView titleKey="secondTitle" rec={cv.second} testId="second-record" lang={lang} />
            </div>

            <div className="notice-box">
              <h3>{t(lang, 'noticeTitle')}</h3>
              <div className="btn-row">
                <button type="button" className="btn" data-testid="preview-notice" onClick={() => dispatch({ type: 'PREVIEW_NOTICE' })}>
                  {t(lang, 'previewNotice')}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  data-testid="send-notice"
                  disabled={!!cv.sentAt || !cv.previewedAt}
                  onClick={() => dispatch({ type: 'SEND_NOTICE' })}
                >
                  {cv.sentAt ? t(lang, 'sent') : t(lang, 'sendNotice')}
                </button>
              </div>
              {cv.previewedAt && reviewed && (
                <div className="notice-preview" data-testid="notice-preview">
                  <p className="small muted">{t(lang, 'recipient', { to: mockRecipient(findWithdrawal(cv.txId).pseudonymId) })}</p>
                  <p className="notice-text">{fromJa(lang, NOTICE_EN, cv.noticeText ?? noticeTextFor(cv))}</p>
                </div>
              )}
              {cv.sentAt && (
                <p className="sent" data-testid="notice-sent">
                  {t(lang, 'sentNote', { at: formatJst(cv.sentAt) })}
                </p>
              )}
              {!reviewed && <p className="muted small">{t(lang, 'needBoth')}</p>}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
