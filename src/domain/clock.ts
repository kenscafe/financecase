// 固定のシミュレーション時計。実時刻（Date.now）は一切使わない。

const JST_OFFSET_MIN = 9 * 60;

export function toMs(iso: string): number {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) throw new Error(`不正な時刻: ${iso}`);
  return ms;
}

/** ms を +09:00 付き ISO 文字列にする */
export function fromMs(ms: number): string {
  const d = new Date(ms + JST_OFFSET_MIN * 60_000);
  const p = (n: number) => String(n).padStart(2, '0');
  return (
    `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}` +
    `T${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}+09:00`
  );
}

export function addMinutes(iso: string, minutes: number): string {
  return fromMs(toMs(iso) + minutes * 60_000);
}

export function isBefore(a: string, b: string): boolean {
  return toMs(a) < toMs(b);
}

export function maxIso(a: string, b: string): string {
  return toMs(a) >= toMs(b) ? a : b;
}

/** JST の日付部分（YYYY-MM-DD） */
export function jstDate(iso: string): string {
  return fromMs(toMs(iso)).slice(0, 10);
}

/** 表示用：2026/11/03 10:12 */
export function formatJst(iso: string): string {
  const s = fromMs(toMs(iso));
  return `${s.slice(0, 4)}/${s.slice(5, 7)}/${s.slice(8, 10)} ${s.slice(11, 16)}`;
}

/** 分の差を「n時間m分」「n日m時間」表示にする */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}分`;
  if (minutes < 24 * 60) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m ? `${h}時間${m}分` : `${h}時間`;
  }
  const d = Math.floor(minutes / (24 * 60));
  const h = Math.floor((minutes % (24 * 60)) / 60);
  return h ? `${d}日${h}時間` : `${d}日`;
}

export function diffMinutes(from: string, to: string): number {
  return Math.round((toMs(to) - toMs(from)) / 60_000);
}
