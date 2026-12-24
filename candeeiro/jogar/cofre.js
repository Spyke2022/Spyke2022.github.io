/* Candeeiro Xadrez — guarda os dados na hora. (c) 2026 Silas de Albuquerque Falcão
   O navegador pode levar até um minuto para pôr o localStorage no disco; se o jogo é encerrado antes, tudo se perde.
   Cada gravação vai também, imediatamente, para o IndexedDB; ao abrir, vale a cópia mais recente. */
const Cofre = (() => {
  const PRE = 'candeeiro.', MARCA = PRE + 'salvo', ls = f => { try { return f(localStorage); } catch (e) { return null; } };
  const inicial = +ls(l => l.getItem(MARCA)) || 0, ok = !!ls(l => { l.setItem(PRE + 'teste', '1'); l.removeItem(PRE + 'teste'); return true; });
  let db = null, livre = false, gravando = false, suja = false, ult = inicial;
  const abre = new Promise(r => { try { const q = indexedDB.open('candeeiro', 1); q.onupgradeneeded = () => q.result.createObjectStore('dados'); q.onsuccess = () => { db = q.result; db.onversionchange = () => db.close(); r(); }; q.onerror = q.onblocked = () => r(); } catch (e) { r(); } });
  const le = () => new Promise(r => { if (!db) return r(null); try { const q = db.transaction('dados').objectStore('dados').get('tudo'); q.onsuccess = () => r(q.result || null); q.onerror = () => r(null); } catch (e) { r(null); } });
  const copia = () => ls(l => { const o = {}; for (let i = 0; i < l.length; i++) { const k = l.key(i); if (k.startsWith(PRE)) o[k] = l.getItem(k); } return o; });
  function poe() { if (!livre || !db) return; if (gravando) { suja = true; return; } const o = copia(); if (!o) return; gravando = true; suja = false; const fim = () => { gravando = false; if (suja) poe(); }; try { const t = db.transaction('dados', 'readwrite', { durability: 'strict' }); const s = t.objectStore('dados'); s.put({ salvo: ult, dados: o }, 'tudo'); arquiva(s, o); t.oncomplete = t.onabort = fim; } catch (e) { gravando = false; } }
  // arquivo de segurança: guarda cada conta e só a retira quando o jogador a exclui ou muda de nome. Se uma conta sumir do aparelho sem isso, ela volta ao abrir o jogo.
  const fora = new Set(), REDE = PRE + 'rede.', json = t => { try { return JSON.parse(t); } catch (e) { return null; } };
  function arquiva(s, o) { const v = json(o[PRE + 'v1']); if (!v || !v.perfis) return; const q = s.get('contas'); q.onsuccess = () => { const A = q.result || { perfis: {}, rede: {}, atual: '' }; for (const [k, p] of Object.entries(v.perfis)) if (k) { A.perfis[k] = p; if (o[REDE + k]) A.rede[k] = o[REDE + k]; } for (const k of fora) if (!v.perfis[k]) { delete A.perfis[k]; delete A.rede[k]; } fora.clear(); A.atual = v.atual || ''; s.put(A, 'contas'); }; }
  const esquece = k => fora.add(k);
  const contas = () => new Promise(r => { if (!db) return r(null); try { const q = db.transaction('dados').objectStore('dados').get('contas'); q.onsuccess = () => r(q.result || null); q.onerror = () => r(null); } catch (e) { r(null); } });
  // devolve as contas arquivadas que não estão mais no aparelho
  function devolve(A) { const v = json(ls(l => l.getItem(PRE + 'v1'))) || { perfis: {}, atual: '' }; v.perfis = v.perfis || {}; const K = A ? Object.keys(A.perfis).filter(k => !v.perfis[k]) : []; if (!K.length) return false; for (const k of K) v.perfis[k] = A.perfis[k]; if (!v.atual && K.includes(A.atual)) v.atual = A.atual; return !!ls(l => { for (const k of K) if (A.rede[k] && !l.getItem(REDE + k)) l.setItem(REDE + k, A.rede[k]); const t = JSON.stringify(v); l.setItem(PRE + 'v1', t); return l.getItem(PRE + 'v1') === t; }); }
  // chamado depois de toda gravação no localStorage
  function guarda() { if (!ok || !livre) { suja = true; return; } if (!ls(l => l.getItem(PRE + 'v1'))) return; /* sem contas no localStorage: não troca a cópia boa por uma vazia */ ult = Math.max(Date.now(), ult + 1); ls(l => l.setItem(MARCA, ult)); poe(); }
  // resolve quando os dados na tela são os mais recentes; se a cópia for mais nova, restaura e reabre
  const confere = (async () => { await abre; const c = await le();
    if (ok && c && c.salvo > inicial && c.salvo > (+ls(l => l.getItem(MARCA)) || 0) && c.dados) { const deu = ls(l => { for (const k of Object.keys(l)) if (k.startsWith(PRE)) l.removeItem(k); for (const [k, v] of Object.entries(c.dados)) if (k.startsWith(PRE)) l.setItem(k, v); return l.getItem(MARCA) === String(c.salvo); }); if (deu) { location.reload(); return new Promise(() => {}); } }
    const A = await contas(); if (ok && A && devolve(A)) { livre = true; guarda(); setTimeout(() => location.reload(), 150); return new Promise(() => {}); }
    livre = true; guarda(); })();
  const pronto = Promise.race([confere, new Promise(r => setTimeout(r, 6000))]);
  document.addEventListener('visibilitychange', () => { if (document.hidden && livre) guarda(); });
  return { guarda, esquece, pronto, ok, firma() { try { if (navigator.storage && navigator.storage.persist && location.protocol === 'https:') navigator.storage.persist().catch(() => {}); } catch (e) {} } };
})();
