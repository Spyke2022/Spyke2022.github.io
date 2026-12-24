/* Candeeiro Xadrez — amizades e partidas sem servidor próprio. (c) 2026 Silas de Albuquerque Falcão
   Cada jogador tem um par de chaves; a parte pública é o código de amigo. O estado de cada amizade vai criptografado,
   de um para o outro, por retransmissores públicos e gratuitos (protocolo Nostr). Cada aparelho confere as regras. */
const Rede = (() => {
  const PONTOS = window.CANDEEIRO_REDE || ['wss://relay.primal.net', 'wss://offchain.pub', 'wss://relay.nostr.net', 'wss://relay.snort.social', 'wss://nostr.bitcoiner.social', 'wss://purplerelay.com', 'wss://nostr.data.haus'];
  const TIPO = 30078, SINAL = 20078, MARCA = 'candeeiro-xadrez', DIA = 86400, Jogo = criarMotor();
  const agora = () => Math.floor(Date.now() / 1000), hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join(''), bytes = s => Uint8Array.from(s.match(/../g), x => parseInt(x, 16));
  const chHex = s => /^[0-9a-f]{64}$/.test(s), limpaNick = n => String(n || '').replace(/[^A-Za-zÀ-ÖØ-öø-ÿ0-9_.-]/g, '').slice(0, 20) || 'Jogador';
  const emCodigo = pk => 'CX' + btoa(String.fromCharCode(...bytes(pk))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  // aceita o link, a mensagem inteira ou só o código
  const leCodigo = t => { const m = /(?:amigo=|^|[\s:])CX([A-Za-z0-9_-]{43})(?![A-Za-z0-9_-])/.exec(String(t).trim()); if (!m) return null; try { const pk = hex(Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))); const n = /[&?#]de=([^&\s]+)/.exec(t); let nick = ''; try { nick = n ? limpaNick(decodeURIComponent(n[1])) : ''; } catch (e) {} return chHex(pk) ? { pk, nick } : null; } catch (e) { return null; } };

  let D = null, conta = '', sk, pk, segredos = {}, ouvinte = () => {}, soltar = null, espera = false, linhas = [], vistos = new Set(), aceitos = {}, presenca = {}, tSinal, ultSinal = 0, geracao = 0;
  const ch = k => 'candeeiro.rede.' + k;
  const grava = () => { try { localStorage.setItem(ch(conta), JSON.stringify(D)); } catch (e) {} };
  const segredo = p => segredos[p] || (segredos[p] = CXC.cofre.utils.getConversationKey(sk, p));
  const amigo = p => { const a = D.amigos[p]; return a; }, minhaVez = g => (g.lances.length % 2 === 0) === (g.cor === 1);

  // ---------- ligação com os retransmissores ----------
  function linha(url) {
    const L = { url, ws: null, ok: false, tenta: 0, fim: false, t: 0 };
    L.abre = () => { clearTimeout(L.t); if (L.fim) return; let w; try { w = new WebSocket(url); } catch (e) { return; } L.ws = w; const cai = setTimeout(() => { if (w.readyState === 0) w.close(); }, 9000);
      w.onopen = () => { clearTimeout(cai); if (L.ws !== w) return; L.ok = true; L.tenta = 0; w.send(JSON.stringify(['REQ', 'cx', { kinds: [TIPO], '#p': [pk], '#t': [MARCA], limit: 300 }, { kinds: [SINAL], '#p': [pk], '#t': [MARCA], since: agora() - 60 }])); for (const a of Object.values(D.amigos)) if (a.ev && !(aceitos[a.ev.id] || new Set()).has(url)) w.send(JSON.stringify(['EVENT', a.ev])); sinal(true, L); ouvinte(); };
      w.onmessage = m => { if (L.ws !== w) return; let j; try { j = JSON.parse(m.data); } catch (e) { return; } if (j[0] === 'EVENT') recebe(j[2]); else if (j[0] === 'OK' && j[2]) { (aceitos[j[1]] = aceitos[j[1]] || new Set()).add(url); ouvinte(); } };
      w.onclose = () => { clearTimeout(cai); if (L.ws !== w) return; const era = L.ok; L.ok = false; L.ws = null; if (!L.fim) L.t = setTimeout(L.abre, Math.min(60000, 1500 * 2 ** L.tenta++)); if (era) ouvinte(); }; };
    L.fecha = () => { L.fim = true; clearTimeout(L.t); const w = L.ws; L.ws = null; L.ok = false; w && w.close(); }; L.refaz = () => { const w = L.ws; L.ws = null; L.ok = false; w && w.close(); L.tenta = 0; L.abre(); };
    L.manda = x => { if (L.ok) try { L.ws.send(x); } catch (e) {} }; return L;
  }
  const assina = (kind, tags, content, quando) => CXC.finalizeEvent({ kind, tags: [...tags, ['t', MARCA]], content, created_at: quando }, sk);
  // presença: sinal que os retransmissores não guardam
  function sinal(forca, so) { if (!D || document.hidden) return; const t = Date.now(); if (!forca && t - ultSinal < 8000) return; const P = Object.entries(D.amigos).filter(([, a]) => a.eu && a.ele).map(([p]) => ['p', p]).slice(0, 60); if (!P.length) return; ultSinal = t; const x = JSON.stringify(['EVENT', assina(SINAL, P, '', agora())]); (so ? [so] : linhas).forEach(l => l.manda(x)); }

  // ---------- o que vai para cada amigo ----------
  const vista = g => ({ i: g.id, d: g.meu ? 1 : 0, c: g.cor, s: g.sit === 'convite' ? 'c' : g.sit === 'recusada' ? 'x' : 'j', l: g.lances.join(' '), e: g.emp, r: g.desisti ? 1 : 0, b: g.abandono ? 1 : 0, q: g.q, t: g.criada });
  function envia(p) { const a = amigo(p); if (!a) return; const G = Object.values(D.jogos).filter(g => g.com === p), vivos = G.filter(g => g.sit === 'convite' || g.sit === 'jogando'), fins = G.filter(g => g.sit === 'fim' || g.sit === 'recusada').sort((x, y) => y.quando - x.quando).slice(0, 8), e = Conta.eu();
    const corpo = JSON.stringify({ v: 1, n: e.nick, p: e.pontos, a: a.eu ? 1 : 0, g: [...vivos, ...fins].map(vista) }); a.ts = Math.max(agora(), (a.ts || 0) + 1);
    const k = segredo(p), d = hex(CXC.sha256(new TextEncoder().encode(hex(k) + pk))).slice(0, 32); if (a.ev) delete aceitos[a.ev.id]; a.ev = assina(TIPO, [['d', d], ['p', p]], CXC.cofre.encrypt(corpo, k), a.ts); grava(); const x = JSON.stringify(['EVENT', a.ev]); linhas.forEach(l => l.manda(x)); }
  // apaga jogos encerrados antigos, sem deixar que voltem
  function poda() { const f = Object.values(D.jogos).filter(g => g.sit === 'fim' || g.sit === 'recusada').sort((x, y) => y.quando - x.quando); for (const g of f.slice(60)) { delete D.jogos[g.id]; D.idos.push(g.id); } D.idos = D.idos.slice(-500); }

  // ---------- o que chega ----------
  function recebe(ev) {
    if (!D || !ev || typeof ev.id !== 'string' || vistos.has(ev.id) || ev.pubkey === pk || !chHex(ev.pubkey || '') || String(ev.content).length > 90000) return; const p = ev.pubkey;
    if (ev.kind === SINAL) { if (!amigo(p) || !amigo(p).ele || !CXC.verifyEvent(ev)) return; vistos.add(ev.id); const novo = !on(p); if (Math.abs(agora() - ev.created_at) < 150) presenca[p] = Date.now(); if (novo) { sinal(false); ouvinte(); } return; }
    if (ev.kind !== TIPO || !Array.isArray(ev.tags) || !ev.tags.some(t => t[0] === 'p' && t[1] === pk)) return; let a = amigo(p); if (a && a.eleTs >= ev.created_at) return;
    if (!CXC.verifyEvent(ev)) return; vistos.add(ev.id); if (vistos.size > 4000) vistos = new Set([...vistos].slice(-2000)); let c; try { c = JSON.parse(CXC.cofre.decrypt(ev.content, segredo(p))); } catch (e) { return; } if (!c || c.v !== 1 || !Array.isArray(c.g)) return;
    if (!a) { if (!c.a || Object.values(D.amigos).filter(x => !x.eu && !x.oculto).length >= 30) return; a = D.amigos[p] = { nick: '', eu: false, ele: false, pontos: 0, ts: 0, eleTs: 0 }; }
    const era = a.ele; a.eleTs = ev.created_at; a.nick = limpaNick(c.n); a.pontos = Math.max(0, Math.min(1e7, c.p | 0)); a.ele = !!c.a; if (!era && a.ele) a.oculto = false; let responde = false; if (era && !a.ele && a.eu) { a.eu = false; responde = true; }
    for (const v of c.g.slice(0, 40)) try { if (v && /^[0-9a-f]{16}$/.test(v.i)) responde = junta(p, a, v) || responde; } catch (e) {}
    poda(); grava(); if (responde) envia(p); if (!era && a.ele && a.eu) sinal(true); ouvinte();
  }
  // junta a versão do amigo com a minha; devolve true se ele precisa saber de algo
  function junta(p, a, v) {
    let g = D.jogos[v.i]; const L = typeof v.l === 'string' && v.l ? v.l.split(' ').slice(0, 1200) : [];
    if (!g) { if (v.s !== 'c' || v.d !== 1 || !a.eu || !a.ele || D.idos.includes(v.i) || Object.values(D.jogos).filter(x => x.com === p && x.sit === 'convite' && !x.meu).length >= 3) return false; D.jogos[v.i] = { id: v.i, com: p, meu: false, cor: v.c === 1 ? -1 : 1, sit: 'convite', lances: [], emp: -1, empEle: -1, nega: -1, q: agora(), criada: agora() }; return false; }
    if (g.com !== p || g.sit === 'fim' || g.sit === 'recusada') return false;
    if (v.s === 'x') { if (g.lances.length < 2) { g.sit = 'recusada'; g.quando = Date.now(); g.porEle = true; } return false; }
    if (g.sit === 'convite') { if (!g.meu || v.s !== 'j') return false; g.sit = 'jogando'; g.q = agora(); }
    if (v.s !== 'j') return false; const n = g.lances.length, m = Math.min(n, L.length);
    if (v.e >= 0 && v.e === g.emp) { if (n > v.e) g.lances.length = v.e; return fim(g, 0, 'acordo'); }
    let igual = L.length <= n + 1; for (let i = 0; igual && i < m; i++) igual = L[i] === g.lances[i]; if (!igual) return fim(g, null, 'lances que não conferem');
    if (L.length === n + 1) { const j = Jogo(); g.lances.forEach(l => j.jogar(l)); const o = !minhaVez(g) && j.jogar(L[n]); if (!o || o.san !== L[n]) return fim(g, null, 'lance inválido do adversário'); g.lances.push(o.san); g.q = agora(); const f = j.fim(); if (f) return fim(g, f.vence, f.tipo === 'mate' ? 'xeque-mate' : f.tipo); }
    g.empEle = Number.isInteger(v.e) ? v.e : -1; if (v.r) return fim(g, g.cor, 'desistência'); if (v.b && minhaVez(g) && agora() - v.q > 1.95 * DIA) return fim(g, -g.cor, 'abandono'); return false;
  }
  function fim(g, vence, motivo) { g.sit = 'fim'; g.vence = vence; g.motivo = motivo; g.quando = Date.now(); const hoje = new Date().toDateString(), n = Object.values(D.jogos).filter(x => x !== g && x.com === g.com && x.pontos && new Date(x.quando).toDateString() === hoje).length; g.pontos = vence == null || g.lances.length < 10 || n >= 10 ? 0 : vence === 0 ? 40 : vence === g.cor ? 100 : 15; if (g.pontos) Conta.somar(g.pontos, vence === 0 ? 0 : vence === g.cor ? 1 : -1); return true; }

  // ---------- ações do jogador ----------
  const exige = (c, m) => { if (!c) throw Error(m); };
  const jogo = id => { exige(D, 'O jogo está aberto em outra janela.'); const g = D.jogos[id]; exige(g, 'Essa partida não existe mais.'); return g; };
  const acoes = {
    adicionar({ codigo }) { exige(D, 'O jogo está aberto em outra janela.'); const c = leCodigo(codigo); exige(c, 'Não achei um código de amigo nesse texto. Cole a mensagem inteira que ele mandou.'); exige(c.pk !== pk, 'Esse é o seu próprio código. Mande-o para um amigo.'); try { segredo(c.pk); } catch (e) { throw Error('Esse código não é válido.'); } let a = amigo(c.pk); if (a && a.eu && a.ele) return { nick: a.nick, ja: true }; if (!a) a = D.amigos[c.pk] = { nick: c.nick || 'Jogador', eu: false, ele: false, pontos: 0, ts: 0, eleTs: 0 }; a.eu = true; a.oculto = false; envia(c.pk); sinal(true); return { nick: a.nick, ja: a.ele }; },
    aceitar({ p }) { const a = amigo(p); a.eu = true; envia(p); sinal(true); },
    remover({ p }) { const a = amigo(p), era = a.eu; a.eu = false; a.oculto = true; if (era) envia(p); else grava(); },
    pedir({ p }) { const a = amigo(p); exige(a && a.eu && a.ele, 'Só dá para jogar com amigos.'); exige(!Object.values(D.jogos).some(g => g.com === p && g.meu && g.sit === 'convite'), `Você já pediu para jogar com ${a.nick}. Espere a resposta.`); const id = hex(crypto.getRandomValues(new Uint8Array(8))); D.jogos[id] = { id, com: p, meu: true, cor: crypto.getRandomValues(new Uint8Array(1))[0] & 1 ? 1 : -1, sit: 'convite', lances: [], emp: -1, empEle: -1, nega: -1, q: agora(), criada: agora() }; envia(p); },
    responder({ id, aceita }) { const g = jogo(id); exige(g.sit === 'convite', 'Esse pedido já foi respondido.'); if (aceita) { exige(!g.meu, 'Espere seu amigo aceitar.'); g.sit = 'jogando'; g.q = agora(); } else { g.sit = 'recusada'; g.quando = Date.now(); } envia(g.com); },
    lance({ id, n, san }) { const g = jogo(id); exige(g.sit === 'jogando' && g.lances.length === n && minhaVez(g), 'Não é a sua vez.'); const j = Jogo(); g.lances.forEach(l => j.jogar(l)); const o = j.jogar(san); exige(o, 'Lance inválido.'); g.lances.push(o.san); g.q = agora(); const f = j.fim(); if (f) fim(g, f.vence, f.tipo === 'mate' ? 'xeque-mate' : f.tipo); envia(g.com); },
    encerrar({ id, como }) { const g = jogo(id); exige(g.sit === 'jogando', 'A partida já terminou.'); const n = g.lances.length; if (como === 'desistir') { g.desisti = true; fim(g, -g.cor, 'desistência'); } else if (como === 'empate') { g.emp = n; if (g.empEle === n) fim(g, 0, 'acordo'); } else if (como === 'recusar') { g.nega = n; grava(); return; } else if (como === 'abandono') { exige(!minhaVez(g) && agora() - g.q > 2 * DIA, 'Ainda não passaram 2 dias.'); g.abandono = true; fim(g, g.cor, 'abandono'); } envia(g.com); } };

  const on = p => Date.now() - (presenca[p] || 0) < 150000;
  // retrato para as telas
  function est() { if (!D) return null; const A = Object.entries(D.amigos), nome = p => (D.amigos[p] || {}).nick || 'Jogador';
    return { eu: Conta.eu(), codigo: emCodigo(pk), ligados: linhas.filter(l => l.ok).length, total: linhas.length, pendente: A.some(([, a]) => a.ev && (a.eu || a.ele) && !(aceitos[a.ev.id] || new Set()).size),
      amigos: A.filter(([, a]) => a.eu && a.ele).map(([p, a]) => ({ p, nick: a.nick, pontos: a.pontos, online: on(p) })).sort((x, y) => y.online - x.online || x.nick.localeCompare(y.nick)), pedidos: A.filter(([, a]) => !a.eu && a.ele && !a.oculto).map(([p, a]) => ({ p, nick: a.nick })), enviados: A.filter(([, a]) => a.eu && !a.ele).map(([p, a]) => ({ p, nick: a.nick })),
      partidas: Object.values(D.jogos).filter(g => g.sit !== 'recusada').sort((x, y) => y.criada - x.criada).map(g => ({ id: g.id, p: g.com, com: nome(g.com), cor: g.cor, situacao: g.sit, euConvidei: g.meu, lances: [...g.lances], empate: g.sit !== 'jogando' ? null : g.empEle === g.lances.length && g.nega !== g.lances.length ? 'outro' : g.emp === g.lances.length ? 'eu' : null, abandono: g.sit === 'jogando' && !minhaVez(g) && agora() - g.q > 2 * DIA, resultado: g.vence, motivo: g.motivo, pontos: g.pontos || 0 })), recusadas: Object.values(D.jogos).filter(g => g.sit === 'recusada' && g.porEle && g.meu).map(g => ({ id: g.id, com: nome(g.com) })) }; }

  function desligar() { geracao++; linhas.forEach(l => l.fecha()); linhas = []; clearInterval(tSinal); soltar && soltar(); soltar = null; D = null; conta = ''; segredos = {}; presenca = {}; vistos = new Set(); aceitos = {}; espera = false; }
  function ligar() { const k = Conta.local && !window.CANDEEIRO_ARTEFATO ? Conta.chave : ''; if (k === conta) return; desligar(); if (!k) return ouvinte(); conta = k; const minha = geracao;
    const abre = () => { if (minha !== geracao) return; espera = false; try { D = JSON.parse(localStorage.getItem(ch(k))); } catch (e) {} if (!D || !chHex(D.sk || '')) D = { sk: hex(CXC.generateSecretKey()), amigos: {}, jogos: {}, idos: [] }; sk = bytes(D.sk); pk = CXC.getPublicKey(sk); grava(); linhas = PONTOS.map(linha); linhas.forEach(l => l.abre()); tSinal = setInterval(() => { sinal(true); ouvinte(); }, 60000); ouvinte(); };
    // só uma janela por vez cuida da conta
    if (navigator.locks) { espera = true; navigator.locks.request('candeeiro-' + k, () => { if (minha !== geracao) return; abre(); return new Promise(r => soltar = r); }).catch(() => { if (espera) abre(); }); } else abre(); }
  let sumiu = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) { sumiu = Date.now(); return; } if (!D) return; const longe = Date.now() - sumiu > 20000; linhas.forEach(l => (longe || !l.ok) && l.refaz()); sinal(true); }); addEventListener('online', () => linhas.forEach(l => l.refaz()));

  return { ligar, desligar, est, leCodigo, get espera() { return espera; }, ouvir: f => ouvinte = f, fazer: (f, a = {}) => { const r = acoes[f](a); ouvinte(); return r; }, esquecer: k => { try { localStorage.removeItem(ch(k)); } catch (e) {} } };
})();
