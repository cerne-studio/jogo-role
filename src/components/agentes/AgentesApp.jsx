// Rotas do Agentes Secretos: ?agentes (escolha), ?agentes=tv, ?agentes=mesa (celular comanda) e ?agentes=ABCD.
import { useState } from 'react'
import AgentesCelular from './AgentesCelular.jsx'
import AgentesTv from './AgentesTv.jsx'
import { sair } from './comum.js'

const abrir = (v) => window.location.assign(`${import.meta.env.BASE_URL}?agentes=${v}`)

function Entrada() {
  const [codigo, setCodigo] = useState('')
  const grande = 'w-full rounded-2xl p-4 text-left'
  return (
    <main className="min-h-[100dvh] bg-canvas px-5 py-6 text-primary">
      <div className="mx-auto max-w-md">
        <button type="button" className="text-secondary" onClick={sair}>Voltar</button>
        <h1 className="mt-6 font-display text-5xl font-extrabold leading-none text-accent">Agentes Secretos</h1>
        <p className="mt-3 text-secondary">Dois times, 25 palavras. O chefe sabe quais são os agentes do time e só pode dar uma palavra e um número. 4 a 12 jogadores.</p>
        <button type="button" className={`${grande} mt-7 bg-accent text-black`} onClick={() => abrir('tv')}><b className="font-display text-2xl">Jogar na TV</b><span className="block text-sm">A TV mostra o tabuleiro. Cada um entra pelo celular.</span></button>
        <button type="button" className={`${grande} mt-3 bg-surface`} onClick={() => abrir('mesa')}><b className="font-display text-2xl">Só celulares</b><span className="block text-sm text-secondary">Este celular cria a mesa e você já joga junto.</span></button>
        <form className="mt-6 rounded-2xl bg-surface p-4" onSubmit={(e) => { e.preventDefault(); if (codigo.length === 4) abrir(codigo) }}>
          <label htmlFor="codigo-mesa" className="font-bold">Entrar numa mesa</label>
          <input id="codigo-mesa" className="mt-2 w-full rounded-xl bg-black/40 p-3 text-center text-2xl uppercase tracking-widest" value={codigo} placeholder="ABCD" onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))} />
          <button className="mt-3 w-full rounded-xl bg-white p-3 font-bold text-black disabled:opacity-40" disabled={codigo.length !== 4}>Entrar</button>
        </form>
      </div>
    </main>
  )
}

export default function AgentesApp({ valor }) {
  if (valor === 'tv') return <AgentesTv />
  if (valor === 'mesa') return <AgentesCelular codigo={null} />
  if (/^[A-Z]{4}$/.test(valor)) return <AgentesCelular codigo={valor} />
  return <Entrada />
}
