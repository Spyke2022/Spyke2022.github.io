/* Candeeiro Xadrez — chaves da cópia protegida da conta. (c) 2026 Silas de Albuquerque Falcão
   Nome e senha geram, por um cálculo lento de propósito (scrypt, 64 MB), o endereço e a chave da cópia. A senha não sai do aparelho.
   Sem o nome e a senha não dá para saber de quem é a cópia nem abri-la. */
const Copia = (() => {
  const hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join(''), txt = s => new TextEncoder().encode(s);
  const COMUNS = /senha|password|qwert|asdf|abc123|123456|654321|111111|000000|iloveyou|teamo|xadrez|candeeiro|brasil|flamengo|corinthians|palmeiras/i;
  return {
    // devolve o motivo de a senha ser fraca, ou ''
    fraca(nick, s) { const m = s.toLowerCase(), n = nick.trim().toLowerCase(); if (s.length < 10) return 'Para proteger a conta, a senha precisa de pelo menos 10 caracteres.'; if (!/[a-zà-ÿ]/i.test(s) || !/[^a-zà-ÿ]/i.test(s)) return 'Misture letras com números ou sinais na senha.'; if (COMUNS.test(m) || (n.length > 2 && m.includes(n)) || new Set(m).size < 6) return 'Essa senha é fácil de adivinhar. Não use seu nome, sequências nem palavras comuns.'; return ''; },
    async chaves(nick, senha) { const b = await CXC.scryptAsync(txt(senha.normalize('NFC')), txt('candeeiro-copia-1:' + Nomes.chave(nick)), { N: 65536, r: 8, p: 1, dkLen: 32, asyncTick: 12 }), de = r => hex(CXC.sha256(new Uint8Array([...b, ...txt(r)]))); return { sk: de('assina'), k: de('cifra'), d: de('lugar').slice(0, 32), ts: 0 }; }
  };
})();
