/* Origem da visita (2026-11-25). Plano: NEYAP/analises/2026-11-25-origem-lead/plano.md
   Descobre de onde a pessoa veio (UTM, gclid, fbclid, referrer) e guarda na sessão do navegador.
   Troca o texto do link de WhatsApp por uma frase que diz a origem. O n8n lê a frase e preenche
   "Origem do lead" no chat.neyap.com.br. Os formulários mandam window.neyapOrigem() no campo `origem`.
   Não usa cookie e não envia nada a terceiros. */
const CHAVE = 'neyap_origem';
const TEXTO_PADRAO = 'Olá, quero conhecer o Neyap';
const NUMERO = '556120994303';
// Os nomes têm de ser iguais às opções do campo no chat.neyap.com.br.
const OPCOES = {
  google_ads: 'Google Ads',
  meta_ads: 'Meta Ads',
  busca: 'Busca orgânica (Google, Bing)',
  ia: 'IA (ChatGPT, Gemini e outras)',
  social: 'Instagram ou Facebook (orgânico)',
  site: 'Site (direto ou outro link)',
};
const IAS = [[/chatgpt|openai/, 'ChatGPT'], [/gemini|bard/, 'Gemini'], [/perplexity/, 'Perplexity'], [/copilot/, 'Copilot'], [/claude|anthropic/, 'Claude']];

function detectar() {
  const q = new URLSearchParams(window.location.search);
  const src = (q.get('utm_source') || '').toLowerCase();
  const med = (q.get('utm_medium') || '').toLowerCase();
  let ref = '';
  try { ref = document.referrer ? new URL(document.referrer).hostname.toLowerCase() : ''; } catch { ref = ''; }
  if (ref === window.location.hostname) ref = '';
  const pista = !!(ref || src || q.get('gclid') || q.get('gbraid') || q.get('wbraid') || q.get('fbclid'));
  const ia = IAS.find(([r]) => r.test(src) || r.test(ref));
  let o;
  if (q.get('gclid') || q.get('gbraid') || q.get('wbraid') || (src === 'google' && /cpc|ppc|paid/.test(med))) o = { k: 'google_ads' };
  else if (/^(meta|facebook|fb|instagram|ig)$/.test(src) && /paid|cpc|ads/.test(med)) o = { k: 'meta_ads' };
  else if (ia) o = { k: 'ia', nome: ia[1] };
  else if (/(^|\.)instagram\.com$/.test(ref) || /^(instagram|ig)$/.test(src)) o = { k: 'social', nome: 'Instagram' };
  else if (/(^|\.)(facebook\.com|fb\.com)$/.test(ref) || /^(facebook|fb)$/.test(src)) o = { k: 'social', nome: 'Facebook' };
  else if (q.get('fbclid')) o = { k: 'social', nome: 'Instagram' };
  else if (/(^|\.)google\.[a-z.]+$/.test(ref)) o = { k: 'busca', nome: 'Google' };
  else if (/(^|\.)bing\.com$/.test(ref)) o = { k: 'busca', nome: 'Bing' };
  else if (/duckduckgo|yahoo|ecosia|yandex|brave/.test(ref)) o = { k: 'busca', nome: '' };
  else o = { k: 'site' };
  return { o, pista };
}

function lerOrigem() {
  const { o, pista } = detectar();
  let salvo = null;
  try { salvo = JSON.parse(sessionStorage.getItem(CHAVE) || 'null'); } catch { salvo = null; }
  // Pista nova (anúncio, busca, IA, rede social) vence. Navegação dentro do site mantém a origem da entrada.
  if (pista || !salvo || !OPCOES[salvo.k]) {
    try { sessionStorage.setItem(CHAVE, JSON.stringify(o)); } catch { /* sem storage */ }
    return o;
  }
  return salvo;
}

const origem = lerOrigem();

function frase(o) {
  if (o.k === 'google_ads') return 'Olá, vi o anúncio do Neyap no Google e quero conhecer';
  if (o.k === 'meta_ads') return 'Olá, vi um anúncio do Neyap e quero conhecer';
  if (o.k === 'busca') return 'Olá, encontrei o Neyap pesquisando ' + (o.nome ? 'no ' + o.nome : 'na internet') + ' e quero conhecer';
  if (o.k === 'ia') return 'Olá, conheci o Neyap pelo ' + o.nome + ' e quero saber mais';
  if (o.k === 'social') return 'Olá, vi o Neyap no ' + o.nome + ' e quero conhecer';
  return TEXTO_PADRAO;
}

window.neyapOrigem = () => OPCOES[origem.k];

// Só troca o link de "quero conhecer". O link de pedido sobre dados (privacidade) fica como está.
function ajustar(a) {
  let u;
  try { u = new URL(a.href); } catch { return; }
  if (!/(^|\.)wa\.me$/.test(u.hostname) || !u.pathname.includes(NUMERO)) return;
  const t = u.searchParams.get('text');
  // Link sem texto pronto também recebe a frase.
  if (t && t !== TEXTO_PADRAO && a.dataset.origemTexto !== t) return;
  const nova = frase(origem);
  if (t === nova) return;
  // encodeURIComponent: espaço vira %20 (com "+" o WhatsApp pode mostrar o sinal no texto).
  a.href = 'https://' + u.hostname + u.pathname + '?text=' + encodeURIComponent(nova);
  a.dataset.origemTexto = nova;
}

document.querySelectorAll('a[href*="wa.me/"]').forEach(ajustar);
// Links criados depois por JS: ajusta na hora do clique.
document.addEventListener('click', (e) => {
  const a = e.target?.closest?.('a[href*="wa.me/"]');
  if (a) ajustar(a);
}, true);
