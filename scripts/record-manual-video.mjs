// 取扱説明書用の操作ビデオを録画する（5分台本の通し操作、字幕つき）。
// 使い方: npm run build && node scripts/record-manual-video.mjs
// 出力: manual-video/demo-walkthrough.webm と各画面のスクリーンショット
import { mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { startServer } from './serve.mjs';

const PORT = 4190;
const OUT = resolve('manual-video');
const RAW = join(OUT, 'raw');
rmSync(OUT, { recursive: true, force: true });
mkdirSync(RAW, { recursive: true });

const server = await startServer(resolve('dist'), PORT);
const browser = await chromium.launch();
const size = { width: 1280, height: 800 };
const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 1, recordVideo: { dir: RAW, size } });
const page = await ctx.newPage();
await page.goto(`http://localhost:${PORT}/`);

const tid = (id) => `[data-testid="${id}"]`;
const wait = (ms) => page.waitForTimeout(ms);

// 字幕とタップ位置の強調（録画専用。アプリ本体には含めない）
await page.addStyleTag({
  content: `
  #rec-cap{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:9999;max-width:92%;
    background:rgba(17,24,39,.92);color:#fff;font:600 19px/1.45 system-ui,'Hiragino Sans',sans-serif;
    padding:10px 18px;border-radius:12px;box-shadow:0 6px 24px rgba(0,0,0,.25);text-align:center}
  #rec-cap small{display:block;font-weight:500;font-size:14px;opacity:.8}
  .rec-hl{outline:4px solid #f59e0b !important;outline-offset:3px;border-radius:8px;transition:outline .1s}
  #rec-dot{position:fixed;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;z-index:9998;
    background:rgba(245,158,11,.45);border:3px solid #f59e0b;pointer-events:none;display:none}`,
});
await page.evaluate(() => {
  const c = document.createElement('div');
  c.id = 'rec-cap';
  document.body.appendChild(c);
  const d = document.createElement('div');
  d.id = 'rec-dot';
  document.body.appendChild(d);
});

async function caption(text, sub = '') {
  await page.evaluate(
    ([t, s]) => {
      const c = document.getElementById('rec-cap');
      c.innerHTML = '';
      c.append(t);
      if (s) {
        const sm = document.createElement('small');
        sm.textContent = s;
        c.append(sm);
      }
    },
    [text, sub],
  );
}

async function act(sel, { pause = 700, after = 900, kind = 'click', value } = {}) {
  const el = page.locator(sel).first();
  await el.scrollIntoViewIfNeeded();
  const box = await el.boundingBox();
  await el.evaluate((n) => n.classList.add('rec-hl'));
  if (box) {
    await page.evaluate(
      ([x, y]) => {
        const d = document.getElementById('rec-dot');
        d.style.left = `${x}px`;
        d.style.top = `${y}px`;
        d.style.display = 'block';
      },
      [box.x + box.width / 2, box.y + box.height / 2],
    );
  }
  await wait(pause);
  if (kind === 'select') await el.selectOption(value);
  else if (kind === 'fill') await el.fill(value);
  else await el.click({ force: true });
  await wait(250);
  await page.evaluate(() => {
    document.querySelectorAll('.rec-hl').forEach((n) => n.classList.remove('rec-hl'));
    document.getElementById('rec-dot').style.display = 'none';
  });
  await wait(after);
}

async function show(sel, ms = 2200) {
  const el = page.locator(sel).first();
  await el.scrollIntoViewIfNeeded();
  await el.evaluate((n) => n.classList.add('rec-hl'));
  await wait(ms);
  await el.evaluate((n) => n.classList.remove('rec-hl'));
}

const top = () => page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
const shot = (name) => page.screenshot({ path: join(OUT, `${name}.png`) });
const marks = [];
const t0 = Date.now();
const mark = (label) => marks.push({ label, sec: Math.round((Date.now() - t0) / 1000) });

/* ---- 0:00 開始状態 ---- */
mark('開始状態');
await caption('開始：「最初から」を押し、役割が担当者A・画面Aであることを確認', '上部の赤帯「合成データによるデモ」は全画面に表示されます');
await wait(2600);
await shot('00-start');

/* ---- 0:00–1:00 W01を再生 ---- */
mark('0:00 W01を再生');
await caption('0:00 画面A：「次の取引へ」でW01を再生', '指示時刻に沿って合成出金を1件ずつ再生します');
await act(tid('replay-next'));
await caption('判定根拠：金額50万円以上 +40、新規端末 +30 → 70点・要確認', '点線枠の「後日判明する結果」は調査中。判定には使いません');
await show(tid('tx-detail'), 3800);
await shot('01-screenA-W01');

