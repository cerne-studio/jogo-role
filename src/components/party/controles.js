import { criarBordas, criarNavegador, ehControle, indiceDoControle, vibrar } from '../controle/gamepad.js'
import { Celular } from './sessao/celular.js'
import { direcaoDe } from './minigames/base.js'
import { ELENCO } from './cena/personagens/elenco.js'
import { tabuleiros } from './dados/tabuleiros.js'
import { rotas } from './motor/rotas.js'
import { rotuloOpcao, tituloDecisao } from './textos.js'

// Controle de videogame no computador da TV. Cada um vira um "celular" sem rede: fala com o anfitrião
// pelas mesmas mensagens de um celular de verdade, então as regras do jogo não sabem a diferença.
const ESPERA_DECISAO = 600 // quem estava martelando o ✕ no minigame não escolhe sem ler

export function opcoesDe(estado) {
  const { decisao, jogo, assentos } = estado
  if (!decisao || !jogo) return []
  if (decisao.tipo === 'caminho') {
    return rotas(tabuleiros[jogo.tabuleiroId], jogo.jogadores[decisao.jogador].casa, jogo.trofeuCasa, decisao.opcoes.map(o => o.id))
      .map(r => ({ id: r.id, rotulo: `${r.letra} · ${r.nome}` }))
  }
  return decisao.opcoes.map(o => ({ id: o.id, rotulo: rotuloOpcao(decisao, o, { assentos, jogadores: jogo.jogadores }) }))
}

export class MesaDeControles {
  constructor({ clock = () => Date.now(), tremer = vibrar } = {}) {
    this.clock = clock
    this.tremer = tremer
    this.celulares = new Map() // id do controle -> Celular
    this.cursores = new Map()
    this.bordas = criarBordas()
    this.navegar = criarNavegador()
    this.fimDesde = null
  }

  // Lado "rede" do anfitrião para os controles.
  receber(id, mensagem) { this.celulares.get(id)?.receber(mensagem) }

  entrar(host, id) {
    const celular = new Celular({ id, clock: this.clock })
    celular.transport = { enviar: m => (m.t === 'oi' ? host.aoEntrar(id, m) : host.aoMensagem(id, m)) }
    this.celulares.set(id, celular)
    celular.entrar(host.code, host.seats[host.assentoDo(id)]?.nome || `Jogador ${indiceDoControle(id) + 1}`)
    if (celular.erro || !host.assentoDo(id)) this.celulares.delete(id)
  }

  esquecer(id) { this.celulares.delete(id); this.cursores.delete(id) }

  // Um quadro de jogo. Devolve 'jogarDeNovo' quando alguém pede outra partida na tela final.
  passo(host, pads) {
    const agora = this.clock()
    let pedido = null
    for (const id of [...this.celulares.keys()]) {
      if (pads.some(p => p.id === id)) continue
      host.aoSumir(id, true) // desligou o controle: depois da graça um bot assume
      this.esquecer(id)
    }
    const fim = host.fase !== 'lobby' && host.estadoExibido().fase === 'fim' && !host.ocupado()
    this.fimDesde = fim ? this.fimDesde ?? agora : null
    for (const pad of pads) {
      const ap = this.bordas(pad), dir = this.navegar(pad)
      let celular = this.celulares.get(pad.id)
      // TV recarregada: quem já tinha assento volta sozinho; os outros entram com ✕
      if (!celular) {
        if (host.assentoDo(pad.id) || ap.x) { this.entrar(host, pad.id); if (ap.x) this.tremer(pad.indice) }
        continue
      }
      if (celular.erro || celular.encerrada) { this.esquecer(pad.id); continue }
      celular.tique(agora)
      if (host.fase === 'lobby') { this.noLobby(host, celular, pad, ap, dir); continue }
      if (this.fimDesde !== null && agora - this.fimDesde > 3000 && ap.options) pedido = 'jogarDeNovo'
      const estado = celular.estado
      if (!estado?.jogo || estado.pausada) continue
      const mini = estado.minigame
      if (mini?.participo) this.noMinigame(celular, mini, pad, ap, dir)
      else if (estado.decisao) this.naDecisao(celular, pad, ap, dir, agora)
      else this.cursores.delete(pad.id)
    }
    return pedido
  }

  noLobby(host, celular, pad, ap, dir) {
    const seat = host.assentoDo(pad.id)
    if (ap.options) { host.iniciar(host.rodadas); return }
    if (ap.circulo) { host.liberar(seat); this.esquecer(pad.id); return }
    if (dir !== 'esquerda' && dir !== 'direita') return
    const assentos = host.assentosPublicos(), passo = dir === 'direita' ? 1 : -1
    const ocupados = new Set(Object.entries(assentos).filter(([id]) => id !== seat && host.seats[id].owner).map(([, s]) => s.personagem))
    let i = ELENCO.findIndex(p => p.id === assentos[seat]?.personagem)
    for (let n = 0; n < ELENCO.length; n++) {
      i = (i + passo + ELENCO.length) % ELENCO.length
      if (!ocupados.has(ELENCO[i].id)) break
    }
    celular.transport.enviar({ t: 'personagem', id: ELENCO[i].id })
  }

  noMinigame(celular, mini, pad, ap, dir) {
    this.cursores.delete(pad.id)
    if (mini.jogo === 'caranguejo') {
      if (ap.l1 || dir === 'esquerda') celular.toque('e')
      if (ap.r1 || dir === 'direita') celular.toque('d')
      return
    }
    const x = (pad.b.direita ? 1 : 0) - (pad.b.esquerda ? 1 : 0) || pad.x
    const y = (pad.b.baixo ? 1 : 0) - (pad.b.cima ? 1 : 0) || pad.y
    celular.comandar(direcaoDe(x, y, 0.25), ap.x || ap.quadrado || ap.r2)
  }

  naDecisao(celular, pad, ap, dir, agora) {
    const { estado } = celular, chave = `${estado.partida}:${estado.decisao.id}`
    let cursor = this.cursores.get(pad.id)
    if (cursor?.chave !== chave) {
      cursor = { chave, i: 0, desde: agora }
      this.cursores.set(pad.id, cursor)
      this.tremer(pad.indice, { forca: 0.7, ms: 300 }) // é a sua vez
    }
    const total = opcoesDe(estado).length
    if (dir) cursor.i = (cursor.i + (dir === 'cima' || dir === 'esquerda' ? -1 : 1) + total) % total
    if (ap.x && total && agora - cursor.desde > ESPERA_DECISAO && !celular.ultimaIntencao) celular.escolher(opcoesDe(estado)[cursor.i].id)
  }

  // O que a TV precisa mostrar pra quem escolhe no controle.
  menus() {
    return [...this.cursores].flatMap(([id, c]) => {
      const celular = this.celulares.get(id), estado = celular?.estado
      if (!ehControle(id) || !estado?.decisao || `${estado.partida}:${estado.decisao.id}` !== c.chave || celular.ultimaIntencao) return []
      return [{ id, assento: estado.eu, titulo: tituloDecisao(estado.decisao), opcoes: opcoesDe(estado), cursor: c.i }]
    })
  }
}
