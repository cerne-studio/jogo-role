import { useState } from 'react'

const sair = () => window.location.assign(import.meta.env.BASE_URL)
export default function PartyEntrada() {
  const [codigo, setCodigo] = useState('')
  const abrir = valor => window.location.assign(`${import.meta.env.BASE_URL}?party=${valor}`)
  return <main className="min-h-[100dvh] bg-[#101014] px-6 py-10 text-white"><div className="mx-auto max-w-md">
    <button type="button" onClick={sair}>Voltar</button>
    <h1 className="mt-8 text-4xl font-black">Festa no tabuleiro</h1>
    <p className="mt-3 text-white/70">A TV conduz a partida. Cada pessoa entra pelo próprio celular.</p>
    <button type="button" className="mt-8 w-full rounded-xl bg-amber-300 p-4 font-bold text-black" onClick={() => abrir('tv')}>Esta é a TV</button>
    <form className="mt-4 rounded-xl bg-white/10 p-4" onSubmit={e => { e.preventDefault(); if (codigo.length === 4) abrir(codigo) }}>
      <label htmlFor="party-code">Código da TV</label>
      <input id="party-code" className="mt-2 w-full rounded bg-black/40 p-3 text-center uppercase" value={codigo} onChange={e => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))} placeholder="ABCD" />
      <button className="mt-3 w-full rounded bg-white p-3 font-bold text-black" disabled={codigo.length !== 4}>Entrar pelo celular</button>
    </form>
  </div></main>
}
