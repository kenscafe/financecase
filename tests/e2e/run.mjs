// E2E：ビルド成果物を配信し、5分台本を最後まで操作する。デスクトップ／iPad横向き／iPhoneで表示確認。
// 実行: npm run test:e2e   （Playwright の Chromium が必要: npx playwright install chromium）
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { startServer } from '../../scripts/serve.mjs';

const PORT = 4179;
const BASE = `http://localhost:${PORT}/`;
const OUT = 'test-results';
mkdirSync(OUT, { recursive: true });

const results = [];
async function step(name, fn) {
  try {
    await fn();
    results.push(['PASS', name]);
    console.log(`  ✔ ${name}`);
  } catch (e) {
    results.push(['FAIL', name, e.message]);
    console.log(`  ✘ ${name}\n    ${e.message.split('\n').slice(0, 6).join('\n    ')}`);
  }
}

const server = await startServer(resolve('dist'), PORT);
const browser = await chromium.launch();

function watchErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('request', (r) => {
    if (!r.url().startsWith(BASE)) errors.push(`外部リクエスト: ${r.url()}`);
  });
  return errors;
}

const tid = (id) => `[data-testid="${id}"]`;
const msg = async (page) => (await page.locator(tid('message')).textContent()) ?? '';

/* ---------- 5分台本（デスクトップ） ---------- */
console.log('5分台本（デスクトップ 1440x900）');
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = watchErrors(page);
  await page.goto(BASE);

  await step('全画面に「合成データによるデモ」を表示', async () => {
    for (const t of ['A', 'B', 'C']) {
      await page.click(tid(`tab-${t}`));
      assert.match(await page.locator(tid('demo-banner')).textContent(), /合成データによるデモ/);
    }
    await page.click(tid('tab-A'));
  });

  await step('0:00 W01を再生し、後日結果と区別して理由を示す', async () => {
    await page.click(tid('replay-next'));
    assert.match(await page.locator(tid('detail-score')).textContent(), /70点.*要確認/);
    const detail = await page.locator(tid('tx-detail')).textContent();
    assert.match(detail, /金額が50万円以上/);
    assert.match(detail, /新規端末からの指示/);
    assert.match(detail, /後日判明する結果（判定には使用しない）…? ?調査中/);
    await page.screenshot({ path: `${OUT}/01-desktop-A-W01.png`, fullPage: true });
  });

  await step('1:00 二者確認：一次判断前の二次確認・二者確認前の通知・同一担当者を拒否', async () => {
    await page.click(tid('tab-B'));
    await page.click(tid('case-W01'));
    await page.click(tid('submit-second'));
    assert.match(await msg(page), /一次判断の前に再確認は登録できません/);
    await page.click(tid('preview-notice'));
    assert.match(await msg(page), /二者確認の完了前に通知はできません/);
    await page.click(tid('choice-保留継続'));
    await page.click(tid('submit-first'));
    assert.match(await msg(page), /一次判断を登録しました/);
    await page.click(tid('preview-notice'));
    assert.match(await msg(page), /二者確認の完了前に通知はできません/);
    await page.click(tid('submit-second'));
    assert.match(await msg(page), /同一担当者による二回目の確認はできません/);
  });

  await step('1:30 担当者Bが登録し、通知をプレビュー・二重クリックしても模擬送信は1件', async () => {
    await page.selectOption(tid('role-select'), 'OP-02');
    await page.click(tid('submit-second'));
    assert.match(await page.locator(tid('second-record')).textContent(), /OP-02/);
    await page.click(tid('preview-notice'));
    assert.match(await page.locator(tid('notice-preview')).textContent(), /出金のお申し込みについて確認しています。取引状況はアプリ内でご確認ください/);
    await page.locator(tid('send-notice')).dblclick();
    await page.locator(tid('notice-sent')).waitFor();
    await page.screenshot({ path: `${OUT}/02-desktop-B-W01.png`, fullPage: true });
  });

  await step('2:15 監査役で記録を点検し、当時の規程（旧版）を引用。監査限定文書も参照可', async () => {
    await page.selectOption(tid('role-select'), 'SV-01');
    await page.click(tid('tab-C'));
    await page.click(tid('audit-select-W01'));
    const kinds = await page.locator(`${tid('timeline')} tbody tr`).evaluateAll((rows) => rows.map((r) => r.dataset.kind));
    assert.equal(kinds.filter((k) => k === 'NOTICE_SENT_MOCK').length, 1, '模擬送信の記録は1件');
    for (const k of ['INSTRUCTED', 'SCREENED', 'FIRST_REVIEW', 'SECOND_REVIEW', 'CASE_DECIDED', 'NOTICE_SENT_MOCK']) assert.ok(kinds.includes(k), k);
    assert.match(await page.locator(tid('timeline')).textContent(), /SCR-DEMO-1\.0/);
    await page.click(tid('rag-q-Q_CHECK'));
    await page.click(tid('rag-ask'));
    const versions = await page.locator(`${tid('rag-citations')} li`).evaluateAll((l) => l.map((x) => `${x.dataset.doc}@${x.dataset.version}`));
    assert.ok(versions.includes('POL-WD-001@1.0'), versions.join());
    assert.ok(!versions.includes('POL-WD-001@2.0'));
    assert.ok(versions.includes('POL-AUD-001@1.0'), '監査役は監査限定文書を参照できる');
    await page.fill(tid('audit-note'), '二者の判断と通知時刻を確認。規程第1.0版どおり。');
    await page.click(tid('audit-submit'));
    assert.equal(await page.locator(`${tid('timeline')} tr[data-kind="AUDIT_NOTE"]`).count(), 1);
    await page.screenshot({ path: `${OUT}/03-desktop-C-audit.png`, fullPage: true });
  });

  await step('役割変更で前の回答を消去', async () => {
    await page.selectOption(tid('role-select'), 'OP-01');
    assert.equal(await page.locator(tid('rag-answer')).count(), 0);
  });

  let w01TimelineBefore = '';
  await step('3:15 オーナーが端末利用を切り替え、W01とW02を比較（記録は不変）', async () => {
    w01TimelineBefore = await page.locator(tid('timeline')).textContent();
    await page.selectOption(tid('role-select'), 'DO-01');
    await page.click(tid('tab-A'));
    await page.click(tid('replay-finish'));
    for (const id of ['W01', 'W02']) assert.match(await page.locator(tid(`compare-${id}-virtual`)).textContent(), /70点.*要確認/);
    await page.click(tid('device-switch'), { force: true });
    assert.match(await page.locator(tid('device-state')).textContent(), /不許可/);
    for (const id of ['W01', 'W02']) {
      assert.match(await page.locator(tid(`compare-${id}-virtual`)).textContent(), /40点.*通常/);
      assert.doesNotMatch(await page.locator(tid(`compare-${id}-reasons`)).textContent(), /端末/);
    }
    assert.match(await page.locator(tid('compare-W03-virtual')).textContent(), /70点.*要確認/);
    const compareText = await page.locator(tid('compare-table')).textContent();
    assert.doesNotMatch(compareText.replace(/比較：現在の条件（端末不許可）/, ''), /新規端末/);
    await page.click(tid('select-W01'));
    assert.match(await page.locator(tid('detail-device')).textContent(), /利用不許可/);
    assert.match(await page.locator(tid('detail-score')).textContent(), /70点/, '当初判定は70点のまま');
    const metrics = await page.locator(tid('metrics-table')).textContent();
    assert.match(metrics, /60%（3\/5件）.*20%（1\/5件）/);
    assert.match(metrics, /40%（2\/5件）.*0%（0\/5件）/);
    await page.screenshot({ path: `${OUT}/04-desktop-A-compare.png`, fullPage: true });
    await page.click(tid('tab-C'));
    await page.click(tid('audit-select-W01'));
    assert.equal(await page.locator(tid('timeline')).textContent(), w01TimelineBefore, '記録済みの判断・時刻は変化しない');
  });

  await step('4:15 PoC申請案：項目一覧と「要協議」「申請案」表示', async () => {
    const poc = await page.locator(tid('poc')).textContent();
    for (const k of ['申請案', '目的', '対象期間案', '30日', '許可項目', '任意の端末項目', '利用者', '処理場所', '削除期限', '承認者', '要協議']) assert.ok(poc.includes(k), k);
    assert.match(poc, /含めない案/);
    await page.screenshot({ path: `${OUT}/05-desktop-C-poc.png`, fullPage: true });
  });

  await step('取引日が改定日以降なら新版、一般担当には監査限定文書・回答を出さない', async () => {
    await page.selectOption(tid('role-select'), 'OP-01');
    await page.click(tid('audit-select-W03'));
    await page.click(tid('rag-q-Q_CHECK'));
    await page.click(tid('rag-ask'));
    const versions = await page.locator(`${tid('rag-citations')} li`).evaluateAll((l) => l.map((x) => `${x.dataset.doc}@${x.dataset.version}`));
    assert.deepEqual([...new Set(versions)], ['POL-WD-001@2.0']);
    assert.doesNotMatch(await page.locator(tid('rag-candidates')).evaluate((n) => n.textContent), /POL-AUD-001/);
    await page.click(tid('rag-q-Q_AUDIT'));
    await page.click(tid('rag-ask'));
    assert.match(await page.locator(tid('rag-no-basis')).textContent(), /参照可能な根拠なし/);
  });

  await step('不一致は再調査となり、監査前でも二者の判断と通知を追跡できる（W02）', async () => {
    await page.click(tid('tab-B'));
    await page.click(tid('case-W02'));
    await page.click(tid('choice-保留継続'));
    await page.click(tid('submit-first'));
    await page.selectOption(tid('role-select'), 'OP-02');
    await page.click(tid('choice-解除推奨'));
    await page.click(tid('submit-second'));
    assert.match(await page.locator(tid('case-W02')).textContent(), /再調査（保留継続）/);
    await page.click(tid('preview-notice'));
    await page.click(tid('send-notice'));
    await page.click(tid('tab-C'));
    const kinds = await page.locator(`${tid('timeline')} tbody tr`).evaluateAll((rows) => rows.map((r) => r.dataset.kind));
    assert.deepEqual(kinds, ['INSTRUCTED', 'SCREENED', 'FIRST_REVIEW', 'SECOND_REVIEW', 'CASE_DECIDED', 'NOTICE_PREVIEWED', 'NOTICE_SENT_MOCK']);
  });

  await step('集計：未通知は「未完了」、正当の解除時間を別表示', async () => {
    await page.click(tid('tab-A'));
    const lat = await page.locator(tid('latency-table')).textContent();
    assert.match(lat, /W01.*17分/);
    assert.match(lat, /W03未完了/);
    assert.match(lat, /W02.*未完了/, 'W02は再調査のため保留解除は未完了');
  });

  await step('日本語／English 切替：全画面が英語になり、記録・状態は変わらない', async () => {
    const JP = /[\u3040-\u30ff\u4e00-\u9faf]/;
    const visibleText = () =>
      page.evaluate(() => {
        const clone = document.querySelector('.app').cloneNode(true);
        clone.querySelectorAll('[data-testid="lang-ja"], .audit-row, [data-testid="audit-note"], option').forEach((n) => n.remove());
        return clone.innerText;
      });
    await page.click(tid('tab-A'));
    const latBefore = await page.locator(tid('latency-table')).textContent();
    await page.click(tid('lang-en'));
    assert.equal(await page.locator('html').getAttribute('lang'), 'en');
    assert.equal(await page.locator(tid('lang-en')).getAttribute('aria-pressed'), 'true');
    assert.match(await page.locator(tid('demo-banner')).textContent(), /Demo with synthetic data/);
    assert.match(await page.locator(tid('compare-W01-virtual')).textContent(), /40 pts.*Normal/);
    assert.match(await page.locator(tid('metrics-table')).textContent(), /60% \(3\/5\).*20% \(1\/5\)/);
    assert.match(await page.locator(tid('latency-table')).textContent(), /W01.*17 min/);
    let txt = await visibleText();
    assert.doesNotMatch(txt, JP, `画面Aに日本語: ${txt.match(new RegExp('.{0,30}' + JP.source + '.{0,30}'))?.[0]}`);
    await page.click(tid('tab-B'));
    await page.click(tid('case-W01'));
    assert.match(await page.locator(tid('first-record')).textContent(), /Keep hold/);
    assert.match(await page.locator(tid('notice-preview')).textContent(), /We are reviewing your withdrawal request/);
    txt = await visibleText();
    assert.doesNotMatch(txt, JP, `画面Bに日本語: ${txt.match(new RegExp('.{0,30}' + JP.source + '.{0,30}'))?.[0]}`);
    await page.click(tid('case-W03'));
    await page.click(tid('preview-notice'));
    assert.match(await msg(page), /Notices are blocked until both reviews are recorded/);
    assert.match(await page.locator(tid('message')).textContent(), /^Rejected/);
    await page.click(tid('tab-C'));
    await page.click(tid('audit-select-W03'));
    await page.click(tid('rag-q-Q_CHECK'));
    await page.click(tid('rag-ask'));
    assert.match(await page.locator(tid('rag-citations')).textContent(), /Art\. 3.*Two-person review/);
    assert.match(await page.locator(tid('timeline')).textContent(), /Awaiting|Review required|pts/);
    assert.match(await page.locator(tid('poc')).textContent(), /To be discussed/);
    txt = await visibleText();
    assert.doesNotMatch(txt, JP, `画面Cに日本語: ${txt.match(new RegExp('.{0,30}' + JP.source + '.{0,30}'))?.[0]}`);
    await page.click(tid('lang-ja'));
    assert.equal(await page.locator('html').getAttribute('lang'), 'ja');
    await page.click(tid('tab-A'));
    assert.equal(await page.locator(tid('latency-table')).textContent(), latBefore, '切替前後で記録・集計が同じ');
    await page.screenshot({ path: `${OUT}/06-desktop-after-lang-toggle.png` });
  });

  await step('「最初から」で操作履歴が消え、同じシナリオを再演できる', async () => {
    await page.click(tid('reset'));
    assert.equal(await page.locator(tid('tx-table')).count(), 0);
    await page.click(tid('replay-next'));
    await page.click(tid('tab-B'));
    await page.click(tid('case-W01'));
    assert.match(await page.locator(tid('first-record')).textContent(), /未登録/);
    await page.click(tid('submit-first'));
    assert.match(await page.locator(tid('first-record')).textContent(), /2026\/11\/03 10:19/, '同じ時刻で再演');
  });

  await step('再読込で開始状態に戻る', async () => {
    await page.reload();
    assert.match(await page.locator(tid('sim-clock')).textContent(), /2026\/11\/01 00:00.*再生前/);
  });

  await step('再生・一時停止が指示時刻に沿って進む', async () => {
    await page.click(tid('replay-play'));
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="tx-table"] tbody tr').length >= 2, null, { timeout: 5000 });
    await page.click(tid('replay-pause'));
    const n = await page.locator(`${tid('tx-table')} tbody tr`).count();
    await page.waitForTimeout(2000);
    assert.equal(await page.locator(`${tid('tx-table')} tbody tr`).count(), n, '一時停止中は進まない');
  });

  await step('コンソールエラー・外部リクエストなし', async () => {
    assert.deepEqual(errors, []);
  });
  await page.close();
}

