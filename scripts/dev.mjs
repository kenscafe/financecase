// 開発サーバー：変更を監視して再ビルドし、http://localhost:5173 で配信する。
import { context } from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { buildOptions } from './build.mjs';

const outdir = '.dev';
const port = Number(process.env.PORT ?? 5173);
rmSync(outdir, { recursive: true, force: true });
mkdirSync(outdir, { recursive: true });
cpSync('public', outdir, { recursive: true });

const ctx = await context(buildOptions(outdir, true));
await ctx.watch();
const { port: actual } = await ctx.serve({ servedir: outdir, port, host: '0.0.0.0' });
console.log(`開発サーバー: http://localhost:${actual}/  （同一LANのiPadからは http://<このPCのIP>:${actual}/）`);
