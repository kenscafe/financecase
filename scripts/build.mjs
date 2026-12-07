// 本番ビルド：dist/ に静的ファイルを出力する（外部API・外部フォントなし）。
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';

export const buildOptions = (outdir, dev = false) => ({
  entryPoints: { app: 'src/main.tsx' },
  bundle: true,
  format: 'esm',
  target: ['es2022', 'safari16'],
  outdir: `${outdir}/assets`,
  jsx: 'automatic',
  minify: !dev,
  sourcemap: dev,
  define: { 'process.env.NODE_ENV': JSON.stringify(dev ? 'development' : 'production') },
  logLevel: 'info',
});

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  rmSync('dist', { recursive: true, force: true });
  mkdirSync('dist', { recursive: true });
  cpSync('public', 'dist', { recursive: true });
  await build(buildOptions('dist'));
  console.log('ビルド完了: dist/');
}
