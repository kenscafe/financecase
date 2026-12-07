// スクリーニング（説明可能な固定ルール）。
// このモジュールは事後ラベル・送金時刻・操作記録を import しない（テストで検査）。
import type { DataUseConditions, ScoreReason, ScreeningInput, ScreeningResult, Withdrawal } from './types.ts';

export const RULE_VERSION = 'SCR-DEMO-1.0';

/** 実演用の仮定値（要件4） */
export const RULE = Object.freeze({
  amountThreshold: 500_000,
  amountPoints: 40,
  velocityThreshold: 2,
  velocityPoints: 30,
  newDevicePoints: 30,
  reviewThreshold: 60,
});

/**
 * 出金指示時点で取得可能かつ利用許可済みの項目だけを抜き出す。
 * 端末の利用が許可されていない場合、newDevice キー自体を含めない。
 */
export function buildScreeningInput(tx: Withdrawal, conditions: DataUseConditions): ScreeningInput {
  const input: ScreeningInput = { amount: tx.amount, recentCount1h: tx.recentCount1h };
  if (conditions.deviceAllowed) input.newDevice = tx.newDevice;
  return input;
}

/** 許可済み項目のみから採点する純粋関数 */
export function scoreInput(input: ScreeningInput): ScreeningResult {
  const reasons: ScoreReason[] = [];
  const usedFields = ['金額', '直近1時間の出金回数'];
  if (input.amount >= RULE.amountThreshold) {
    reasons.push({ code: 'AMOUNT', label: '金額が50万円以上', points: RULE.amountPoints, deviceDerived: false });
  }
  if (input.recentCount1h >= RULE.velocityThreshold) {
    reasons.push({ code: 'VELOCITY', label: '直近1時間に2回以上の出金', points: RULE.velocityPoints, deviceDerived: false });
  }
  if (input.newDevice !== undefined) {
    usedFields.push('新規端末フラグ');
    if (input.newDevice) {
      reasons.push({ code: 'NEW_DEVICE', label: '新規端末からの指示', points: RULE.newDevicePoints, deviceDerived: true });
    }
  }
  const score = reasons.reduce((s, r) => s + r.points, 0);
  return {
    score,
    decision: score >= RULE.reviewThreshold ? '要確認' : '通常',
    reasons,
    usedFields,
    ruleVersion: RULE_VERSION,
  };
}

export function screen(tx: Withdrawal, conditions: DataUseConditions): ScreeningResult {
  return scoreInput(buildScreeningInput(tx, conditions));
}

export function conditionLabel(c: DataUseConditions): string {
  return c.deviceAllowed ? '端末情報：利用許可' : '端末情報：利用不許可';
}
