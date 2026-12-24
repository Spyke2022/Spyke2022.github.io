/* Candeeiro Xadrez — contas deste aparelho e pontuação. (c) 2026 Silas de Albuquerque Falcão */
const PONTOS_IA = [10, 25, 50, 90, 150], PONTOS_EMPATE = [4, 9, 17, 30, 50];
const TITULOS = [[0, 'Peão'], [300, 'Cavalo'], [800, 'Bispo'], [1600, 'Torre'], [3000, 'Dama'], [5000, 'Rei']];
const titulo = p => TITULOS.filter(t => p >= t[0]).pop()[1];
const Conta = (() => {
  const CH = 'candeeiro.v1', novo = nick => ({ nick, pontos: 0, v: 0, e: 0, d: 0, partidas: [], licoes: {}, aparencia: { pecas: 'torneado', tabuleiro: 'nogueira', cores: {} }, som: true, ajuda: true });
  let D; try { D = JSON.parse(localStorage.getItem(CH)); } catch (e) {} D = Object.assign({ perfis: {}, atual: '' }, D || {}); if (!D.perfis['']) D.perfis[''] = novo('Convidado'); for (const p of Object.values(D.perfis)) delete p.pais;
  const gravar = () => { try { localStorage.setItem(CH, JSON.stringify(D)); Cofre.guarda(); return true; } catch (e) { return false; } };
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  const cifra = async (senha, sal) => { if (!(self.crypto && crypto.subtle)) throw Error('Este navegador não permite guardar senhas com segurança. Use o Chrome ou o Edge atualizado.'); const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveBits']); return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 210000, salt: new TextEncoder().encode(sal) }, k, 256)); };
  const valida = (nick, senha) => { const e = Nomes.erro(nick); if (e) throw Error(e); if (senha.length < 8 || new TextEncoder().encode(senha).length > 72) throw Error('A senha deve ter de 8 a 72 caracteres.'); };
  const chave = () => D.atual, eu = () => D.perfis[D.atual] || D.perfis[''];
  if (!D.perfis[D.atual]) D.atual = '';
  return { eu, gravar, get local() { return D.atual !== ''; }, get logado() { return D.atual !== ''; }, get chave() { return D.atual; },
    async criarLocal(nick, senha) { nick = nick.trim(); valida(nick, senha); const k = nick.toLowerCase(); if (D.perfis[k]) throw Error('Esse nick já existe neste aparelho.'); const sal = hex(crypto.getRandomValues(new Uint8Array(16))), p = novo(nick), g = D.perfis['']; p.sal = sal; p.hash = await cifra(senha, sal); p.partidas = g.partidas; p.licoes = g.licoes; p.aparencia = g.aparencia; D.perfis[''] = { ...novo('Convidado'), aparencia: JSON.parse(JSON.stringify(g.aparencia)) }; D.perfis[k] = p; D.atual = k; gravar(); },
    async entrarLocal(nick, senha) { const k = nick.trim().toLowerCase(), p = k && D.perfis[k]; if (!p || await cifra(senha, p.sal) !== p.hash) throw Error('Nick ou senha incorretos.'); D.atual = k; gravar(); },
    temLocal: n => !!D.perfis[n.trim().toLowerCase()], valida,
    renomear(novo) { const a = D.atual, k = novo.toLowerCase(); if (k !== a && D.perfis[k]) throw Error('Esse nome já existe neste aparelho.'); const p = D.perfis[a]; delete D.perfis[a]; p.nick = novo; D.perfis[k] = p; D.atual = k; gravar(); return k; },
    sair() { D.atual = ''; gravar(); },
    async excluir(senha) { const p = eu(), k = D.atual; if (await cifra(senha, p.sal) !== p.hash) throw Error('Senha incorreta.'); delete D.perfis[k]; D.atual = ''; gravar(); return k; },
    // pontos de partidas com amigos
    somar(g, res) { const p = eu(); p.pontos += g; p[res > 0 ? 'v' : res === 0 ? 'e' : 'd']++; gravar(); },
    pontuarIA(nivel, res, lances, bonus) { if (!D.atual || lances < 10) return 0; const p = eu(), g = (res > 0 ? PONTOS_IA[nivel - 1] : res === 0 ? PONTOS_EMPATE[nivel - 1] : 2) + Math.min(10, bonus); p.pontos += g; p[res > 0 ? 'v' : res === 0 ? 'e' : 'd']++; gravar(); return g; } };
})();
