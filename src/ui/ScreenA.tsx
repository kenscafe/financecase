import { formatDuration, formatJst, isBefore } from '../domain/clock.ts';
import { findActor, HISTORICAL_TIMINGS, OUTCOME_LABELS, WITHDRAWALS, BASELINE_CONDITIONS } from '../domain/data.ts';
import { caseLatencies, detectionMetrics, periodSummary, visibleOutcome, type Rate } from '../domain/metrics.ts';
import { conditionLabel, screen } from '../domain/scoring.ts';
import { isReview, revealedTxs, simClock } from '../domain/state.ts';
import type { Decision } from '../domain/types.ts';
import { recordedScreening } from '../domain/workflow.ts';
import { DecisionBadge, OutcomeBadge, Reasons, ScoreLine, yen, type ScreenProps } from './common.tsx';

function RateCell({ r }: { r: Rate }) {
  return <span data-testid="rate">{r.text}</span>;
}

export function ScreenA({ state, dispatch }: ScreenProps) {
  const clock = simClock(state);
  const review = isReview(state);
  const shown = revealedTxs(state);
  const actor = findActor(state.actorId);
  const isOwner = actor.role === 'owner';
  const recorded = new Map<string, Decision>(WITHDRAWALS.map((w) => [w.id, recordedScreening(state.events, w.id).decision]));
  const virtual = new Map<string, Decision>(WITHDRAWALS.map((w) => [w.id, screen(w, state.conditions).decision]));
  const periods = periodSummary(WITHDRAWALS, recorded, OUTCOME_LABELS, clock);
  const selected = shown.find((t) => t.id === state.selectedTxId) ?? null;
  const outcomeOf = (id: string) => visibleOutcome(OUTCOME_LABELS.find((l) => l.txId === id), clock);
  const metricBase = { txs: shown, labels: OUTCOME_LABELS, timings: HISTORICAL_TIMINGS, clock };
  const mRecorded = detectionMetrics({ ...metricBase, decisions: recorded });
  const mVirtual = detectionMetrics({ ...metricBase, decisions: virtual });
  const latencies = caseLatencies(state.events, shown, OUTCOME_LABELS, clock, formatDuration);
  const deviceOn = state.conditions.deviceAllowed;

  return (
    <div className="screen">
      <section className="card replay" aria-label="再生操作">
        <h2>取引の再生</h2>
        <p className="muted">指示時刻に沿って合成出金を順に再生します。結果が判明する前は「調査中」と表示します。</p>
        <div className="btn-row">
          {state.playing ? (
            <button type="button" className="btn" data-testid="replay-pause" onClick={() => dispatch({ type: 'REPLAY_PAUSE' })}>
              ❚❚ 一時停止
            </button>
          ) : (
            <button type="button" className="btn btn-primary" data-testid="replay-play" disabled={review} onClick={() => dispatch({ type: 'REPLAY_PLAY' })}>
              ▶ 再生
            </button>
          )}
          <button type="button" className="btn" data-testid="replay-next" disabled={review} onClick={() => dispatch({ type: 'REPLAY_NEXT' })}>
            次の取引へ ⏭
          </button>
          <button type="button" className="btn" data-testid="replay-finish" disabled={review} onClick={() => dispatch({ type: 'REPLAY_FINISH' })}>
            最後まで進めて振り返る
          </button>
        </div>
      </section>

      <div className="grid2">
        <section className="card" aria-label="期間別集計">
          <h2>期間別の件数</h2>
          <div className="table-wrap">
            <table data-testid="period-table">
              <thead>
                <tr>
                  <th>期間</th>
                  <th>出金</th>
                  <th>不正確定</th>
                  <th>要確認</th>
                </tr>
              </thead>
              <tbody>
                {periods.map((p) => (
                  <tr key={p.label}>
                    <td>{p.label}</td>
                    <td className="num">{p.withdrawals}</td>
                    <td className="num">{p.fraudConfirmed}</td>
                    <td className="num">{p.flagged}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small">要確認は記録済みの当初判定（{conditionLabel(BASELINE_CONDITIONS)}）。不正確定はシミュレーション時刻までに判明した件数。</p>
        </section>

        <section className="card" aria-label="取引一覧">
          <h2>取引一覧（{shown.length}/{WITHDRAWALS.length}件）</h2>
          {shown.length === 0 ? (
            <p className="muted">「再生」または「次の取引へ」で開始します。</p>
          ) : (
            <div className="table-wrap">
              <table data-testid="tx-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>指示時刻</th>
                    <th className="num">金額</th>
                    <th>当初判定</th>
                    <th>後日の結果</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((t) => {
                    const r = recordedScreening(state.events, t.id);
                    return (
                      <tr key={t.id} className={t.id === state.selectedTxId ? 'selected' : ''}>
                        <td>
                          <button type="button" className="row-btn" data-testid={`select-${t.id}`} onClick={() => dispatch({ type: 'SELECT_TX', txId: t.id })}>
                            {t.id}
                          </button>
                        </td>
                        <td>{formatJst(t.instructedAt)}</td>
                        <td className="num">{yen(t.amount)}</td>
                        <td>
                          {r.score}点 <DecisionBadge decision={r.decision} />
                        </td>
                        <td>
                          <OutcomeBadge outcome={outcomeOf(t.id)} />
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
        <section className="card" aria-label="取引の詳細" data-testid="tx-detail">
          <h2>
            {selected.id} の判定根拠 <span className="muted small">仮名ID {selected.pseudonymId}</span>
          </h2>
          <div className="grid2">
            <div>
              <h3>出金指示時点で使える項目</h3>
              <dl className="kv">
                <dt>指示時刻</dt>
                <dd>{formatJst(selected.instructedAt)}</dd>
                <dt>金額</dt>
                <dd>{yen(selected.amount)}</dd>
                <dt>直近1時間の出金回数（今回を除く）</dt>
                <dd>{selected.recentCount1h}回</dd>
                <dt>新規端末</dt>
                <dd data-testid="detail-device">{deviceOn ? (selected.newDevice ? 'はい（新規端末）' : 'いいえ（既知端末）') : '利用不許可のため表示しません'}</dd>
              </dl>
            </div>
            <div>
              <h3>記録済みの当初判定</h3>
              <ScoreLine result={recordedScreening(state.events, selected.id)} testId="detail-score" />
              <Reasons result={recordedScreening(state.events, selected.id)} />
              <p className="muted small">
                ルール版 {recordedScreening(state.events, selected.id).ruleVersion} ／ 当時の利用条件：{conditionLabel(BASELINE_CONDITIONS)}
              </p>
              <div className="after-fact">
                <h3>後日判明する結果（判定には使用しない）</h3>
                <OutcomeBadge outcome={outcomeOf(selected.id)} />
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="card" aria-label="データ利用条件と比較">
        <h2>データ利用条件と仮想比較</h2>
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
            <span>端末情報（新規端末フラグ）の利用を許可</span>
          </label>
          <span className={`badge ${deviceOn ? 'badge-info' : 'badge-muted'}`} data-testid="device-state">
            {deviceOn ? '許可' : '不許可'}
          </span>
        </div>
        {!isOwner && <p className="muted small">切替はデータオーナー（DO-01）のみ。役割を切り替えてください。</p>}
        <p className="note">仮想比較です。既存の操作記録・当初の判定は上書きしません。</p>

        {shown.length > 0 && (
          <>
            <div className="table-wrap">
              <table data-testid="compare-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>当初判定（記録済）</th>
                    <th>比較：現在の条件（{deviceOn ? '端末許可' : '端末不許可'}）</th>
                    <th>比較の理由</th>
                    <th>後日の結果</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((t) => {
                    const rec = recordedScreening(state.events, t.id);
                    const v = screen(t, state.conditions);
                    const changed = rec.decision !== v.decision;
                    return (
                      <tr key={t.id} data-testid={`compare-${t.id}`} className={changed ? 'changed' : ''}>
                        <td>{t.id}</td>
                        <td>
                          {rec.score}点 <DecisionBadge decision={rec.decision} />
                        </td>
                        <td data-testid={`compare-${t.id}-virtual`}>
                          {v.score}点 <DecisionBadge decision={v.decision} />
                          {changed && <span className="badge badge-changed">判定が変化</span>}
                        </td>
                        <td data-testid={`compare-${t.id}-reasons`}>{v.reasons.map((r) => r.label).join('、') || '該当ルールなし'}</td>
                        <td>
                          <OutcomeBadge outcome={outcomeOf(t.id)} />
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
                    <th>指標（合成データ）</th>
                    <th>当初条件（記録済）</th>
                    <th>現在の条件（仮想）</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>送金前検知率</td>
                    <td><RateCell r={mRecorded.preTransferDetection} /></td>
                    <td><RateCell r={mVirtual.preTransferDetection} /></td>
                  </tr>
                  <tr>
                    <td>誤検知率</td>
                    <td><RateCell r={mRecorded.falsePositive} /></td>
                    <td><RateCell r={mVirtual.falsePositive} /></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="muted small" data-testid="population">
              合成データ・母数：表示中の取引{mRecorded.population.total}件（不正確定{mRecorded.population.fraud}件・正当{mRecorded.population.legit}件・未確定／調査中{mRecorded.population.excluded}件は分母外）。
              送金前検知率＝送金前に検知できた不正確定÷不正確定。誤検知率＝要確認となった正当÷正当。実PoCの合格水準は関係者と合意します。
            </p>
          </>
        )}
      </section>

      {review && (
        <section className="card" aria-label="振り返り" data-testid="review">
          <h2>振り返り：確定結果と当時のスコア</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>当時のスコア</th>
                  <th>確定結果</th>
                  <th>評価</th>
                </tr>
              </thead>
              <tbody>
                {WITHDRAWALS.map((t) => {
                  const r = recordedScreening(state.events, t.id);
                  const o = outcomeOf(t.id);
                  const flagged = r.decision === '要確認';
                  const tm = HISTORICAL_TIMINGS.find((x) => x.txId === t.id)!;
                  const evalText =
                    o === '不正確定'
                      ? flagged
                        ? isBefore(tm.simDetectedAt, tm.transferredAt)
                          ? '送金前に検知'
                          : '検知したが送金後'
                        : '見逃し'
                      : o === '正当'
                        ? flagged
                          ? '誤検知'
                          : '正常（通常扱い）'
                        : '分母外（未確定）';
                  return (
                    <tr key={t.id}>
                      <td>{t.id}</td>
                      <td>
                        {r.score}点 <DecisionBadge decision={r.decision} />
                      </td>
                      <td>
                        <OutcomeBadge outcome={o} />
                      </td>
                      <td>{evalText}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {shown.length > 0 && (
        <section className="card" aria-label="対応時間">
          <h2>対応時間（シミュレーション時計）</h2>
          <div className="table-wrap">
            <table data-testid="latency-table">
              <thead>
                <tr>
                  <th>要確認取引</th>
                  <th>検知から模擬通知まで</th>
                  <th>正当取引：検知から保留解除まで</th>
                </tr>
              </thead>
              <tbody>
                {latencies.map((l) => (
                  <tr key={l.txId}>
                    <td>{l.txId}</td>
                    <td>{l.toNotice}</td>
                    <td>{l.toRelease ?? '対象外（正当と確定していない）'}</td>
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
