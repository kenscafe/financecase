// PoC申請案（未承認）。デモ操作は実データの利用承認ではない。
import type { DataUseConditions } from './types.ts';

export const TO_BE_DISCUSSED = '要協議';

export interface PocRow {
  /** 表示言語の切替に使うキー */
  key: string;
  item: string;
  proposal: string;
  agreed: boolean;
}

export function pocProposal(conditions: DataUseConditions): PocRow[] {
  return [
    { key: 'purpose', item: '目的', proposal: '過去の出金データで、送金前検知率と誤検知率を測り、二者確認の運用負荷を見積もる', agreed: true },
    { key: 'period', item: '対象期間案', proposal: '過去30日分（期間はデータオーナーが指定）', agreed: true },
    { key: 'fields', item: '許可項目', proposal: '仮名ID、指示時刻、金額、直近1時間の出金回数、事後の調査結果と確定時刻', agreed: true },
    {
      key: 'device',
      item: '任意の端末項目',
      proposal: conditions.deviceAllowed
        ? '新規端末フラグを含める案（デモで許可に設定中・検知率と誤検知率の双方に影響）'
        : '新規端末フラグを含めない案（デモで不許可に設定中）',
      agreed: false,
    },
    { key: 'users', item: '利用者', proposal: '不正対策担当・データエンジニア（人数・所属は未定）', agreed: false },
    { key: 'location', item: '処理場所', proposal: '社内環境（AIDPを想定したデータ層の設置場所は未定）', agreed: false },
    { key: 'deletion', item: '削除期限', proposal: 'PoC終了後の削除期限は未定', agreed: false },
    { key: 'approvers', item: '承認者', proposal: 'データオーナー・不正対策責任者・監査責任者（確定していない）', agreed: false },
  ];
}
