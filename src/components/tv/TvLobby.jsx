import { Users } from 'lucide-react'
import { urlDaSala } from '../../lib/urlPublica.js'
import QrCode from './QrCode.jsx'
import BotaoComoJogar from '../../tutorial/Botao.jsx'

export default function TvLobby({ dados }) {
  const convite = urlDaSala(dados.codigo, dados.jogo)
  const total = dados.jogadores.length
  // poucas vagas vazias: 20 jogadores precisam caber em 16:9 sem rolar
  const vagas = Array.from({ length: Math.min(20, Math.max(6, total + 2)) }, (_, i) => dados.jogadores[i])
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_30rem] items-center gap-12 px-12 pb-8">
      <section className="min-w-0">
        <h1 className="text-7xl font-bold tracking-tight">Todo mundo no jogo</h1>
        <p className="mt-4 text-3xl text-secondary">Entre pelo celular. Quem criou a sala começa quando o grupo estiver pronto.</p>
        <ul className={`mt-8 grid gap-3 ${vagas.length > 8 ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {vagas.map((j, i) => (
            <li key={j?.user_id ?? i} className={`flex min-w-0 items-center gap-3 rounded-xl border px-5 py-3 text-3xl ${j ? 'border-border-strong bg-surface' : 'border-dashed border-border text-muted'}`}>
              <Users className="h-8 w-8 shrink-0" /> <span className="truncate">{j?.nome ?? 'Aguardando'}</span>
            </li>
          ))}
        </ul>
      </section>
      <aside className="flex flex-col items-center rounded-3xl border border-border-strong bg-elevated p-8 text-center">
        <QrCode texto={convite} tamanho="20rem" rotulo="QR code para entrar na sala" className="rounded-xl" />
        <p className="mt-6 text-4xl font-bold">Aponte a câmera</p>
        <p className="mt-2 text-3xl text-secondary">ou digite o código {dados.codigo}</p>
        <BotaoComoJogar id={dados.jogo} className="mt-5 rounded-full border border-border-strong px-6 py-3 text-2xl font-bold" />
      </aside>
    </div>
  )
}
