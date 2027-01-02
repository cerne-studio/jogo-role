import { useState } from 'react'
import { motion } from 'motion/react'
import { Copy, Tv, UserX, Users } from 'lucide-react'
import { supabase } from '../../lib/supabase.js'
import ExitButton from '../core/ExitButton.jsx'
import CapaJogo from '../core/CapaJogo.jsx'
import QrCode from '../tv/QrCode.jsx'
import EspacoAnuncio from '../EspacoAnuncio.jsx'
import { urlDaTv } from '../../lib/urlPublica.js'
import { ACAO, Bloco, TelaColunas } from '../core/Tela.jsx'
import BotaoComoJogar from '../../tutorial/Botao.jsx'

// Cor estável por nome (o mesmo jogador tem sempre a mesma cor)
function corDoNome(nome) {
  let h = 7
  for (let i = 0; i < nome.length; i++) h = (h * 31 + nome.charCodeAt(i)) >>> 0
  return `hsl(${h % 360}, 55%, 42%)`
}

export default function SalaLobby({ salaId, userId, capa, codigo, jogadores, souHost, minimo = 3, erro, iniciando, onIniciar, onExit, semAnuncio = false, children }) {
  const podeIniciar = jogadores.length >= minimo
  const [mostrarTv, setMostrarTv] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const linkTv = urlDaTv(codigo)

  async function compartilharTv() {
    try {
      if (navigator.share) await navigator.share({ title: 'Rolê na TV', url: linkTv })
      else await navigator.clipboard.writeText(linkTv)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      // cancelou o compartilhamento: sem problema
    }
  }

  return (
    <div className="relative flex min-h-[100dvh] flex-col px-6 py-8">
      <ExitButton onExit={onExit} />
      <TelaColunas>
      <div className="mx-auto w-full max-w-sm flex-1 lg:contents">
        <Bloco area="esq1">
        <CapaJogo src={capa} className="mb-5 mt-8" />
        <div className="flex flex-col items-center text-center">
          <p className="text-xs font-medium uppercase tracking-widest text-muted">Código da sala</p>
          <h1 className="mt-2 text-5xl font-bold tracking-tight tabular-nums text-accent">{codigo}</h1>
          <p className="mt-3 text-sm text-secondary">
            Mostre esse código pros outros jogadores digitarem no celular deles.
          </p>
        </div>
        </Bloco>

        <Bloco area="dir1" className="lg:pb-24">
        <div className="mt-8 flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-muted">
          <Users className="h-3.5 w-3.5" />
          {jogadores.length} jogador{jogadores.length === 1 ? '' : 'es'} na sala
        </div>
        <ul className="mt-3 flex flex-col gap-2 lg:grid lg:grid-cols-2">
          {jogadores.map((j) => (
            <li
              key={j.user_id}
              className="flex items-center justify-between rounded-xl border border-border bg-surface px-4 py-3"
            >
              <span className="flex items-center gap-3 text-sm font-medium">
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{ background: corDoNome(j.nome) }}
                >
                  {j.nome.trim().slice(0, 1).toUpperCase()}
                </span>
                {j.nome}
              </span>
              {souHost && salaId && j.user_id !== userId && (
                <button
                  aria-label={`Remover ${j.nome} da sala`}
                  onClick={() => {
                    if (window.confirm(`Remover ${j.nome} da sala?`)) supabase.rpc('expulsar_jogador', { p_sala_id: salaId, p_user: j.user_id }).then(() => {})
                  }}
                  className="flex h-11 w-11 items-center justify-center rounded-full text-muted"
                >
                  <UserX className="h-4 w-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
        </Bloco>

        <Bloco area="esq2">
        <div className="mt-6">
          <button
            onClick={() => setMostrarTv((v) => !v)}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-border-strong bg-surface px-4 py-3 text-sm font-semibold text-secondary"
          >
            <Tv className="h-4 w-4" /> {mostrarTv ? 'Esconder' : 'Mostrar na TV (opcional)'}
          </button>
          {mostrarTv && (
            <div className="mt-3 flex flex-col items-center gap-3 rounded-2xl border border-border bg-surface p-4 text-center">
              <QrCode texto={linkTv} tamanho={168} className="rounded-lg" />
              <p className="text-xs text-secondary">
                Aponte a câmera na TV (ou abra o link no navegador dela, ou espelhe a tela do celular). A TV só mostra o jogo, ninguém joga por ela.
              </p>
              <p className="break-all text-[11px] text-muted">{linkTv}</p>
              <button onClick={compartilharTv} className="flex min-h-[44px] items-center gap-2 rounded-xl border border-border-strong bg-surface px-5 py-2.5 text-sm font-bold text-primary">
                <Copy className="h-4 w-4" /> {copiado ? 'Copiado!' : 'Copiar / enviar link'}
              </button>
            </div>
          )}
        </div>
        </Bloco>

        <Bloco area="dir2">
        <BotaoComoJogar className="mt-6 min-h-[44px] w-full rounded-xl border border-border-strong bg-surface px-4 py-3 text-sm font-semibold text-secondary" />
        {children}

        {!podeIniciar && (
          <p className="mt-4 text-xs text-muted">Faltam {minimo - jogadores.length} jogador(es) pra começar.</p>
        )}
        </Bloco>
      </div>

      <div className={`mx-auto w-full max-w-sm pt-6 ${ACAO}`}>
        {souHost ? (
          <>
            {erro && <p className="mb-3 text-sm text-danger">{erro}</p>}
            <motion.button
              whileTap={{ scale: podeIniciar ? 0.97 : 1 }}
              disabled={!podeIniciar || iniciando}
              onClick={onIniciar}
              className="w-full rounded-xl bg-accent px-6 py-4 text-base font-semibold text-black disabled:opacity-30"
            >
              {iniciando ? 'Iniciando...' : 'Iniciar partida'}
            </motion.button>
          </>
        ) : (
          <p className="text-center text-sm text-secondary">Aguardando o host iniciar a partida...</p>
        )}
      </div>
      </TelaColunas>

      {!semAnuncio && (
        <>
          <EspacoAnuncio />
          <EspacoAnuncio variante="lateral" />
        </>
      )}
    </div>
  )
}
