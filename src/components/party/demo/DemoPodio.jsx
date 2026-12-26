import { useEffect, useState } from 'react'
import { ELENCO } from '../cena/personagens/elenco.js'
import { classificar } from '../motor/ranking.js'
import Final from '../tela/Final.jsx'

const BONUS = [['casas', 41], ['perdidas', 23], ['itens', 4], ['vices', 3]]
const EMPATES = { topo: [4, 4, 2, 1], meio: [5, 3, 3, 1], fim: [5, 3, 1, 1], tres: [4, 4, 4, 1], todos: [3, 3, 3, 3] }

// ?party=demo&jogo=podio · jogadores=2..8, empate=topo|meio|fim|tres|todos, revelar=1 (mostra a contagem dos bônus antes)
export default function DemoPodio() {
  const [{ estado, assentos, revelar }] = useState(() => {
    const busca = new URLSearchParams(window.location.search), n = Math.min(8, Math.max(2, Number(busca.get('jogadores')) || 4))
    const ordem = Array.from({ length: n }, (_, i) => `j${i + 1}`), empate = EMPATES[busca.get('empate')], totais = empate ?? [3, 5, 2, 1, 4, 2, 1, 1]
    const bonus = BONUS.map(([categoria, valor], i) => ({ categoria, valor, vencedores: i === 1 ? ordem.slice(0, 2) : [ordem[i % n]] }))
    const jogadores = Object.fromEntries(ordem.map((id, i) => {
      const trofeusBonus = bonus.filter(b => b.vencedores.includes(id)).length
      return [id, { trofeus: Math.max(0, (totais[i] ?? 1) - trofeusBonus), trofeusBonus, moedas: empate ? 12 : 18 - i * 2, stats: { minigames: 2 } }]
    }))
    const estado = { ordem, jogadores, fase: 'fim' }, ranking = classificar(estado)
    estado.resultadoFinal = { bonus, ranking, vencedores: ranking.filter(l => l.posicao === 1).map(l => l.jogador) }
    return { estado, revelar: busca.get('revelar') === '1', assentos: Object.fromEntries(ordem.map((id, i) => [id, { nome: ELENCO[i].nome, controle: 'humano', presente: true }])) }
  })
  const bonus = estado.resultadoFinal.bonus, [passo, setPasso] = useState(revelar ? 0 : bonus.length + 1)
  useEffect(() => {
    if (passo > bonus.length) return undefined
    const timer = setTimeout(() => setPasso(passo + 1), passo ? 4000 : 1500)
    return () => clearTimeout(timer)
  }, [passo, bonus.length])
  return <main className="fixed inset-0 overflow-hidden bg-[#2f7f8c]">
    <Final estado={estado} assentos={assentos} revelados={bonus.slice(0, passo)} completo={passo > bonus.length} aoJogarDeNovo={() => window.location.reload()} />
  </main>
}