/* ---- 1:00–2:15 二者確認 ---- */
mark('1:00 二者確認と通知');
await top();
await caption('1:00 画面Bへ：W01の二者確認', '担当者A（OP-01）が一次判断を登録します');
await act(tid('tab-B'));
await act(tid('case-W01'));
await act(tid('choice-保留継続'));
await act(tid('submit-first'));
await caption('同じ担当者Aのまま「再確認として登録」→ 拒否されます', '同一担当者による二回目の確認はできません（兼務禁止）');
await act(tid('submit-second'), { after: 2400 });
await caption('役割を担当者B（OP-02）に切り替えて再確認', '二者の判断が一致したので「確定：保留継続」');
await act(tid('role-select'), { kind: 'select', value: 'OP-02' });
await act(tid('submit-second'), { after: 1600 });
await caption('二者の記録後に通知文をプレビュー', '宛先は実在しない架空アドレス。実際の配信は行いません');
await act(tid('preview-notice'));
await act(tid('send-notice'), { after: 1600 });
await show(tid('notice-sent'), 2200);
await shot('02-screenB-W01');

/* ---- 2:15–3:15 監査 ---- */
mark('2:15 監査と規程照会');
await top();
await caption('2:15 役割をスーパーバイザー（SV-01）にして画面Cへ', '取引単位の時系列で、判断者・根拠・時刻をたどります');
await act(tid('role-select'), { kind: 'select', value: 'SV-01' });
await act(tid('tab-C'));
await act(tid('audit-select-W01'));
await show(tid('timeline'), 3600);
await caption('「この取引で必要な確認は？」を照会', '取引日（11/3）に有効な出金確認規程 第1.0版と、監査限定の点検要領を引用');
await act(tid('rag-q-Q_CHECK'));
await act(tid('rag-ask'), { after: 600 });
await show(tid('rag-answer'), 3600);
await caption('事後点検の所見を追記', '元の記録は書き換えず、所見だけが追記されます');
await act(tid('audit-note'), { kind: 'fill', value: '二者の判断時刻と理由、通知を確認。規程第1.0版どおり。' });
await act(tid('audit-submit'), { after: 1600 });
await shot('03-screenC-audit');

/* ---- 3:15–4:15 データ利用条件 ---- */
mark('3:15 端末利用の切替');
await top();
await caption('3:15 役割をデータオーナー（DO-01）にして画面Aへ', '「最後まで進めて振り返る」で12件すべてと確定結果を表示');
await act(tid('role-select'), { kind: 'select', value: 'DO-01' });
await act(tid('tab-A'));
await act(tid('replay-finish'));
await caption('端末情報の利用をオフにする', '比較は仮想です。記録済みの当初判定は上書きしません');
await act('.switch-track');
await caption('W01（不正）とW02（正当）がどちらも 70点 → 40点・通常に', '同じ項目が検知と誤検知の双方に効いています');
await show(tid('compare-table'), 4200);
await caption('送金前検知率 60%→20%、誤検知率 40%→0%', '合成データ・母数12件（未確定2件は分母外）');
await show(tid('metrics-table'), 3800);
await shot('04-screenA-compare');

/* ---- 4:15–5:00 申請案 ---- */
mark('4:15 PoC申請案');
await caption('4:15 画面C下部の「PoC申請案（未承認）」', '目的・期間・許可項目・利用者・処理場所・削除期限・承認者。未合意は「要協議」');
await act(tid('tab-C'));
await show(tid('poc'), 5000);
await shot('05-screenC-poc');

/* ---- 補足：言語切替とリセット ---- */
mark('補足 言語切替と最初から');
await top();
await caption('補足：右上の「English」で英語表示に切り替え', '切り替わるのは表示だけで、記録・判定は変わりません');
await act(tid('lang-en'), { after: 2200 });
await shot('06-english');
await act(tid('lang-ja'), { after: 800 });
await caption('「最初から」で操作履歴を消し、同じ開始状態に戻ります', '再読込でも同じです');
await act(tid('reset'), { after: 2400 });

await caption('以上で実演は終了です');
await wait(1800);

const video = page.video();
await ctx.close();
await browser.close();
server.close();
const raw = await video.path();
renameSync(raw, join(OUT, 'demo-walkthrough.webm'));
rmSync(RAW, { recursive: true, force: true });
console.log(JSON.stringify({ chapters: marks, seconds: Math.round((Date.now() - t0) / 1000), files: readdirSync(OUT) }, null, 1));
