// Rotas do Mar de Mentiras: ?mentira (escolha), ?mentira=tv, ?mentira=mesa (celular comanda) e ?mentira=ABCD.
import { lazy, Suspense, useState } from 'react'
import MentiraCelular from './MentiraCelular.jsx'
import { sair } from './comum.js'

const MentiraTv = lazy(() => import('./MentiraTv.jsx'))
const abrir = (v) => window.location.assign(`${import.meta.env.BASE_URL}?mentira=${v}`)

function Entrada() {
  const [codigo, setCodigo] = useState('')
  const grande = 'w-full rounded-2xl p-4 text-left'
  return (
    <main className="min-h-[100dvh] bg-canvas px-5 py-6 text-primary">
      <div className="mx-auto max-w-md">
        <button type="button" className="text-secondary" onClick={sair}>Voltar</button>
        <h1 className="mt-6 font-display text-5xl font-extrabold leading-none text-[#ffc933]">Mar de Mentiras</h1>
        <p className="mt-3 text-secondary">Blefe no porão do navio. Jogue as cartas viradas, jure que são da mesa e duvide dos outros. Quem for pego puxa o gatilho. 2 a 8 jogadores.</p>
        <button type="button" className={`${grande} mt-7 bg-accent text-black`} onClick={() => abrir('tv')}><b className="font-display text-2xl">Jogar na TV</b><span className="block text-sm">Abra no computador ligado na TV. Cada um entra pelo celular.</span></button>
        <button type="button" className={`${grande} mt-3 bg-surface`} onClick={() => abrir('mesa')}><b className="font-display text-2xl">Só celulares</b><span className="block text-sm text-secondary">Este celular cria a mesa e você já joga junto.</span></button>
        <form className="mt-6 rounded-2xl bg-surface p-4" onSubmit={(e) => { e.preventDefault(); if (codigo.length === 4) abrir(codigo) }}>
          <label htmlFor="codigo-mesa" className="font-bold">Entrar numa mesa</label>
          <input id="codigo-mesa" className="mt-2 w-full rounded-xl bg-black/40 p-3 text-center text-2xl uppercase tracking-widest" value={codigo} placeholder="ABCD" onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))} />
          <button className="mt-3 w-full rounded-xl bg-white p-3 font-bold text-black disabled:opacity-40" disabled={codigo.length !== 4}>Entrar</button>
        </form>
        <details className="mt-6 text-sm text-secondary">
          <summary className="font-bold">Como joga</summary>
          <p className="mt-2">Cada um recebe 5 cartas (valete, dama, rei, ás e coringas). A mesa anuncia um valor, por exemplo Reis. Na sua vez, jogue de 1 a 3 cartas viradas dizendo que são Reis, ou aperte DUVIDO para abrir a jogada de quem veio antes. Coringa vale qualquer coisa. Quem mentiu, ou duvidou errado, puxa o gatilho: 1 bala em 6 câmaras, e o tambor não volta. O último de pé vence.</p>
        </details>
      </div>
    </main>
  )
}

export default function MentiraApp({ valor }) {
  if (valor === 'tv') return <Suspense fallback={<main className="min-h-[100dvh] bg-canvas p-6 text-primary">Içando as velas…</main>}><MentiraTv /></Suspense>
  if (valor === 'mesa') return <MentiraCelular codigo={null} />
  if (/^[A-Z]{4}$/.test(valor)) return <MentiraCelular codigo={valor} />
  return <Entrada />
}
