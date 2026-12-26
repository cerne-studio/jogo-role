// Anfitrião de mentira da demonstração: mesma forma que a cena lê do anfitrião real, sem rede e sem motor.
// Uma linha do tempo fechada em que os quatro jogam o dado, passam pela bifurcação e comemoram.
export const JOGADORES = ['j1', 'j2', 'j3', 'j4']
// Percurso de cada um passando pela escolha de três caminhos do mapa Brasil.
const PASSO = 560, DADO = 3000, EFEITO = 3000
const GANHOS = {
  j1: [{ tipo: 'moedas', delta: 6, motivo: 'minigame' }],
  j2: [{ tipo: 'moedas', delta: -2, motivo: 'casa' }],
  j3: [{ tipo: 'moedas', delta: -10, motivo: 'trofeu' }, { tipo: 'trofeuComprado' }],
  j4: [{ tipo: 'moedas', delta: 3, motivo: 'casa' }],
}

const TURNOS = [
  { quem: 'j1', de: 111, ate: [112, 113], ramo: [150, 151] },
  { quem: 'j2', de: 110, ate: [111, 112, 113], ramo: [114, 115] },
  { quem: 'j3', de: 112, ate: [113], ramo: [120, 121, 122] },
  { quem: 'j4', de: 109, ate: [110, 111, 112, 113], ramo: [150] },
]

const apresentar = (lista) => {
  let t = 0
  return lista.map(({ dura, ...ev }) => { const pronto = { ...ev, inicio: t, fim: t + dura }; t += dura; return pronto })
}
const passos = (jogador, de, casas) => casas.map((para, i) => ({ tipo: 'passo', jogador, de: String(i ? casas[i - 1] : de), para: String(para), origem: 'dado', dura: PASSO }))

export function montarRoteiro() {
  const casas = Object.fromEntries(TURNOS.map(t => [t.quem, String(t.de)])), trechos = []
  const saldo = Object.fromEntries(JOGADORES.map((id, i) => [id, { moedas: [10, 8, 14, 5][i], trofeus: [0, 1, 0, 0][i] }]))
  let inicio = 0
  const trecho = (plano, dura, extra) => {
    trechos.push({ plano, inicio, fim: inicio + dura, casas: { ...casas }, saldo: structuredClone(saldo), pres: [], ...extra }); inicio += dura
  }
  const mostrar = (plano, lista, extra) => { const pres = apresentar(lista); trecho(plano, pres.at(-1).fim, { pres, ...extra }) }
  trecho('geral', 4200, {})
  for (const { quem, de, ate, ramo } of TURNOS) {
    const total = ate.length + ramo.length, falta = restam => ({ movimento: { jogador: quem, restam } })
    trecho('turno', 3200, { quem, decisao: { tipo: 'turno', jogador: quem } })
    mostrar('dado', [{ tipo: 'dado', jogador: quem, valor: total, dura: DADO }])
    mostrar('movimento', passos(quem, de, ate), falta(total))
    casas[quem] = '113'
    trecho('bifurcacao', 3600, { quem, decisao: { tipo: 'caminho', jogador: quem, opcoes: ['114', '120', '150'].map(id => ({ id, casa: id })) }, ...falta(ramo.length) })
    mostrar('movimento', passos(quem, 113, ramo), falta(ramo.length))
    casas[quem] = String(ramo.at(-1))
    mostrar('ganhos', GANHOS[quem].map(ev => ({ ...ev, jogador: quem, dura: EFEITO })))
    for (const ev of GANHOS[quem]) { if (ev.tipo === 'moedas') saldo[quem].moedas += ev.delta; else saldo[quem].trofeus++ }
    trecho('comemoracao', 5200, { quem, vencedores: [quem] })
  }
  return { trechos, total: inicio }
}

export function criarAnfitriaoDemo() {
  let roteiro = montarRoteiro(), t = 0
  const atual = () => roteiro.trechos.find(s => t < s.fim) ?? roteiro.trechos.at(-1)
  return {
    fase: 'jogo', corrida: null, pausada: false,
    olhar: null, // câmera fixa { olho, mira }; vence a câmera do jogo
    encenar: null, // { fila: [x, z], acao } para ver os bonecos lado a lado
    get trecho() { return atual() },
    get apresentacao() { return atual().pres },
    get ocupadoAte() { const s = atual(); return s.inicio + (s.pres.at(-1)?.fim ?? 0) },
    get estado() { return this.estadoExibido() },
    get ultimoTique() { return t },
    clock: () => t,
    estadoExibido() {
      const s = atual()
      return {
        jogadores: Object.fromEntries(JOGADORES.map(id => [id, { casa: s.casas[id], ...s.saldo[id], itens: [], guardaSol: false, controle: 'humano' }])), trofeuCasa: '117', tabuleiroId: 'brasil',
        ordem: JOGADORES, rodada: 1, rodadas: 7, movimento: s.movimento ?? null,
        fase: s.vencedores ? 'fim' : 'turno', decisao: s.decisao ?? null, resultadoFinal: s.vencedores ? { vencedores: s.vencedores } : null,
      }
    },
    avancar(dt) {
      if (this.pausada) return
      t += dt
      if (t >= roteiro.total) this.irPara(0)
    },
    // listas novas a cada salto: a cena reconhece outra apresentação e aceita voltar no tempo
    irPara(ms) { roteiro = montarRoteiro(); t = Math.max(0, Math.min(roteiro.total - 1, ms)) },
    irAoPlano(plano, depois = 0) {
      const lista = roteiro.trechos.filter(s => s.plano === plano)
      this.irPara((lista.find(s => s.inicio > t) ?? lista[0]).inicio + 1 + depois)
    },
  }
}
