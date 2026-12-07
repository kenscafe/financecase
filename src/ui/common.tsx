import type { Dispatch } from 'react';
import type { Action, AppState } from '../domain/state.ts';
import type { VisibleOutcome } from '../domain/metrics.ts';
import type { CaseStatus } from '../domain/workflow.ts';
import type { Decision, ScreeningResult } from '../domain/types.ts';

export interface ScreenProps {
  state: AppState;
  dispatch: Dispatch<Action>;
}

export const yen = (n: number) => `${n.toLocaleString('ja-JP')}円`;

/** 状態は色と文字の両方で示す */
export function DecisionBadge({ decision }: { decision: Decision }) {
  return <span className={`badge ${decision === '要確認' ? 'badge-warn' : 'badge-ok'}`}>{decision === '要確認' ? '▲ 要確認' : '● 通常'}</span>;
}

export function OutcomeBadge({ outcome }: { outcome: VisibleOutcome }) {
  const cls =
    outcome === '不正確定' ? 'badge-danger' : outcome === '正当' ? 'badge-ok' : outcome === '未確定' ? 'badge-muted' : 'badge-pending';
  const mark = outcome === '不正確定' ? '✕' : outcome === '正当' ? '○' : outcome === '未確定' ? '－' : '…';
  return <span className={`badge ${cls}`}>{`${mark} ${outcome}`}</span>;
}

export function StatusBadge({ status }: { status: CaseStatus }) {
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
  return <span className={`badge ${cls}`}>{status}</span>;
}

export function ScoreLine({ result, testId }: { result: ScreeningResult; testId?: string }) {
  return (
    <div className="score-line" data-testid={testId}>
      <span className="score">{result.score}点</span>
      <DecisionBadge decision={result.decision} />
    </div>
  );
}

export function Reasons({ result }: { result: ScreeningResult }) {
  if (result.reasons.length === 0) return <p className="muted">該当ルールなし</p>;
  return (
    <ul className="reasons">
      {result.reasons.map((r) => (
        <li key={r.code}>
          {r.label} <strong>+{r.points}</strong>
        </li>
      ))}
    </ul>
  );
}
