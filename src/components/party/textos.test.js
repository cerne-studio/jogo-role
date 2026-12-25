import test from 'node:test'
import assert from 'node:assert/strict'
import { aplicar, novaPartida } from './motor/motor.js'
import { sortear } from './motor/rng.js'
import { BONUS, bonusDe, legendaEvento, nomeDe, rotuloOpcao, tituloDecisao } from './textos.js'

const semIdCru = texto => {
  assert.ok(texto, 'texto vazio')
  assert.doesNotMatch(texto, /\bj[1-4]\b|\bd\d+\b|undefined|null|NaN|dadoDuplo|passeBonde|maoLeve|guardaSol|Escolher$/, texto)
}

test('toda decisão, opção e evento tem texto em português, sem id cru', () => {
  const vistos = new Set()
  for (let semente = 1; semente <= 200; semente++) {
    // metade das partidas usa assentos vazios (nome == id)
    const assentos = Object.fromEntries(['j1', 'j2', 'j3', 'j4'].map((id, i) => [id, { nome: semente % 2 ? id : ['Ana', 'Beto', 'Ana', 'Duda'][i] }]))
    let estado = novaPartida({ semente, rodadas: 7 }), rng = semente * 7919, passos = 0
    const escolher = n => { const r = sortear(rng, 0, n - 1); rng = r.rng; return r.valor }
    while (estado.fase !== 'fim' && passos++ < 3000) {
      const d = estado.decisao
      vistos.add(`decisao:${d.tipo}`); semIdCru(tituloDecisao(d))
      const rotulos = d.opcoes.map(o => rotuloOpcao(d, o, { assentos, jogadores: estado.jogadores }))
      rotulos.forEach(semIdCru)
      assert.equal(new Set(rotulos).size, rotulos.length, rotulos.join(' | '))
      d.opcoes.forEach(o => vistos.add(`opcao:${d.tipo}:${o.id.split(':')[0].replace(/^(j\d|\d+)$/, '*')}`))
      let acao
      if (d.tipo === 'minigame') {
        const ids = d.dados.participantes
        acao = d.dados.formato === 'times' ? { tipo: 'resultado', decisaoId: d.id, timeVencedor: [0, 1, null][escolher(3)] }
          : { tipo: 'resultado', decisaoId: d.id, posicoes: Object.fromEntries(ids.map((id, i) => [id, i + 1])) }
      } else acao = { tipo: 'escolher', jogador: d.jogador, decisaoId: d.id, opcao: d.opcoes[escolher(d.opcoes.length)].id }
      const r = aplicar(estado, acao); estado = r.estado
      for (const ev of r.eventos) { vistos.add(`evento:${ev.tipo}`); semIdCru(legendaEvento(ev, assentos)) }
    }
    assert.equal(estado.fase, 'fim')
    const totais = {}
    for (const b of bonusDe(estado)) { semIdCru(BONUS[b.categoria].nome); semIdCru(BONUS[b.categoria].porque(b.valor)); for (const id of b.vencedores) totais[id] = (totais[id] || 0) + 1 }
    for (const id of estado.ordem) assert.equal(totais[id] || 0, estado.jogadores[id].trofeusBonus)
  }
  const esperados = ['turno', 'caminho', 'trofeu', 'loja', 'duelo', 'minigame'].map(t => `decisao:${t}`)
    .concat(['dado', 'dadoDuplo', 'passeBonde', 'maoLeve', 'guardaSol'].map(o => `opcao:turno:${o}`))
    .concat(['dado', 'passo', 'moedas', 'protegido', 'semMoedas', 'item', 'sorteio', 'trofeuComprado', 'trofeuMudou', 'duelo', 'minigame', 'rodada', 'bonus', 'fim'].map(t => `evento:${t}`))
  assert.deepEqual(esperados.filter(x => !vistos.has(x)), [])
})

test('nomes: assento vazio vira Bot e nomes repetidos se distinguem', () => {
  assert.equal(nomeDe('j2', { j2: { nome: 'j2' } }), 'Bot 2')
  assert.equal(nomeDe('j1', { j1: { nome: 'Ana' }, j3: { nome: 'Ana' } }), 'Ana 1')
})
