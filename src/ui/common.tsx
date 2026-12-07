import type { Dispatch } from 'react';
import type { Action, AppState, Lang } from '../domain/state.ts';
import type { VisibleOutcome } from '../domain/metrics.ts';
import type { CaseStatus } from '../domain/workflow.ts';
import type { Decision, ScreeningResult } from '../domain/types.ts';
import { decisionLabel, outcomeLabel, reasonLabel, statusLabel, t } from '../i18n.ts';

export interface ScreenProps {
  state: AppState;
  dispatch: Dispatch<Action>;
}

/** 状態は色と文字の両方で示す */
export function DecisionBadge({ decision, lang }: { decision: Decision; lang: Lang }) {
  return (
    <span className={`badge ${decision === '要確認' ? 'badge-warn' : 'badge-ok'}`}>
      {decision === '要確認' ? '▲ ' : '● '}
      {decisionLabel(lang, decision)}
    </span>
  );
}

export function OutcomeBadge({ outcome, lang }: { outcome: VisibleOutcome; lang: Lang }) {
  const cls =
    outcome === '不正確定' ? 'badge-danger' : outcome === '正当' ? 'badge-ok' : outcome === '未確定' ? 'badge-muted' : 'badge-pending';
  const mark = outcome === '不正確定' ? '✕' : outcome === '正当' ? '○' : outcome === '未確定' ? '－' : '…';
  return <span className={`badge ${cls}`}>{`${mark} ${outcomeLabel(lang, outcome)}`}</span>;
}

export function StatusBadge({ status, lang }: { status: CaseStatus; lang: Lang }) {
  const cls =
    status === '確定：保留解除'
      ? 'badge-ok'
      : status === '確定：保留継続'
        ? 'badge-info'
        : status === '再調査（保留継続）'
          ? 'badge-danger'
          : status === '対象外'
            ? 'badge-muted'
            : 'badge-pending';
  return <span className={`badge ${cls}`}>{statusLabel(lang, status)}</span>;
}

export function ScoreLine({ result, lang, testId }: { result: ScreeningResult; lang: Lang; testId?: string }) {
  return (
    <div className="score-line" data-testid={testId}>
      <span className="score">{t(lang, 'points', { n: result.score })}</span>
      <DecisionBadge decision={result.decision} lang={lang} />
    </div>
  );
}

export function Reasons({ result, lang }: { result: ScreeningResult; lang: Lang }) {
  if (result.reasons.length === 0) return <p className="muted">{t(lang, 'noRule')}</p>;
  return (
    <ul className="reasons">
      {result.reasons.map((r) => (
        <li key={r.code}>
          {reasonLabel(lang, r)} <strong>+{r.points}</strong>
        </li>
      ))}
    </ul>
  );
}
