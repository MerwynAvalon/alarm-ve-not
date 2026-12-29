// Kullanım: node web/derle.mjs [çıktı klasörü]
import {build} from 'esbuild';
import {cpSync, mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const burasi = fileURLToPath(new URL('.', import.meta.url)), cikti = process.argv[2] || burasi + '../build/web';
mkdirSync(cikti, {recursive: true});
await build({entryPoints: {uygulama: burasi + 'src/uygulama.js', giris: burasi + 'src/giris-sayfasi.js'}, outdir: cikti,
  bundle: true, minify: true, target: 'es2023', charset: 'utf8', legalComments: 'none', loader: {'.txt': 'text'}});
for (const f of ['index.html', 'stil.css', 'giris.html']) cpSync(burasi + f, `${cikti}/${f}`);
