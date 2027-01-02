// A TV: abre a mesa, desenha o porão em 3D e narra os lances. As cartas de cada um ficam só no celular.
import { useEffect, useRef, useState } from 'react'
import { Maximize, Volume2, VolumeX } from 'lucide-react'
import QrCode from '../tv/QrCode.jsx'
import { novoCodigo, RedeTv } from '../kart/rede/rede.js'
import { manterAcesa } from '../kart/telaAcesa.js'
import { Mesa } from './anfitriao.js'
import { abrirPartida, encerrarPartida, placarDe } from '../../lib/competitivo.js'
import { Porao } from './cena/Porao.js'
import { ROTULOS, CORES } from './cena/bichos.js'
import { criarSom } from './cena/som.js'
import { Camaras } from './Painel.jsx'
import { MIN_JOGADORES, PLURAIS, dizer } from './motor.js'
import { enderecoDaMesa, legenda, sair, useDepois } from './comum.js'
import BotaoComoJogar from '../../tutorial/Botao.jsx'

export default function MentiraTv() {
  const palco = useRef(null), mesa = useRef(null), som = useRef(null), etiquetas = useRef({})
  const [visao, setVisao] = useState(null)
  const [mudo, setMudo] = useState(false)
  const [comSom, setComSom] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    let rede, porao
    const codigo = Mesa.codigoSalvo(localStorage) ?? novoCodigo()
    som.current = criarSom()
    const m = new Mesa({ codigo, storage: localStorage, competitivo: { abrir: () => abrirPartida('mentira'), encerrar: (p, ids, vencedor) => encerrarPartida(p, placarDe(ids, [vencedor])) }, transport: { enviar: (id, msg) => rede?.enviar(id, msg) } })
    mesa.current = m
    try {
      porao = new Porao(palco.current, {
        som: som.current,
        aoQuadro: (pontos) => {
          for (const [id, el] of Object.entries(etiquetas.current)) {
            const p = pontos[id]
            if (!el) continue
            el.style.visibility = p?.visivel ? 'visible' : 'hidden'
            if (p) el.style.transform = `translate(${Math.round(Math.max(90, Math.min(innerWidth - 90, p.x)))}px, ${Math.round(Math.max(150, p.y))}px) translate(-50%, -100%)`
          }
        },
      })
    } catch {
      setErro('Este computador não conseguiu abrir o 3D. Joguem no modo "só celulares".')
    }
    const desenhar = () => { const v = m.visao(); porao?.atualizar(v); som.current.fase(v.jogo?.fase); setVisao(v) }
    m.aoMudar = desenhar
    // adiado: o React monta duas vezes em desenvolvimento, e o canal antigo ficaria ouvindo junto
    const abrir = setTimeout(() => { rede = new RedeTv(codigo, {
      aoEntrar: (id, d) => m.aoEntrar(id, d), aoSair: (id) => m.aoSair(id), aoSumir: (id, s) => m.aoSumir(id, s),
      aoMensagem: (id, msg) => m.aoMensagem(id, msg), aoLigar: () => {}, aoEntrada: () => {},
    }, { prefixo: 'mentira', webrtc: true, privado: true }) }, 0)
    desenhar()
    const relogio = setInterval(() => { m.tique(); setVisao(m.visao()) }, 250)
    const ligar = () => { som.current.ligar(); setComSom(true) }
    addEventListener('pointerdown', ligar)
    addEventListener('keydown', ligar)
    const soltar = manterAcesa()
    return () => {
      clearInterval(relogio)
      removeEventListener('pointerdown', ligar)
      removeEventListener('keydown', ligar)
      soltar()
      clearTimeout(abrir)
      rede?.fechar()
      porao?.destruir()
      som.current.fechar()
    }
  }, [])

  const jogo = visao?.jogo
  const veredito = useDepois(`${jogo?.rodada}:${jogo?.fase}`, jogo?.fase === 'revelando' ? 2600 : 0)
  const url = visao ? enderecoDaMesa(visao.codigo) : ''
  const lista = visao ? (jogo?.jogadores ?? visao.pessoas) : []
  const tom = jogo?.fase === 'disparo' ? (jogo.tiro.fatal ? 'text-danger' : 'text-success') : jogo?.fase === 'revelando' && veredito ? (jogo.duvida.mentiu ? 'text-danger' : 'text-success') : 'text-[#fff4dc]'

  return (
    <main className="fixed inset-0 select-none overflow-hidden bg-[#120b14] text-white">
      <div ref={palco} className="absolute inset-0" />
      <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_180px_60px_rgba(0,0,0,.75)]" />
      {erro && <p className="absolute inset-x-0 top-1/2 z-40 text-center text-2xl text-danger">{erro}</p>}

      {lista.map((p) => (
        <div key={p.id} ref={(el) => { if (el) etiquetas.current[p.id] = el; else delete etiquetas.current[p.id] }} className="pointer-events-none absolute left-0 top-0 z-10 flex flex-col items-center gap-1">
          {jogo?.ultima?.de === p.id && jogo.fase === 'jogando' && <span className="whitespace-nowrap rounded-2xl bg-[#fff4dc] px-4 py-1.5 font-display text-2xl font-extrabold text-black">“{dizer(jogo.ultima.quantas, jogo.mesa)}!”</span>}
          {jogo?.duvida?.quem === p.id && jogo.fase === 'revelando' && <span className="animate-pulse whitespace-nowrap rounded-2xl bg-danger px-4 py-1.5 font-display text-3xl font-extrabold">MENTIRA!</span>}
          <span className={`flex items-center gap-2 whitespace-nowrap rounded-full border-2 bg-black/75 px-3 py-1 font-display text-lg font-extrabold ${p.vivo === false ? 'opacity-55' : ''}`} style={{ borderColor: CORES[p.bicho] }}>
            {p.nome}
            {jogo ? <Camaras disparos={p.disparos} vivo={p.vivo} /> : <small className="text-secondary">{ROTULOS[p.bicho]}</small>}
          </span>
        </div>
      ))}

      <header className="absolute inset-x-0 top-0 z-20 flex items-start justify-between p-5">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-[#ffc933] drop-shadow-lg">MAR DE MENTIRAS</h1>
          {jogo && <p className="text-xl font-bold text-[#fff4dc]">Mesa de <span className="text-[#ffc933]">{PLURAIS[jogo.mesa]}</span> · rodada {jogo.rodada}</p>}
        </div>
        <div className="flex items-center gap-2">
          {visao && <span className="rounded-xl bg-black/70 px-4 py-2 text-xl font-bold tracking-widest text-accent">{visao.codigo}</span>}
          <button type="button" aria-label={mudo ? 'Ligar som' : 'Desligar som'} className="rounded-xl bg-black/70 p-3" onClick={() => { som.current.mudo(!mudo); setMudo(!mudo) }}>{mudo ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}</button>
          <button type="button" aria-label="Tela cheia" className="rounded-xl bg-black/70 p-3" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}><Maximize className="h-5 w-5" /></button>
          <button type="button" className="rounded-xl bg-black/70 px-4 py-2 text-sm" onClick={() => { if (confirm('Fechar a mesa?')) { mesa.current.encerrar(); sair() } }}>Fechar mesa</button>
        </div>
      </header>

      {visao && !jogo && (
        <aside className="absolute bottom-5 left-5 z-20 flex w-[19rem] flex-col items-center gap-3 rounded-3xl border border-[#b8860b] bg-black/80 p-5 text-center">
          <QrCode texto={url} tamanho="13rem" />
          <p className="text-lg">Aponte a câmera ou entre em <b>Mar de Mentiras</b> com o código <b className="text-accent">{visao.codigo}</b></p>
          <p className="text-secondary">{visao.pessoas.length} de 8 marujos</p>
          <button type="button" className="w-full rounded-2xl bg-accent p-3 font-display text-xl font-extrabold text-black disabled:opacity-35" disabled={visao.pessoas.length < MIN_JOGADORES} onClick={() => mesa.current.comecar()}>Zarpar!</button>
          <div className="flex w-full gap-2">
            <button type="button" className="flex-1 rounded-xl bg-white/15 p-2 font-bold disabled:opacity-35" disabled={visao.pessoas.length >= 8} onClick={() => mesa.current.adicionarBot()}>+ Bot</button>
            <button type="button" className="flex-1 rounded-xl bg-white/15 p-2 font-bold disabled:opacity-35" disabled={!visao.pessoas.some((p) => p.bot)} onClick={() => mesa.current.tirarBot()}>− Bot</button>
          </div>
          {visao.pessoas.some((p) => p.bot) && <p className="text-xs text-secondary">Mesa com bot é treino: não vale para o ranking.</p>}
          <BotaoComoJogar id="mentira" />
        </aside>
      )}

      {jogo && (
        <div className="pointer-events-none absolute inset-x-0 bottom-5 z-20 flex flex-col items-center gap-2 px-6">
          <p className={`rounded-2xl bg-black/80 px-8 py-3 text-center font-display text-3xl font-extrabold ${tom}`} aria-live="polite">{legenda(visao, veredito)}</p>
          {jogo.fase === 'jogando' && visao.prazo <= 15 && <p className="rounded-full bg-black/80 px-4 py-1 text-xl font-bold text-danger">{visao.prazo}s</p>}
          {jogo.fase === 'fim' && <button type="button" className="pointer-events-auto rounded-2xl bg-accent px-8 py-3 font-display text-xl font-extrabold text-black" onClick={() => mesa.current.voltarAoLobby()}>Jogar de novo</button>}
        </div>
      )}
      {!comSom && <p className="pointer-events-none absolute right-5 top-20 z-20 rounded-lg bg-black/70 px-3 py-1 text-sm text-secondary">Clique na tela para ligar o som</p>}
    </main>
  )
}
