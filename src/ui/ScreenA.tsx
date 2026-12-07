import { formatJst, isBefore } from '../domain/clock.ts';
import { findActor, HISTORICAL_TIMINGS, OUTCOME_LABELS, WITHDRAWALS, BASELINE_CONDITIONS } from '../domain/data.ts';
import { caseLatencies, detectionMetrics, periodSummary, visibleOutcome, type Rate } from '../domain/metrics.ts';
import { screen } from '../domain/scoring.ts';
import { isReview, revealedTxs, simClock } from '../domain/state.ts';
import type { Decision } from '../domain/types.ts';
import { recordedScreening } from '../domain/workflow.ts';
import { conditionText, durationText, periodLabel, rateText, reasonLabel, t, yenText, type Lang, type UiKey } from '../i18n.ts';
import { DecisionBadge, OutcomeBadge, Reasons, ScoreLine, type ScreenProps } from './common.tsx';

function RateCell({ r, lang }: { r: Rate; lang: Lang }) {
  return <span data-testid="rate">{rateText(lang, r)}</span>;
}

export function ScreenA({ state, dispatch }: ScreenProps) {
  const lang = state.lang;
  const clock = simClock(state);
  const review = isReview(state);
  const shown = revealedTxs(state);
  const actor = findActor(state.actorId);
  const isOwner = actor.role === 'owner';
  const recorded = new Map<string, Decision>(WITHDRAWALS.map((w) => [w.id, recordedScreening(state.events, w.id).decision]));
  const virtual = new Map<string, Decision>(WITHDRAWALS.map((w) => [w.id, screen(w, state.conditions).decision]));
  const periods = periodSummary(WITHDRAWALS, recorded, OUTCOME_LABELS, clock);
  const selected = shown.find((tx) => tx.id === state.selectedTxId) ?? null;
  const outcomeOf = (id: string) => visibleOutcome(OUTCOME_LABELS.find((l) => l.txId === id), clock);
  const metricBase = { txs: shown, labels: OUTCOME_LABELS, timings: HISTORICAL_TIMINGS, clock };
  const mRecorded = detectionMetrics({ ...metricBase, decisions: recorded });
  const mVirtual = detectionMetrics({ ...metricBase, decisions: virtual });
  const latencies = caseLatencies(state.events, shown, OUTCOME_LABELS, clock, (m) => durationText(lang, m));
  const deviceOn = state.conditions.deviceAllowed;
  const baselineCond = conditionText(lang, BASELINE_CONDITIONS.deviceAllowed);
  const pts = (n: number) => t(lang, 'points', { n });

  return (
    <div className="screen">
      <section className="card replay" aria-label={t(lang, 'replayTitle')}>
        <h2>{t(lang, 'replayTitle')}</h2>
        <p className="muted">{t(lang, 'replayLead')}</p>
        <div className="btn-row">
          {state.playing ? (
            <button type="button" className="btn" data-testid="replay-pause" onClick={() => dispatch({ type: 'REPLAY_PAUSE' })}>
              {t(lang, 'pause')}
            </button>
          ) : (
            <button type="button" className="btn btn-primary" data-testid="replay-play" disabled={review} onClick={() => dispatch({ type: 'REPLAY_PLAY' })}>
              {t(lang, 'play')}
            </button>
          )}
          <button type="button" className="btn" data-testid="replay-next" disabled={review} onClick={() => dispatch({ type: 'REPLAY_NEXT' })}>
            {t(lang, 'next')}
          </button>
          <button type="button" className="btn" data-testid="replay-finish" disabled={review} onClick={() => dispatch({ type: 'REPLAY_FINISH' })}>
            {t(lang, 'finish')}
          </button>
        </div>
      </section>

      <div className="grid2">
        <section className="card" aria-label={t(lang, 'periodTitle')}>
          <h2>{t(lang, 'periodTitle')}</h2>
          <div className="table-wrap">
            <table data-testid="period-table">
              <thead>
                <tr>
                  <th>{t(lang, 'colPeriod')}</th>
                  <th>{t(lang, 'colWithdrawals')}</th>
                  <th>{t(lang, 'colFraud')}</th>
                  <th>{t(lang, 'colFlagged')}</th>
                </tr>
              </thead>
              <tbody>
                {periods.map((p) => (
                  <tr key={p.label}>
                    <td>{periodLabel(lang, p.label)}</td>
                    <td className="num">{p.withdrawals}</td>
                    <td className="num">{p.fraudConfirmed}</td>
                    <td className="num">{p.flagged}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small">{t(lang, 'periodNote', { cond: baselineCond })}</p>
        </section>

        <section className="card" aria-label={t(lang, 'listTitle', { n: shown.length, total: WITHDRAWALS.length })}>
          <h2>{t(lang, 'listTitle', { n: shown.length, total: WITHDRAWALS.length })}</h2>
          {shown.length === 0 ? (
            <p className="muted">{t(lang, 'listEmpty')}</p>
          ) : (
            <div className="table-wrap">
              <table data-testid="tx-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>{t(lang, 'colTime')}</th>
                    <th className="num">{t(lang, 'colAmount')}</th>
                    <th>{t(lang, 'colInitial')}</th>
                    <th>{t(lang, 'colOutcome')}</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((tx) => {
                    const r = recordedScreening(state.events, tx.id);
                    return (
                      <tr key={tx.id} className={tx.id === state.selectedTxId ? 'selected' : ''}>
                        <td>
                          <button type="button" className="row-btn" data-testid={`select-${tx.id}`} onClick={() => dispatch({ type: 'SELECT_TX', txId: tx.id })}>
                            {tx.id}
                          </button>
                        </td>
                        <td>{formatJst(tx.instructedAt)}</td>
                        <td className="num">{yenText(lang, tx.amount)}</td>
                        <td>
                          {pts(r.score)} <DecisionBadge decision={r.decision} lang={lang} />
                        </td>
                        <td>
                          <OutcomeBadge outcome={outcomeOf(tx.id)} lang={lang} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {selected && (
        <section className="card" aria-label={t(lang, 'detailTitle', { id: selected.id })} data-testid="tx-detail">
          <h2>
            {t(lang, 'detailTitle', { id: selected.id })}{' '}
            <span className="muted small">
              {t(lang, 'pseudonym')} {selected.pseudonymId}
            </span>
          </h2>
          <div className="grid2">
            <div>
              <h3>{t(lang, 'inputsTitle')}</h3>
              <dl className="kv">
                <dt>{t(lang, 'colTime')}</dt>
                <dd>{formatJst(selected.instructedAt)}</dd>
                <dt>{t(lang, 'amount')}</dt>
                <dd>{yenText(lang, selected.amount)}</dd>
                <dt>{t(lang, 'recent')}</dt>
                <dd>{t(lang, 'recentValue', { n: selected.recentCount1h })}</dd>
                <dt>{t(lang, 'newDevice')}</dt>
                <dd data-testid="detail-device">
                  {deviceOn ? t(lang, selected.newDevice ? 'deviceYes' : 'deviceNo') : t(lang, 'deviceHidden')}
                </dd>
              </dl>
            </div>
            <div>
              <h3>{t(lang, 'recordedTitle')}</h3>
              <ScoreLine result={recordedScreening(state.events, selected.id)} lang={lang} testId="detail-score" />
              <Reasons result={recordedScreening(state.events, selected.id)} lang={lang} />
              <p className="muted small">
                {t(lang, 'ruleAndCond', { rule: recordedScreening(state.events, selected.id).ruleVersion, cond: baselineCond })}
              </p>
              <div className="after-fact">
                <h3>{t(lang, 'afterFact')}</h3>
                <OutcomeBadge outcome={outcomeOf(selected.id)} lang={lang} />
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="card" aria-label={t(lang, 'conditionsTitle')}>
        <h2>{t(lang, 'conditionsTitle')}</h2>
        <div className="switch-row">
          <label className="switch">
            <input
              type="checkbox"
              role="switch"
              data-testid="device-switch"
              checked={deviceOn}
              disabled={!isOwner}
              aria-checked={deviceOn}
              onChange={(e) => dispatch({ type: 'SET_DEVICE_ALLOWED', allowed: e.target.checked })}
            />
            <span className="switch-track" aria-hidden="true" />
            <span>{t(lang, 'deviceSwitch')}</span>
          </label>
          <span className={`badge ${deviceOn ? 'badge-info' : 'badge-muted'}`} data-testid="device-state">
            {t(lang, deviceOn ? 'allowed' : 'notAllowed')}
          </span>
        </div>
        {!isOwner && <p className="muted small">{t(lang, 'ownerOnly')}</p>}
        <p className="note">{t(lang, 'virtualNote')}</p>

        {shown.length > 0 && (
          <>
            <div className="table-wrap">
              <table data-testid="compare-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>{t(lang, 'colRecorded')}</th>
                    <th>{t(lang, 'colVirtual', { cond: t(lang, deviceOn ? 'condDeviceOn' : 'condDeviceOff') })}</th>
                    <th>{t(lang, 'colVirtualReasons')}</th>
                    <th>{t(lang, 'colOutcome')}</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((tx) => {
                    const rec = recordedScreening(state.events, tx.id);
                    const v = screen(tx, state.conditions);
                    const changed = rec.decision !== v.decision;
                    return (
                      <tr key={tx.id} data-testid={`compare-${tx.id}`} className={changed ? 'changed' : ''}>
                        <td>{tx.id}</td>
                        <td>
                          {pts(rec.score)} <DecisionBadge decision={rec.decision} lang={lang} />
                        </td>
                        <td data-testid={`compare-${tx.id}-virtual`}>
                          {pts(v.score)} <DecisionBadge decision={v.decision} lang={lang} />
                          {changed && <span className="badge badge-changed">{t(lang, 'changed')}</span>}
                        </td>
                        <td data-testid={`compare-${tx.id}-reasons`}>
                          {v.reasons.map((r) => reasonLabel(lang, r)).join(lang === 'en' ? ', ' : '、') || t(lang, 'noRule')}
                        </td>
                        <td>
                          <OutcomeBadge outcome={outcomeOf(tx.id)} lang={lang} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="table-wrap">
              <table data-testid="metrics-table">
                <thead>
                  <tr>
                    <th>{t(lang, 'colMetric')}</th>
                    <th>{t(lang, 'colMetricRecorded')}</th>
                    <th>{t(lang, 'colMetricVirtual')}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{t(lang, 'preTransfer')}</td>
                    <td>
                      <RateCell r={mRecorded.preTransferDetection} lang={lang} />
                    </td>
                    <td>
                      <RateCell r={mVirtual.preTransferDetection} lang={lang} />
                    </td>
                  </tr>
                  <tr>
                    <td>{t(lang, 'falsePositive')}</td>
                    <td>
                      <RateCell r={mRecorded.falsePositive} lang={lang} />
                    </td>
                    <td>
                      <RateCell r={mVirtual.falsePositive} lang={lang} />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="muted small" data-testid="population">
              {t(lang, 'population', { ...mRecorded.population })}
            </p>
          </>
        )}
      </section>

      {review && (
        <section className="card" aria-label={t(lang, 'reviewTitle')} data-testid="review">
          <h2>{t(lang, 'reviewTitle')}</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>{t(lang, 'colScoreThen')}</th>
                  <th>{t(lang, 'colConfirmed')}</th>
                  <th>{t(lang, 'colEval')}</th>
                </tr>
              </thead>
              <tbody>
                {WITHDRAWALS.map((tx) => {
                  const r = recordedScreening(state.events, tx.id);
                  const o = outcomeOf(tx.id);
                  const flagged = r.decision === '要確認';
                  const tm = HISTORICAL_TIMINGS.find((x) => x.txId === tx.id)!;
                  const evalKey: UiKey =
                    o === '不正確定'
                      ? flagged
                        ? isBefore(tm.simDetectedAt, tm.transferredAt)
                          ? 'evalPre'
                          : 'evalLate'
                        : 'evalMissed'
                      : o === '正当'
                        ? flagged
                          ? 'evalFp'
                          : 'evalNormal'
                        : 'evalExcluded';
                  return (
                    <tr key={tx.id}>
                      <td>{tx.id}</td>
                      <td>
                        {pts(r.score)} <DecisionBadge decision={r.decision} lang={lang} />
                      </td>
                      <td>
                        <OutcomeBadge outcome={o} lang={lang} />
                      </td>
                      <td>{t(lang, evalKey)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {shown.length > 0 && (
        <section className="card" aria-label={t(lang, 'latencyTitle')}>
          <h2>{t(lang, 'latencyTitle')}</h2>
          <div className="table-wrap">
            <table data-testid="latency-table">
              <thead>
                <tr>
                  <th>{t(lang, 'colCase')}</th>
                  <th>{t(lang, 'colToNotice')}</th>
                  <th>{t(lang, 'colToRelease')}</th>
                </tr>
              </thead>
              <tbody>
                {latencies.map((l) => (
                  <tr key={l.txId}>
                    <td>{l.txId}</td>
                    <td>{l.toNoticeMinutes === null ? t(lang, 'incomplete') : durationText(lang, l.toNoticeMinutes)}</td>
                    <td>
                      {l.toRelease === null
                        ? t(lang, 'notTarget')
                        : l.toReleaseMinutes === null
                          ? t(lang, 'incomplete')
                          : durationText(lang, l.toReleaseMinutes)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
