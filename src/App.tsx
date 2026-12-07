import { useEffect, useReducer } from 'react';
import { formatJst } from './domain/clock.ts';
import { ACTORS, WITHDRAWALS } from './domain/data.ts';
import { initialState, isReview, reducer, simClock, type Lang, type Tab } from './domain/state.ts';
import { actorLabel, messageText, t, type UiKey } from './i18n.ts';
import { ScreenA } from './ui/ScreenA.tsx';
import { ScreenB } from './ui/ScreenB.tsx';
import { ScreenC } from './ui/ScreenC.tsx';

const TABS: { id: Tab; key: UiKey }[] = [
  { id: 'A', key: 'tabA' },
  { id: 'B', key: 'tabB' },
  { id: 'C', key: 'tabC' },
];

const LANGS: { id: Lang; label: string }[] = [
  { id: 'ja', label: '日本語' },
  { id: 'en', label: 'English' },
];

export const REPLAY_INTERVAL_MS = 1600;

export function App() {
  const [state, dispatch] = useReducer(reducer, undefined, initialState);
  const lang = state.lang;

  useEffect(() => {
    if (!state.playing) return;
    const id = setInterval(() => dispatch({ type: 'REPLAY_NEXT' }), REPLAY_INTERVAL_MS);
    return () => clearInterval(id);
  }, [state.playing]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = lang === 'en' ? 'Fraud countermeasures demo (synthetic data)' : '不正出金対策デモ（合成データ）';
  }, [lang]);

  const clock = simClock(state);
  const phase =
    state.replayIndex < 0
      ? t(lang, 'phaseBefore')
      : isReview(state)
        ? t(lang, 'phaseReview')
        : t(lang, 'phasePlaying', { n: state.replayIndex + 1, total: WITHDRAWALS.length });

  return (
    <div className="app">
      <div className="demo-banner" role="note" data-testid="demo-banner">
        {t(lang, 'banner')}
      </div>
      <header className="app-header">
        <div className="title-block">
          <h1>{t(lang, 'appTitle')}</h1>
          <p className="clock" data-testid="sim-clock">
            {t(lang, 'simTime')} <strong>{formatJst(clock)}</strong>
            <span className="phase">{phase}</span>
          </p>
        </div>
        <div className="header-controls">
          <div className="lang-switch" role="group" aria-label={t(lang, 'langLabel')}>
            {LANGS.map((l) => (
              <button
                key={l.id}
                type="button"
                lang={l.id}
                aria-pressed={lang === l.id}
                data-testid={`lang-${l.id}`}
                className={`lang-btn ${lang === l.id ? 'on' : ''}`}
                onClick={() => dispatch({ type: 'SET_LANG', lang: l.id })}
              >
                {l.label}
              </button>
            ))}
          </div>
          <label className="role-select">
            <span>{t(lang, 'roleLabel')}</span>
            <select
              data-testid="role-select"
              value={state.actorId}
              onChange={(e) => dispatch({ type: 'SET_ACTOR', actorId: e.target.value })}
            >
              {ACTORS.map((a) => (
                <option key={a.id} value={a.id}>
                  {actorLabel(lang, a.id, a.label)}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="btn btn-ghost" data-testid="reset" onClick={() => dispatch({ type: 'RESET' })}>
            {t(lang, 'reset')}
          </button>
        </div>
      </header>

      <nav className="tabs" role="tablist" aria-label={t(lang, 'tabsAria')}>
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={state.tab === tab.id}
            data-testid={`tab-${tab.id}`}
            className={`tab ${state.tab === tab.id ? 'active' : ''}`}
            onClick={() => dispatch({ type: 'SET_TAB', tab: tab.id })}
          >
            {t(lang, tab.key)}
          </button>
        ))}
      </nav>

      {state.message && (
        <div
          className={`message message-${state.message.kind}`}
          role={state.message.kind === 'error' ? 'alert' : 'status'}
          data-testid="message"
        >
          <span className="message-kind">
            {t(lang, state.message.kind === 'error' ? 'msgError' : state.message.kind === 'info' ? 'msgInfo' : 'msgSuccess')}
          </span>
          <span>{messageText(lang, state.message.code, state.message.text)}</span>
          <button type="button" className="btn-link" onClick={() => dispatch({ type: 'DISMISS_MESSAGE' })}>
            {t(lang, 'close')}
          </button>
        </div>
      )}

      <main>
        {state.tab === 'A' && <ScreenA state={state} dispatch={dispatch} />}
        {state.tab === 'B' && <ScreenB state={state} dispatch={dispatch} />}
        {state.tab === 'C' && <ScreenC state={state} dispatch={dispatch} />}
      </main>
      <footer className="app-footer">{t(lang, 'footer')}</footer>
    </div>
  );
}
