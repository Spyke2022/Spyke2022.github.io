/* Candeeiro Xadrez — motor próprio: regras, notação e IA. (c) 2026 Silas de Albuquerque Falcão
   A IA calcula tudo sozinha: este arquivo não conhece nenhuma abertura. */
function criarMotor() {
  'use strict';
  // casas 0x88: linha 0 = fileira 1. Peças: 1 peão, 2 cavalo, 3 bispo, 4 torre, 5 dama, 6 rei; pretas negativas
  const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
  const LET = ' PNBRQK', PT = { N: 'C', B: 'B', R: 'T', Q: 'D', K: 'R' };
  const PASSOS = { 2: [31, 33, 14, 18, -31, -33, -14, -18], 3: [15, 17, -15, -17], 4: [1, -1, 16, -16], 5: [1, -1, 16, -16, 15, 17, -15, -17], 6: [1, -1, 16, -16, 15, 17, -15, -17] };
  const casa = s => (s.charCodeAt(0) - 97) + 16 * (s.charCodeAt(1) - 49);
  const nome = i => String.fromCharCode(97 + (i & 7)) + ((i >> 4) + 1);
  // chaves de posição (duas metades de 32 bits) com gerador fixo
  let sem = 20261224; const alea = () => { sem = (sem + 0x6D2B79F5) | 0; let t = Math.imul(sem ^ (sem >>> 15), 1 | sem); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return (t ^ (t >>> 14)) | 0; };
  const Z1 = [], Z2 = []; for (let p = 0; p < 13; p++) { Z1[p] = new Int32Array(128); Z2[p] = new Int32Array(128); for (let i = 0; i < 128; i++) { Z1[p][i] = alea(); Z2[p][i] = alea(); } }
  const ZL1 = alea(), ZL2 = alea(), ZR1 = [], ZR2 = [], ZE1 = [], ZE2 = []; for (let i = 0; i < 16; i++) { ZR1.push(alea()); ZR2.push(alea()); } for (let i = 0; i < 8; i++) { ZE1.push(alea()); ZE2.push(alea()); }
  const MASC = new Uint8Array(128).fill(15); MASC[0] = 13; MASC[4] = 12; MASC[7] = 14; MASC[112] = 7; MASC[116] = 3; MASC[119] = 11; // roque: 1 K, 2 Q, 4 k, 8 q

  // avaliação por fórmulas próprias: material + atividade no centro + segurança
  const VAL = [0, 100, 325, 335, 505, 980, 0], MEIO = [], FIM = [];
  for (let p = 0; p < 7; p++) { MEIO[p] = new Int16Array(128); FIM[p] = new Int16Array(128); }
  for (let i = 0; i < 128; i++) { if (i & 0x88) continue; const c = i & 7, l = i >> 4, dc = Math.abs(c - 3.5), dl = Math.abs(l - 3.5), cen = 7 - dc - dl;
    MEIO[P][i] = (l === 1 ? 0 : l * 4) + (dc < 1 ? [0, -18, 4, 22, 28, 34, 40, 0][l] : dc < 2 ? l * 3 - 3 : -dc * 2) ; FIM[P][i] = [0, 0, 6, 16, 34, 62, 100, 0][l];
    MEIO[N][i] = cen * 9 - 32 - (l === 0 ? 12 : 0); FIM[N][i] = cen * 7 - 26;
    MEIO[B][i] = cen * 4 - 12 - (l === 0 ? 14 : 0) + ((c === 1 || c === 6) && l === 1 ? 14 : 0); FIM[B][i] = cen * 4 - 12;
    MEIO[R][i] = (l === 6 ? 18 : 0) + (dc < 2 ? 6 : 0) - (l > 0 && l < 5 ? 4 : 0); FIM[R][i] = l === 6 ? 12 : 0;
    MEIO[Q][i] = cen * 2 - 6 - (l > 2 ? 4 : 0); FIM[Q][i] = cen * 5 - 12;
    MEIO[K][i] = (l === 0 ? 14 : -18 * l) + (l < 2 ? (c === 6 ? 32 : c === 2 ? 24 : c === 1 || c === 7 ? 16 : c === 4 ? 0 : -8) : 0); FIM[K][i] = cen * 10 - 30; }
  const FASE = [0, 0, 1, 1, 2, 4, 0];

  function Jogo(fen) {
    const t = new Int8Array(128); let vez = 1, roq = 0, ep = -1, meio = 0, cheio = 1, h1 = 0, h2 = 0, reis = [0, 0]; const pilha = [];
    const ix = p => p > 0 ? p : 6 - p;
    const J = {};
    J.carregar = f => { const [pos, v, r, e, m, n] = f.trim().split(/\s+/); t.fill(0); pilha.length = 0; let l = 7, c = 0; h1 = h2 = 0; reis = [-1, -1];
      for (const x of pos) { if (x === '/') { l--; c = 0; } else if (x >= '1' && x <= '8') c += +x; else { const p = LET.indexOf(x.toUpperCase()) * (x < 'a' ? 1 : -1), i = l * 16 + c; t[i] = p; h1 ^= Z1[ix(p)][i]; h2 ^= Z2[ix(p)][i]; if (p === K) reis[0] = i; if (p === -K) reis[1] = i; c++; } }
      vez = v === 'b' ? -1 : 1; roq = 0; if (r) for (const x of r) roq |= { K: 1, Q: 2, k: 4, q: 8 }[x] || 0; ep = e && e !== '-' ? casa(e) : -1; meio = +m || 0; cheio = +n || 1;
      if (vez < 0) { h1 ^= ZL1; h2 ^= ZL2; } h1 ^= ZR1[roq]; h2 ^= ZR2[roq]; if (ep >= 0) { h1 ^= ZE1[ep & 7]; h2 ^= ZE2[ep & 7]; } return J; };
    J.fen = () => { let s = ''; for (let l = 7; l >= 0; l--) { let v = 0; for (let c = 0; c < 8; c++) { const p = t[l * 16 + c]; if (!p) { v++; continue; } if (v) { s += v; v = 0; } const x = LET[Math.abs(p)]; s += p > 0 ? x : x.toLowerCase(); } if (v) s += v; if (l) s += '/'; }
      return s + (vez > 0 ? ' w ' : ' b ') + ((roq & 1 ? 'K' : '') + (roq & 2 ? 'Q' : '') + (roq & 4 ? 'k' : '') + (roq & 8 ? 'q' : '') || '-') + ' ' + (ep >= 0 ? nome(ep) : '-') + ' ' + meio + ' ' + cheio; };
    const atacada = (i, por) => { // a casa i é atacada pela cor "por"?
      let j = i - 15 * por; if (!(j & 0x88) && t[j] === por) return true; j = i - 17 * por; if (!(j & 0x88) && t[j] === por) return true;
      for (const d of PASSOS[2]) { j = i + d; if (!(j & 0x88) && t[j] === N * por) return true; }
      for (let k = 0; k < 8; k++) { const d = PASSOS[5][k], ret = k < 4; j = i + d; let dist = 1; while (!(j & 0x88)) { const p = t[j]; if (p) { if (p * por > 0) { const a = Math.abs(p); if (a === Q || (ret ? a === R : a === B) || (a === K && dist === 1)) return true; } break; } j += d; dist++; } }
      return false; };
    J.xeque = (c = vez) => atacada(reis[c > 0 ? 0 : 1], -c);
    // lance = de | para<<7 | promo<<14 | capt<<17 | marca<<20 (1 ep, 2 roque, 3 duplo)
    const gera = soCap => { const L = [];
      for (let i = 0; i < 120; i++) { if (i & 0x88) { i += 7; continue; } const p = t[i]; if (p * vez <= 0) continue; const a = Math.abs(p);
        if (a === P) { const d = 16 * vez, l = i >> 4, fimL = vez > 0 ? 6 : 1; const poe = (j, c, m) => { if (l === fimL) for (const q of [Q, N, R, B]) L.push(i | j << 7 | q << 14 | c << 17 | m << 20); else L.push(i | j << 7 | c << 17 | m << 20); };
          let j = i + d; if (!t[j] && (!soCap || l === fimL)) { poe(j, 0, 0); if (!soCap && l === (vez > 0 ? 1 : 6) && !t[j + d]) L.push(i | (j + d) << 7 | 3 << 20); }
          for (const s of [d - 1, d + 1]) { j = i + s; if (j & 0x88) continue; if (t[j] * vez < 0) poe(j, Math.abs(t[j]), 0); else if (j === ep) poe(j, P, 1); } continue; }
        const corre = a > 2 && a < 6; for (const d of PASSOS[a]) { let j = i + d; while (!(j & 0x88)) { const q = t[j]; if (q) { if (q * vez < 0) L.push(i | j << 7 | Math.abs(q) << 17); break; } if (!soCap) L.push(i | j << 7); if (!corre) break; j += d; } }
        if (a === K && !soCap) { const b = vez > 0 ? 0 : 112, rk = vez > 0 ? 1 : 4; if (i === b + 4 && !atacada(i, -vez)) {
          if (roq & rk && !t[b + 5] && !t[b + 6] && !atacada(b + 5, -vez)) L.push(i | (b + 6) << 7 | 2 << 20);
          if (roq & rk * 2 && !t[b + 3] && !t[b + 2] && !t[b + 1] && !atacada(b + 3, -vez)) L.push(i | (b + 2) << 7 | 2 << 20); } } }
      return L; };
    const poe = (i, p) => { t[i] = p; h1 ^= Z1[ix(p)][i]; h2 ^= Z2[ix(p)][i]; }, tira = i => { const p = t[i]; h1 ^= Z1[ix(p)][i]; h2 ^= Z2[ix(p)][i]; t[i] = 0; };
    const faz = m => { const de = m & 127, pa = m >> 7 & 127, pr = m >> 14 & 7, cp = m >> 17 & 7, mk = m >> 20 & 3, p = t[de];
      pilha.push({ m, roq, ep, meio, h1, h2, cheio }); tira(de); if (cp) tira(mk === 1 ? pa - 16 * vez : pa); poe(pa, pr ? pr * vez : p);
      if (Math.abs(p) === K) { reis[vez > 0 ? 0 : 1] = pa; if (mk === 2) { const k = pa > de; const a = k ? pa + 1 : pa - 2, b = k ? pa - 1 : pa + 1; const r = t[a]; tira(a); poe(b, r); } }
      h1 ^= ZR1[roq]; h2 ^= ZR2[roq]; roq &= MASC[de] & MASC[pa]; h1 ^= ZR1[roq]; h2 ^= ZR2[roq]; if (ep >= 0) { h1 ^= ZE1[ep & 7]; h2 ^= ZE2[ep & 7]; } ep = -1;
      if (mk === 3 && ((!(pa + 1 & 0x88) && t[pa + 1] === -vez) || (!(pa - 1 & 0x88) && t[pa - 1] === -vez))) { ep = pa - 16 * vez; h1 ^= ZE1[ep & 7]; h2 ^= ZE2[ep & 7]; }
      meio = cp || Math.abs(p) === P ? 0 : meio + 1; if (vez < 0) cheio++; vez = -vez; h1 ^= ZL1; h2 ^= ZL2; };
    const desfaz = () => { const u = pilha.pop(), m = u.m, de = m & 127, pa = m >> 7 & 127, pr = m >> 14 & 7, cp = m >> 17 & 7, mk = m >> 20 & 3; vez = -vez; const p = pr ? P * vez : t[pa]; t[pa] = 0; t[de] = p; if (cp) t[mk === 1 ? pa - 16 * vez : pa] = -cp * vez;
      if (Math.abs(p) === K) { reis[vez > 0 ? 0 : 1] = de; if (mk === 2) { const k = pa > de; const a = k ? pa + 1 : pa - 2, b = k ? pa - 1 : pa + 1; t[a] = t[b]; t[b] = 0; } } ({ roq, ep, meio, h1, h2, cheio } = u); return m; };
    const legal = m => { faz(m); const ok = !atacada(reis[vez > 0 ? 1 : 0], vez); desfaz(); return ok; };
    const legais = () => gera(false).filter(legal);
    const san = (m, L = legais()) => { const de = m & 127, pa = m >> 7 & 127, pr = m >> 14 & 7, cp = m >> 17 & 7, a = Math.abs(t[de]); let s;
      if ((m >> 20 & 3) === 2) s = pa > de ? 'O-O' : 'O-O-O'; else if (a === P) s = (cp ? nome(de)[0] + 'x' : '') + nome(pa) + (pr ? '=' + LET[pr] : '');
      else { const o = L.filter(x => x !== m && (x >> 7 & 127) === pa && t[x & 127] === t[de]); let d = ''; if (o.length) { if (!o.some(x => (x & 7) === (de & 7))) d = nome(de)[0]; else if (!o.some(x => (x >> 4 & 7) === de >> 4)) d = nome(de)[1]; else d = nome(de); } s = LET[a] + d + (cp ? 'x' : '') + nome(pa); }
      faz(m); if (J.xeque()) s += legais().length ? '+' : '#'; desfaz(); return s; };
    const obj = m => ({ m, de: nome(m & 127), para: nome(m >> 7 & 127), promo: m >> 14 & 7 ? LET[m >> 14 & 7] : '', captura: m >> 17 & 7 ? LET[m >> 17 & 7] : '', ep: (m >> 20 & 3) === 1, roque: (m >> 20 & 3) === 2, peca: LET[Math.abs(t[m & 127])], cor: vez });
    J.lances = () => { const L = legais(); return L.map(m => Object.assign(obj(m), { san: san(m, L) })); };
    J.destinos = de => { const i = casa(de); return gera(false).filter(m => (m & 127) === i && legal(m)).map(obj); };
    J.jogar = x => { const L = legais(); let m; if (typeof x === 'number') m = L.find(y => y === x); else if (typeof x === 'string') { const q = x.replace(/[+#?!]/g, ''); m = L.find(y => san(y, L).replace(/[+#]/g, '') === q); } else m = L.find(y => { const o = obj(y); return o.de === x.de && o.para === x.para && (!o.promo || o.promo === (x.promo || 'Q')); });
      if (m === undefined) return null; const o = Object.assign(obj(m), { san: san(m, L) }); faz(m); return o; };
    J.voltar = () => pilha.length ? desfaz() : null;
    J.peca = s => t[casa(s)]; J.vez = () => vez; J.feitos = () => pilha.length; J.chave = () => h1 + ':' + h2; J.rei = c => nome(reis[c > 0 ? 0 : 1]);
    J.pecas = () => { const r = []; for (let i = 0; i < 120; i++) if (!(i & 0x88) && t[i]) r.push({ casa: nome(i), p: t[i] }); return r; };
    const repete = n => { let k = 1; for (let i = pilha.length - 2; i >= 0 && i >= pilha.length - meio; i -= 2) if (pilha[i].h1 === h1 && pilha[i].h2 === h2 && ++k >= n) return true; return false; };
    J.fim = () => { if (!legais().length) return J.xeque() ? { tipo: 'mate', vence: -vez } : { tipo: 'afogamento', vence: 0 }; if (meio >= 100) return { tipo: '50 lances', vence: 0 }; if (repete(3)) return { tipo: 'repetição', vence: 0 };
      let men = 0, out = 0; const cor = []; for (let i = 0; i < 120; i++) { if (i & 0x88) continue; const a = Math.abs(t[i]); if (!a || a === K) continue; if (a === N) men++; else if (a === B) { men++; cor.push((i + (i >> 4)) & 1); } else out++; }
      if (!out && (men < 2 || (cor.length === men && cor.every(x => x === cor[0])))) return { tipo: 'material insuficiente', vence: 0 }; return null; };
    J.perft = d => { let n = 0; for (const m of gera(false)) { faz(m); if (!atacada(reis[vez > 0 ? 1 : 0], vez)) n += d > 1 ? J.perft(d - 1) : 1; desfaz(); } return n; };

    // ---------- IA ----------
    const avalia = () => { let mg = 0, eg = 0, fs = 0; const pc = [new Int8Array(8), new Int8Array(8)]; let b1 = 0, b2 = 0;
      for (let i = 0; i < 120; i++) { if (i & 0x88) { i += 7; continue; } const p = t[i]; if (!p) continue; if (p === P) pc[0][i & 7]++; else if (p === -P) pc[1][i & 7]++; }
      for (let i = 0; i < 120; i++) { if (i & 0x88) { i += 7; continue; } const p = t[i]; if (!p) continue; const s = p > 0 ? 1 : -1, a = p * s, k = s > 0 ? i : i ^ 112, c = i & 7, eu = s > 0 ? 0 : 1; let v = VAL[a], w = VAL[a]; v += MEIO[a][k]; w += FIM[a][k]; fs += FASE[a];
        if (a === P) { if (pc[eu][c] > 1) { v -= 8; w -= 14; } if (!(c && pc[eu][c - 1]) && !(c < 7 && pc[eu][c + 1])) { v -= 10; w -= 12; } let livre = true; for (let j = i + 16 * s; !(j & 0x88) && livre; j += 16 * s) for (const q of [j, j - 1, j + 1]) if (!(q & 0x88) && t[q] === -s) livre = false; if (livre) { const l = k >> 4; v += l * 5; w += l * l * 4; } }
        else if (a === R) { if (!pc[eu][c]) { v += pc[1 - eu][c] ? 10 : 20; w += 8; } } else if (a === B) { if (s > 0) b1++; else b2++; }
        if (a === B || a === R || a === Q) { let mob = 0; for (const d of PASSOS[a]) { let j = i + d; while (!(j & 0x88)) { mob++; if (t[j]) break; j += d; } } v += mob * (a === Q ? 1 : 3) - 8; w += mob * 3 - 8; }
        if (a === K) { for (const d of [15, 16, 17]) { const j = i + d * s; if (!(j & 0x88) && t[j] === s) v += 9; } }
        mg += v * s; eg += w * s; }
      if (b1 > 1) { mg += 25; eg += 40; } if (b2 > 1) { mg -= 25; eg -= 40; } fs = Math.min(24, fs); return ((mg * fs + eg * (24 - fs)) / 24 * vez + 8) | 0; };
    J.avaliar = () => avalia() * vez;
    let nos, prazo, parou, tt, mat, hist; const MATE = 30000;
    const ordem = (L, hm, d) => { const v = L.map(m => m === hm ? 1e9 : m >> 17 & 7 ? 1e6 + (m >> 17 & 7) * 100 - Math.abs(t[m & 127]) : m >> 14 & 7 ? 9e5 : mat[d] && (mat[d][0] === m || mat[d][1] === m) ? 8e5 : hist[(m & 127) * 128 + (m >> 7 & 127)]); return L.map((m, i) => i).sort((a, b) => v[b] - v[a]).map(i => L[i]); };
    const quieta = (al, be, d) => { if ((++nos & 1023) === 0 && Date.now() > prazo) parou = true; if (parou) return 0; const xq = d > -3 && J.xeque(); let v = -MATE - 9; if (!xq) { v = avalia(); if (v >= be) return v; if (v > al) al = v; }
      let n = 0; for (const m of ordem(gera(!xq), 0, 99)) { if (!xq && v + VAL[m >> 17 & 7] + 200 < al && !(m >> 14 & 7)) continue; faz(m); if (atacada(reis[vez > 0 ? 1 : 0], vez)) { desfaz(); continue; } n++; const x = -quieta(-be, -al, d - 1); desfaz(); if (parou) return 0; if (x > v) { v = x; if (x > al) al = x; if (al >= be) break; } } return xq && !n ? -MATE + pilha.length : v; };
    const busca = (d, al, be, ply, nulo) => { if ((++nos & 1023) === 0 && Date.now() > prazo) parou = true; if (parou) return 0; if (ply && (meio >= 100 || repete(2))) return 0; const xq = J.xeque(); if (xq) d++; if (d <= 0) return quieta(al, be, 0);
      const ch = h1 * 4294967296 + (h2 >>> 0), e = tt.get(ch); let hm = 0; if (e) { hm = e.m; if (e.d >= d && ply) { let v = e.v; if (v > MATE - 500) v -= ply; else if (v < -MATE + 500) v += ply; if (e.f === 0 || (e.f === 1 && v >= be) || (e.f === 2 && v <= al)) return v; } }
      if (nulo && !xq && d >= 3 && avalia() >= be) { let tem = false; for (let i = 0; i < 120; i++) if (!(i & 0x88) && t[i] * vez > 1 && t[i] * vez < 6) { tem = true; break; } if (tem) { pilha.push({ m: 0, roq, ep, meio, h1, h2, cheio }); if (ep >= 0) { h1 ^= ZE1[ep & 7]; h2 ^= ZE2[ep & 7]; ep = -1; } vez = -vez; h1 ^= ZL1; h2 ^= ZL2; const v = -busca(d - 3, -be, -be + 1, ply + 1, false); vez = -vez; const u = pilha.pop(); ({ roq, ep, meio, h1, h2, cheio } = u); if (parou) return 0; if (v >= be) return be; } }
      const a0 = al; let melhor = -MATE - 9, mm = 0, n = 0; for (const m of ordem(gera(false), hm, ply)) { faz(m); if (atacada(reis[vez > 0 ? 1 : 0], vez)) { desfaz(); continue; } n++; let v; const calmo = !(m >> 17 & 7) && !(m >> 14 & 7);
        if (n === 1) v = -busca(d - 1, -be, -al, ply + 1, true); else { const red = calmo && !xq && d >= 3 && n > 4 ? (n > 12 ? 2 : 1) : 0; v = -busca(d - 1 - red, -al - 1, -al, ply + 1, true); if (v > al && (red || v < be)) v = -busca(d - 1, -be, -al, ply + 1, true); }
        desfaz(); if (parou) return 0; if (v > melhor) { melhor = v; mm = m; if (v > al) al = v; if (al >= be) { if (calmo) { const k = mat[ply] || (mat[ply] = [0, 0]); if (k[0] !== m) { k[1] = k[0]; k[0] = m; } hist[(m & 127) * 128 + (m >> 7 & 127)] += d * d; } break; } } }
      if (!n) return xq ? -MATE + ply : 0; let g = melhor; if (g > MATE - 500) g += ply; else if (g < -MATE + 500) g -= ply; if (tt.size > 400000) tt.clear(); tt.set(ch, { d, v: g, m: mm, f: melhor >= be ? 1 : melhor <= a0 ? 2 : 0 }); return melhor; };
    /* níveis: prof = profundidade, ms = tempo, erro = imprecisão proposital (centésimos de peão), cego = chance de lance distraído */
    J.pensar = ({ prof = 4, ms = 1000, erro = 0, cego = 0 } = {}) => { nos = 0; parou = false; prazo = Date.now() + ms; tt = new Map(); mat = []; hist = new Int32Array(16384); const L = legais(); if (!L.length) return null; const cedo = pilha.length < 8 ? 14 : 0;
      if (cego && Math.random() < cego) { const q = L.filter(m => { faz(m); const v = -quieta(-MATE, MATE, 0); desfaz(); return v > -MATE + 500; }), m = (q.length ? q : L)[Math.random() * (q.length || L.length) | 0]; return Object.assign(obj(m), { san: san(m, L), nota: 0, prof: 0, nos }); }
      let R0 = L.map(m => ({ m, v: 0, r: (erro + cedo) * (Math.random() * 2 - 1) })), feito = 0;
      for (let d = 1; d <= prof; d++) { const mult = erro + cedo > 0; let al = -MATE - 9; const N0 = []; for (const x of R0) { faz(x.m); const jan = mult ? Math.max(-MATE - 9, al - 2 * (erro + cedo) - 2) : al; const v = N0.length ? (() => { let y = -busca(d - 1, -jan - 1, -jan, 1, true); if (y > jan) y = -busca(d - 1, -MATE - 9, -jan, 1, true); return y; })() : -busca(d - 1, -MATE - 9, MATE + 9, 1, true); desfaz(); if (parou) break; N0.push({ m: x.m, v, r: x.r }); if (v > al) al = v; }
        if (parou && d > 1) break; R0 = N0.concat(R0.filter(x => !N0.some(y => y.m === x.m)).map(x => ({ ...x, v: -MATE }))).sort((a, b) => b.v - a.v); feito = d; if (Math.abs(R0[0].v) > MATE - 500) break; }
      let e = R0[0]; if (Math.abs(e.v) < MATE - 500) e = R0.reduce((a, x) => x.v + x.r > a.v + a.r ? x : a, R0[0]); return Object.assign(obj(e.m), { san: san(e.m, L), nota: e.v * vez, prof: feito, nos }); };
    return J.carregar(fen || Jogo.INICIO);
  }
  Jogo.INICIO = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  Jogo.pt = s => s.replace(/[NBRQK]/g, c => PT[c]);
  return Jogo;
}
if (typeof module !== 'undefined') module.exports = criarMotor;
