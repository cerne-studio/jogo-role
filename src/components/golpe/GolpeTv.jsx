// A TV: abre a mesa e mostra moedas e cartas perdidas. Os cargos vivos ficam só no celular de cada um.
import { useEffect, useRef, useState } from 'react'
import QrCode from '../tv/QrCode.jsx'
import { novoCodigo, RedeTv } from '../kart/rede/rede.js'
import { manterAcesa } from '../kart/telaAcesa.js'
import { Mesa } from './anfitriao.js'
import { abrirPartida, encerrarPartida, placarDe } from '../../lib/competitivo.js'
import Carta from './Carta.jsx'
import { Jogador } from './Painel.jsx'
import { enderecoDaMesa, legenda, sair } from './comum.js'
import { PAPEIS } from './motor.js'
import BotaoComoJogar from '../../tutorial/Botao.jsx'

export default function GolpeTv() {
  const [visao, setVisao] = useState(null)
  const mesa = useRef(null)
  useEffect(() => {
    let rede
    const codigo = Mesa.codigoSalvo(localStorage) ?? novoCodigo()
    const m = new Mesa({ codigo, storage: localStorage, competitivo: { abrir: () => abrirPartida('golpe'), encerrar: (p, ids, vencedores) => encerrarPartida(p, placarDe(ids, vencedores)) }, transport: { enviar: (id, x) => rede?.enviar(id, x) } })
    mesa.current = m
    m.aoMudar = () => setVisao(m.visao())
    const abrir = setTimeout(() => { rede = new RedeTv(codigo, {
      aoEntrar: (id, d) => m.aoEntrar(id, d), aoSair: (id) => m.aoSair(id), aoSumir: (id, s) => m.aoSumir(id, s),
      aoMensagem: (id, x) => m.aoMensagem(id, x), aoLigar: () => {}, aoEntrada: () => {},
    }, { prefixo: 'golpe', webrtc: true, privado: true }) }, 0)
    setVisao(m.visao())
    const relogio = setInterval(() => m.tique(), 400)
    const soltar = manterAcesa()
    return () => { clearTimeout(abrir); clearInterval(relogio); soltar(); rede?.fechar() }
  }, [])
  if (!visao) return null
  const jogo = visao.jogo

  return (
    <main className="flex min-h-[100dvh] flex-col gap-4 bg-canvas p-6 text-primary">
      <header className="flex items-center justify-between">
        <button type="button" className="text-2xl text-secondary" onClick={sair}>Sair</button>
        <h1 className="font-display text-4xl font-extrabold text-accent">Golpe</h1>
        <div className="flex items-center gap-4">
          <BotaoComoJogar id="golpe" />
          <span className="rounded-xl bg-surface px-4 py-2 text-3xl font-bold tracking-widest text-accent">{visao.codigo}</span>
        </div>
      </header>
      {!jogo ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-8">
          <div className="flex items-center gap-16">
            <div className="text-center">
              <QrCode texto={enderecoDaMesa(visao.codigo)} tamanho="36vh" />
              <p className="mt-3 text-3xl text-secondary">3 a 8 jogadores</p>
            </div>
            <ul className="flex min-w-[24vw] flex-col gap-2 font-display text-4xl font-extrabold">{visao.pessoas.map((p) => <li key={p.id}>{p.nome}</li>)}</ul>
          </div>
          <div className="flex gap-4">{Object.keys(PAPEIS).map((k) => <Carta key={k} papel={k} comPoder className="w-[12vw] max-w-[180px]" />)}</div>
        </div>
      ) : (
        <>
          <p className="text-center font-display text-5xl font-extrabold">{legenda(visao)}</p>
          <div className="grid flex-1 grid-cols-4 content-center gap-4">
            {jogo.jogadores.map((p) => <Jogador key={p.id} p={p} grande ativo={jogo.vez === p.id && jogo.fase !== 'fim'} />)}
          </div>
          <ul className="text-center text-2xl text-secondary">{jogo.log.slice(-3).map((t, i) => <li key={`${i}-${t}`}>{t}</li>)}</ul>
          {jogo.fase === 'fim' && <button type="button" className="mx-auto rounded-2xl bg-accent px-10 py-4 font-display text-3xl font-extrabold text-black" onClick={() => mesa.current.voltarAoLobby()}>Jogar de novo</button>}
        </>
      )}
    </main>
  )
}
