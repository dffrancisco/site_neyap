// Avisa Bing, Yandex e Seznam (protocolo IndexNow) que páginas do neyap.com.br mudaram.
// O ChatGPT busca pelo índice do Bing, então página nova avisada aparece mais cedo lá.
//
// Rode DEPOIS de publicar (rsync para /home/neyap/), nunca antes: o buscador lê a página na hora.
// A chave precisa estar no ar em https://neyap.com.br/<KEY>.txt (vem de public/ no build).
//
// Uso:
//   node scripts/indexnow.mjs                       avisa todas as URLs do public/sitemap.xml
//   node scripts/indexnow.mjs /blog/slug/ /precos/  avisa só estas (caminho ou URL completa)
//   node scripts/indexnow.mjs --teste               mostra o que enviaria, sem enviar
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HOST = 'neyap.com.br';
const KEY = 'c493b0ff20b4738ccfdbc2820c67afd8';
const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const args = process.argv.slice(2);
const teste = args.includes('--teste');
let urls = args.filter((a) => a !== '--teste')
  .map((a) => (a.startsWith('http') ? a : `https://${HOST}${a.startsWith('/') ? '' : '/'}${a}`));
if (!urls.length) {
  const xml = readFileSync(resolve(raiz, 'public/sitemap.xml'), 'utf-8');
  urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
}

const chave = await fetch(`https://${HOST}/${KEY}.txt`).then((r) => (r.ok ? r.text() : '')).catch(() => '');
if (chave.trim() !== KEY) {
  console.error(`A chave não está no ar em https://${HOST}/${KEY}.txt. Publique o build antes.`);
  if (!teste) process.exit(1);
}

const corpo = { host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList: urls };
console.log(`${urls.length} URL(s):\n${urls.join('\n')}`);
if (teste) process.exit(0);

const r = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify(corpo),
});
// 200 = recebido, 202 = recebido e chave em validação. 403 = chave errada, 422 = URL fora do host.
console.log(`IndexNow respondeu ${r.status} ${r.statusText}`);
process.exit(r.status === 200 || r.status === 202 ? 0 : 1);