/* ---------- 端末別の表示確認 ---------- */
const DEVICES = [
  { name: 'desktop', viewport: { width: 1440, height: 900 }, hasTouch: false },
  { name: 'ipad-landscape', viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
  { name: 'ipad-landscape-small', viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
  { name: 'iphone-portrait', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 },
];

for (const d of DEVICES) {
  console.log(`表示確認（${d.name} ${d.viewport.width}x${d.viewport.height}）`);
  const ctx = await browser.newContext(d);
  const page = await ctx.newPage();
  const errors = watchErrors(page);
  await page.goto(BASE);
  const act = (sel) => (d.hasTouch ? page.tap(sel) : page.click(sel));
  const noHorizontalOverflow = async () => {
    const [sw, iw] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    assert.ok(sw <= iw + 1, `横スクロール発生 ${sw} > ${iw}`);
  };
  const minTouch = async (sel) => {
    const box = await page.locator(sel).first().boundingBox();
    assert.ok(box && box.height >= 44 && box.width >= 44, `${sel} のタッチ領域 ${JSON.stringify(box)}`);
  };

  await step(`[${d.name}] 一覧を確認でき、ページ全体の横スクロールなし`, async () => {
    await act(tid('replay-finish'));
    await page.locator(tid('tx-table')).scrollIntoViewIfNeeded();
    assert.ok(await page.locator(tid('tx-table')).isVisible());
    assert.equal(await page.locator(`${tid('tx-table')} tbody tr`).count(), 12);
    await noHorizontalOverflow();
    await minTouch(tid('select-W01'));
    await minTouch(tid('replay-next'));
    await page.screenshot({ path: `${OUT}/layout-${d.name}-A.png`, fullPage: true });
  });

  await step(`[${d.name}] 判断ボタンをタッチ操作でき、状態は色と文字で示す`, async () => {
    await act(tid('tab-B'));
    await act(tid('case-W01'));
    for (const s of ['submit-first', 'submit-second', 'choice-保留継続', 'choice-解除推奨', 'preview-notice', 'send-notice']) {
      await page.locator(tid(s)).scrollIntoViewIfNeeded();
      assert.ok(await page.locator(tid(s)).isVisible(), s);
      await minTouch(tid(s));
    }
    await act(tid('submit-first'));
    const badge = page.locator(`${tid('case-W01')} .badge`);
    assert.match(await badge.textContent(), /再確認待ち/);
    const bg = await badge.evaluate((n) => getComputedStyle(n).backgroundColor);
    assert.notEqual(bg, 'rgba(0, 0, 0, 0)', '状態バッジに背景色');
    await noHorizontalOverflow();
    await page.screenshot({ path: `${OUT}/layout-${d.name}-B.png`, fullPage: true });
  });

  await step(`[${d.name}] 根拠条項を確認できる`, async () => {
    await act(tid('tab-C'));
    await act(tid('audit-select-W03'));
    await act(tid('rag-ask'));
    await page.locator(tid('rag-citations')).scrollIntoViewIfNeeded();
    assert.ok(await page.locator(tid('rag-citations')).isVisible());
    assert.match(await page.locator(tid('rag-citations')).textContent(), /第3条/);
    await noHorizontalOverflow();
    await page.screenshot({ path: `${OUT}/layout-${d.name}-C.png`, fullPage: true });
  });

  if (d.name === 'iphone-portrait') {
    await step('[iphone-portrait] 2カラムが縦積みになる', async () => {
      const cols = await page.evaluate(() => getComputedStyle(document.querySelector('.grid2')).gridTemplateColumns.split(' ').length);
      assert.equal(cols, 1);
    });
  } else if (d.name !== 'desktop') {
    await step(`[${d.name}] iPad横向きは2カラム表示`, async () => {
      const cols = await page.evaluate(() => getComputedStyle(document.querySelector('.grid2')).gridTemplateColumns.split(' ').length);
      assert.equal(cols, 2);
    });
  }

  await step(`[${d.name}] English 表示でも横スクロールなく、切替ボタンをタッチ操作できる`, async () => {
    await minTouch(tid('lang-en'));
    await act(tid('lang-en'));
    for (const tab of ['A', 'B', 'C']) {
      await act(tid(`tab-${tab}`));
      await noHorizontalOverflow();
      await page.screenshot({ path: `${OUT}/layout-${d.name}-${tab}-en.png`, fullPage: true });
    }
    await act(tid('lang-ja'));
  });

  await step(`[${d.name}] コンソールエラーなし`, async () => assert.deepEqual(errors, []));
  await ctx.close();
}

await browser.close();
server.close();

const failed = results.filter((r) => r[0] === 'FAIL');
console.log(`\nE2E: ${results.length - failed.length}/${results.length} 合格`);
process.exit(failed.length ? 1 : 0);
