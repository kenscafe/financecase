// 架空規程。旧版・新版・監査限定文書を含む。
import type { PolicyDocument } from './types.ts';

/** 出金確認規程の改定日（この日から新版） */
export const WD_POLICY_REVISION_DATE = '2026-11-16';

export const POLICIES: readonly PolicyDocument[] = Object.freeze([
  {
    docId: 'POL-WD-001',
    title: '出金確認規程（架空）',
    version: '1.0',
    effectiveFrom: '2026-04-01',
    expiresOn: WD_POLICY_REVISION_DATE,
    viewableRoles: ['operator', 'supervisor', 'owner'],
    clauses: [
      {
        no: '第3条',
        title: '要確認出金の確認',
        text: '要確認となった出金は、担当者が保留継続または解除推奨を判断し、その理由を記録する。必要に応じて別の担当者が再確認する。',
        tags: ['check'],
      },
      {
        no: '第5条',
        title: '顧客への連絡',
        text: '保留を継続する場合、顧客へ1営業日以内に確認中である旨を連絡する。',
        tags: ['notice'],
      },
    ],
  },
  {
    docId: 'POL-WD-001',
    title: '出金確認規程（架空）',
    version: '2.0',
    effectiveFrom: WD_POLICY_REVISION_DATE,
    expiresOn: null,
    viewableRoles: ['operator', 'supervisor', 'owner'],
    clauses: [
      {
        no: '第3条',
        title: '二者確認',
        text: '要確認となった出金は、別々の担当者2名が独立して判断と理由を記録する。2名の判断が一致しない場合は保留を継続し、再調査とする。',
        tags: ['check'],
      },
      {
        no: '第4条',
        title: '兼務の禁止',
        text: '同一の担当者が一次判断と再確認を兼ねてはならない。',
        tags: ['check'],
      },
      {
        no: '第5条',
        title: '顧客への通知',
        text: '顧客への通知は二者の判断記録後に行い、送信内容・宛先・時刻を記録する。',
        tags: ['notice'],
      },
    ],
  },
  {
    docId: 'POL-AUD-001',
    title: '監査点検要領（架空・監査限定）',
    version: '1.0',
    effectiveFrom: '2026-01-01',
    expiresOn: null,
    viewableRoles: ['supervisor'],
    clauses: [
      {
        no: '第2条',
        title: '事後点検',
        text: '監査担当は要確認取引について、検知理由とルール版、二者の判断と時刻、通知結果を事後に点検し、所見を追記する。元記録は修正しない。',
        tags: ['check', 'audit'],
      },
    ],
  },
].map((d) => Object.freeze(d)) as PolicyDocument[]);
