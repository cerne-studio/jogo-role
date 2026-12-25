// Efeitos que não dependem do three.js: a TV e as corridas no celular usam a mesma leitura.
export function criarEventosCorrida({ corridaRef, som, avisos, ids = [] }) {
  return (e) => {
    const c = corridaRef.current
    const k = c?.porId[e.id]
    if (!c) return
    if (e.tipo === 'ja') { som?.evento('ja'); return } // o 'já' não tem dono
    if (ids.length && !ids.includes(e.id)) return
    if (e.tipo === 'volta' && k && !k.eliminado) som?.evento(e.volta === c.voltas ? 'final' : 'volta')
    else som?.evento(e.tipo, e.item ?? e.como)
    if (!k) return
    const aviso = (texto, cor = '#fff', grande = false, ms = 1700) => { avisos[k.id] = { texto, cor, grande, k: performance.now(), ate: performance.now() + ms } }
    if (e.tipo === 'chegou') aviso(k.chegou === 1 ? 'VITÓRIA!' : `${k.chegou}º LUGAR`, '#ffd23a', true, 4000)
    else if (e.tipo === 'eliminado') aviso('ELIMINADO', '#ff5a6a', true, 2600)
    else if (e.tipo === 'atalho') aviso('ATALHO!', '#7dff9a', true, 1000)
    else if (e.tipo === 'manobra') aviso('MANOBRA!', '#ff8fe4', false, 700)
    else if (e.tipo === 'congelou') aviso('CONGELOU! Sacode!', '#a9e8ff')
    else if (e.tipo === 'grudou') aviso('GRUDOU! Sacode!', '#ff8ccb')
    else if (e.tipo === 'volta' && !k.eliminado) { const fim = e.volta === c.voltas; if (c.modo !== 'eliminacao' || fim) aviso(fim ? 'ÚLTIMA VOLTA!' : `Volta ${e.volta}`, fim ? '#ffd23a' : '#fff', fim) }
    else if (e.tipo === 'largada') setTimeout(() => aviso(...{ perfeita: ['LARGADA PERFEITA!', '#ffd23a', true], boa: ['Boa largada!', '#7dff9a'], afogou: ['MOTOR AFOGOU!', '#ff8a5a', true] }[e.como]), 850) // espera o "JÁ!" sair
    else if (e.tipo === 'roubou') aviso('ROUBOU O ITEM!', '#ffe14a', false, 1200)
    else if (e.tipo === 'roubado') aviso('LEVARAM SEU ITEM!', '#ff8a5a', false, 1200)
  }
}
