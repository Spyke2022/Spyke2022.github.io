/* Candeeiro Xadrez — contas deste aparelho e pontuação. (c) 2026 Silas de Albuquerque Falcão */
const PONTOS_IA = [10, 25, 50, 90, 150], PONTOS_EMPATE = [4, 9, 17, 30, 50];
const TITULOS = [[0, 'Peão'], [300, 'Cavalo'], [800, 'Bispo'], [1600, 'Torre'], [3000, 'Dama'], [5000, 'Rei']];
const titulo = p => TITULOS.filter(t => p >= t[0]).pop()[1];
const Conta = (() => {
  const CH = 'candeeiro.v1', novo = nick => ({ nick, pontos: 0, v: 0, e: 0, d: 0, partidas: [], licoes: {}, aparencia: { pecas: 'torneado', tabuleiro: 'nogueira', cores: {} }, som: true, ajuda: true });
  let D; try { D = JSON.parse(localStorage.getItem(CH)); } catch (e) {} D = Object.assign({ perfis: {}, atual: '' }, D || {}); if (!D.perfis['']) D.perfis[''] = novo('Convidado'); for (const p of Object.values(D.perfis)) delete p.pais;
  // Outra janela do jogo pode ter gravado depois desta. Antes de gravar, junta: o que mudou aqui desde a última leitura entra sobre o que está no aparelho.
  const lido = () => { try { return localStorage.getItem(CH); } catch (e) { return null; } }, igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  let base = lido(), aqui = D.atual, aoMudar = () => {}, aoGravar = () => {}; // aqui: conta desta janela; D.atual: a que abre da próxima vez
  function juntaPerfil(m, b, d) {
    for (const k of ['pontos', 'v', 'e', 'd']) m[k] = (d[k] || 0) + (m[k] || 0) - (b[k] || 0);
    const pb = new Map((b.partidas || []).map(p => [p.id, p])), pm = new Map(m.partidas.map(p => [p.id, p])), pd = new Map((d.partidas || []).map(p => [p.id, p])), L = [];
    for (const id of new Set([...pm.keys(), ...pd.keys()])) { const x = pm.get(id), y = pd.get(id), z = pb.get(id); if (x && y) L.push((x.quando || 0) >= (y.quando || 0) ? x : y); else if (x ? !z || !igual(x, z) : !z) L.push(x || y); }
    m.partidas = L.sort((x, y) => (y.quando || 0) - (x.quando || 0)).slice(0, 300);
    for (const [k, l] of Object.entries(d.licoes || {})) if (!m.licoes[k] || l.erros < m.licoes[k].erros) m.licoes[k] = l;
    for (const k of Object.keys(d)) if (!['pontos', 'v', 'e', 'd', 'partidas', 'licoes'].includes(k) && igual(m[k], b[k])) m[k] = d[k];
  }
  function junta() { const t = lido(); if (t === base || !t) return; let d, b; try { d = JSON.parse(t); b = JSON.parse(base) || {}; } catch (e) { b = b || {}; } if (!d || !d.perfis) return; const pb = b.perfis || {};
    for (const [k, p] of Object.entries(d.perfis)) if (D.perfis[k]) juntaPerfil(D.perfis[k], pb[k] || (k ? {} : novo('Convidado')), p); else if (!pb[k]) D.perfis[k] = p;
    for (const k of Object.keys(D.perfis)) if (k && !d.perfis[k] && pb[k]) delete D.perfis[k];
    if (D.atual === (b.atual || '')) D.atual = d.atual || ''; base = t; }
  const gravar = () => { try { junta(); const t = JSON.stringify(D); localStorage.setItem(CH, t); base = t; Cofre.guarda(); aoGravar(); return true; } catch (e) { return false; } };
  addEventListener('storage', e => { if (e.key !== CH || !e.newValue) return; junta(); if (D.atual !== aqui && (D.perfis[D.atual] || !D.atual)) return location.reload(); aoMudar(); });
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  const cifra = async (senha, sal) => { if (!(self.crypto && crypto.subtle)) throw Error('Este navegador não permite guardar senhas com segurança. Use o Chrome ou o Edge atualizado.'); const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveBits']); return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 210000, salt: new TextEncoder().encode(sal) }, k, 256)); };
  const valida = (nick, senha) => { const e = Nomes.erro(nick); if (e) throw Error(e); if (senha.length < 8 || new TextEncoder().encode(senha).length > 72) throw Error('A senha deve ter de 8 a 72 caracteres.'); };
  const entra = k => { D.atual = aqui = k; }, eu = () => D.perfis[aqui] || D.perfis[''];
  if (!D.perfis[D.atual]) entra('');
  return { eu, gravar, get local() { return aqui !== ''; }, get logado() { return aqui !== ''; }, get chave() { return aqui; }, ouvir: f => aoMudar = f, quandoGravar: f => aoGravar = f, mudou: () => aoMudar(),
    async criarLocal(nick, senha) { junta(); nick = nick.trim(); valida(nick, senha); const k = nick.toLowerCase(); if (D.perfis[k]) throw Error('Esse nick já existe neste aparelho.'); const sal = hex(crypto.getRandomValues(new Uint8Array(16))), p = novo(nick), g = D.perfis['']; p.sal = sal; p.hash = await cifra(senha, sal); p.partidas = g.partidas; p.licoes = g.licoes; p.aparencia = g.aparencia; D.perfis[''] = { ...novo('Convidado'), aparencia: JSON.parse(JSON.stringify(g.aparencia)) }; if (D.perfis[k]) throw Error('Esse nick já existe neste aparelho.'); D.perfis[k] = p; entra(k); gravar(); },
    async entrarLocal(nick, senha) { junta(); const k = nick.trim().toLowerCase(), p = k && D.perfis[k]; if (!p || await cifra(senha, p.sal) !== p.hash) throw Error('Nick ou senha incorretos.'); entra(k); gravar(); },
    temLocal: n => !!D.perfis[n.trim().toLowerCase()], valida,
    renomear(novo) { junta(); const a = aqui, k = novo.toLowerCase(); if (k !== a && D.perfis[k]) throw Error('Esse nome já existe neste aparelho.'); const p = D.perfis[a]; delete D.perfis[a]; p.nick = novo; D.perfis[k] = p; entra(k); if (k !== a) Cofre.esquece(a); gravar(); return k; },
    async confere(senha) { const p = eu(); if (await cifra(senha, p.sal) !== p.hash) throw Error('Senha incorreta.'); },
    async trocaSenha(nova) { valida(eu().nick, nova); const p = eu(), sal = hex(crypto.getRandomValues(new Uint8Array(16))), x = await cifra(nova, sal); p.sal = sal; p.hash = x; gravar(); },
    // conta que voltou da cópia: cria (ou põe em dia) neste aparelho e entra
    async recebe(nick, senha, copia) { junta(); const k = nick.toLowerCase(), sal = hex(crypto.getRandomValues(new Uint8Array(16))), x = await cifra(senha, sal), p = D.perfis[k] || novo(nick); p.nick = nick; p.sal = sal; p.hash = x; p.copia = copia; D.perfis[k] = p; entra(k); gravar(); return k; },
    outras: () => Object.keys(D.perfis).filter(k => k && k !== aqui), tira(k) { junta(); delete D.perfis[k]; Cofre.esquece(k); gravar(); },
    sair() { entra(''); gravar(); },
    async excluir(senha) { const p = eu(), k = aqui; if (await cifra(senha, p.sal) !== p.hash) throw Error('Senha incorreta.'); delete D.perfis[k]; entra(''); Cofre.esquece(k); gravar(); return k; },
    // pontos de partidas com amigos
    somar(g, res) { const p = eu(); p.pontos += g; p[res > 0 ? 'v' : res === 0 ? 'e' : 'd']++; gravar(); },
    pontuarIA(nivel, res, lances, bonus) { if (!aqui || lances < 10) return 0; const p = eu(), g = (res > 0 ? PONTOS_IA[nivel - 1] : res === 0 ? PONTOS_EMPATE[nivel - 1] : 2) + Math.min(10, bonus); p.pontos += g; p[res > 0 ? 'v' : res === 0 ? 'e' : 'd']++; gravar(); return g; } };
})();
