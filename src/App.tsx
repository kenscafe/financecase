import { useEffect, useReducer } from 'react';
import { formatJst } from './domain/clock.ts';
import { ACTORS, WITHDRAWALS } from './domain/data.ts';
import { initialState, isReview, reducer, simClock, type Tab } from './domain/state.ts';
import { ScreenA } from './ui/ScreenA.tsx';
import { ScreenB } from './ui/ScreenB.tsx';
import { ScreenC } from './ui/ScreenC.tsx';

const TABS: { id: Tab; label: string }[] = [
  { id: 'A', label: 'A. 取引履歴・データ利用条件' },
  { id: 'B', label: 'B. 二者確認・顧客通知' },
  { id: 'C', label: 'C. 監査・規程照会・申請案' },
];

export const REPLAY_INTERVAL_MS = 1600;

export function App() {
  const [state, dispatch] = useReducer(reducer, undefined, initialState);

  useEffect(() => {
    if (!state.playing) return;
    const id = setInterval(() => dispatch({ type: 'REPLAY_NEXT' }), REPLAY_INTERVAL_MS);
    return () => clearInterval(id);
  }, [state.playing]);

  const clock = simClock(state);
  const phase = state.replayIndex < 0 ? '再生前' : isReview(state) ? '振り返り（事後）' : `再生中 ${state.replayIndex + 1}/${WITHDRAWALS.length}`;

  return (
    <div className="app">
      <div className="demo-banner" role="note" data-testid="demo-banner">
        合成データによるデモ ｜ 本番出金・実通知・実顧客データ・外部LLM・実認証は使用していません
      </div>
      <header className="app-header">
        <div className="title-block">
          <h1>不正出金対策デモ（Dell AIDP を想定したデータ層）</h1>
          <p className="clock" data-testid="sim-clock">
            シミュレーション時刻 <strong>{formatJst(clock)}</strong>
            <span className="phase">{phase}</span>
          </p>
        </div>
        <div className="header-controls">
          <label className="role-select">
            <span>表示上の役割（デモ操作）</span>
            <select
              data-testid="role-select"
              value={state.actorId}
              onChange={(e) => dispatch({ type: 'SET_ACTOR', actorId: e.target.value })}
            >
              {ACTORS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="btn btn-ghost" data-testid="reset" onClick={() => dispatch({ type: 'RESET' })}>
            最初から
          </button>
        </div>
      </header>

      <nav className="tabs" role="tablist" aria-label="画面">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={state.tab === t.id}
            data-testid={`tab-${t.id}`}
            className={`tab ${state.tab === t.id ? 'active' : ''}`}
            onClick={() => dispatch({ type: 'SET_TAB', tab: t.id })}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {state.message && (
        <div
          className={`message message-${state.message.kind}`}
          role={state.message.kind === 'error' ? 'alert' : 'status'}
          data-testid="message"
        >
          <span className="message-kind">{state.message.kind === 'error' ? '拒否' : state.message.kind === 'info' ? 'お知らせ' : '完了'}</span>
          <span>{state.message.text}</span>
          <button type="button" className="btn-link" onClick={() => dispatch({ type: 'DISMISS_MESSAGE' })}>
            閉じる
          </button>
        </div>
      )}

      <main>
        {state.tab === 'A' && <ScreenA state={state} dispatch={dispatch} />}
        {state.tab === 'B' && <ScreenB state={state} dispatch={dispatch} />}
        {state.tab === 'C' && <ScreenC state={state} dispatch={dispatch} />}
      </main>
      <footer className="app-footer">
        表示上の役割切替はデモ操作です。本番の権限制御は別途検証します。数値・規程・顧客はすべて架空です。
      </footer>
    </div>
  );
}
