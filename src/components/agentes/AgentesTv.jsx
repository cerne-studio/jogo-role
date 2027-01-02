// A TV: abre a mesa e mostra o tabuleiro sem as cores. Quem vê a chave é só o celular de cada chefe.
import { useEffect, useRef, useState } from 'react'
import QrCode from '../tv/QrCode.jsx'
import { novoCodigo, RedeTv } from '../kart/rede/rede.js'
import { manterAcesa } from '../kart/telaAcesa.js'
import { Mesa } from './anfitriao.js'
import { abrirPartida, encerrarPartida, placarDe } from '../../lib/competitivo.js'
import Tabuleiro from './Tabuleiro.jsx'
import { CORES, NOME_TIME, enderecoDaMesa, legenda, sair } from './comum.js'
import { TIMES } from './motor.js'
import BotaoComoJogar from '../../tutorial/Botao.jsx'

export default function AgentesTv() {
  const [visao, setVisao] = useState(null)
  const mesa = useRef(null)
  useEffect(() => {
    let rede
    const codigo = Mesa.codigoSalvo(localStorage) ?? novoCodigo()
    const m = new Mesa({ codigo, storage: localStorage, competitivo: { abrir: () => abrirPartida('agentes'), encerrar: (p, ids, vencedores) => encerrarPartida(p, placarDe(ids, vencedores)) }, transport: { enviar: (id, x) => rede?.enviar(id, x) } })
    mesa.current = m
    m.aoMudar = () => setVisao(m.visao())
    const abrir = setTimeout(() => { rede = new RedeTv(codigo, {
      aoEntrar: (id, d) => m.aoEntrar(id, d), aoSair: (id) => m.aoSair(id), aoSumir: (id, s) => m.aoSumir(id, s),
      aoMensagem: (id, x) => m.aoMensagem(id, x), aoLigar: () => {}, aoEntrada: () => {},
    }, { prefixo: 'agentes', webrtc: true, privado: true }) }, 0)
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
        <h1 className="font-display text-4xl font-extrabold text-accent">Agentes Secretos</h1>
        <div className="flex items-center gap-4">
          <BotaoComoJogar id="agentes" />
          <span className="rounded-xl bg-surface px-4 py-2 text-3xl font-bold tracking-widest text-accent">{visao.codigo}</span>
        </div>
      </header>
      {!jogo ? (
        <div className="flex flex-1 items-center justify-center gap-16">
          <div className="text-center">
            <QrCode texto={enderecoDaMesa(visao.codigo)} tamanho="40vh" />
            <p className="mt-4 text-3xl text-secondary">4 a 12 jogadores</p>
          </div>
          {TIMES.map((t) => (
            <div key={t} className="min-w-[18vw] rounded-3xl border-4 bg-surface p-6" style={{ borderColor: CORES[t] }}>
              <p className="font-display text-4xl font-extrabold" style={{ color: CORES[t] }}>{NOME_TIME[t]}</p>
              <ul className="mt-4 flex flex-col gap-2 text-3xl">{visao.pessoas.filter((p) => p.time === t).map((p) => <li key={p.id}>{p.chefe ? '🕵️ ' : ''}{p.nome}</li>)}</ul>
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-6">
            {TIMES.map((t, i) => (
              <p key={t} className={`font-display text-5xl font-extrabold ${i ? 'order-3' : ''}`} style={{ color: CORES[t] }}>{NOME_TIME[t]} {jogo.faltam[t]}</p>
            ))}
            <div className="order-2 text-center">
              {jogo.dica && jogo.fase !== 'fim' && <p className="font-display text-7xl font-extrabold" style={{ color: CORES[jogo.vez] }}>{jogo.dica.palavra} · {jogo.dica.numero}</p>}
              <p className="text-3xl text-secondary">{legenda(visao)}</p>
            </div>
          </div>
          <Tabuleiro jogo={jogo} grande />
          {jogo.fase === 'fim' && <button type="button" className="mx-auto rounded-2xl bg-accent px-10 py-4 font-display text-3xl font-extrabold text-black" onClick={() => mesa.current.voltarAoLobby()}>Jogar de novo</button>}
        </>
      )}
    </main>
  )
}
