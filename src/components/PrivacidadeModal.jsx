import { useEffect, useRef } from 'react'

const ITENS = [
  ['O que guardamos', 'O apelido que você usa nas salas, o e-mail (só se criar conta) e, das partidas online que forem até o fim: qual jogo, quando, quantas pessoas jogaram, seus pontos e o identificador da sua conta. Guardamos também quantas vezes você ganhou, perdeu ou fez dupla com cada pessoa, com o apelido dela.'],
  ['Pra quê', 'Fazer as salas funcionarem, permitir que você entre na sua conta e mostrar seu histórico, suas estatísticas e o ranking. No ranking, o apelido, os pontos, as vitórias e as partidas de quem tem conta aparecem para os outros jogadores.'],
  ['Quem opera', 'Os dados ficam no Supabase, que atua como operador. Os e-mails de confirmação e de senha passam pelo nosso provedor de envio.'],
  ['Por quanto tempo', 'Salas paradas são apagadas após 2 dias. Histórico sem conta, após 30 dias. Com conta, até você excluir.'],
  ['Ranking público', 'Quem tem conta aparece no ranking geral com apelido e pontos, visíveis para quem usa o app, mesmo sem conta.'],
  ['Como excluir', 'Pelo próprio app, em “Minha conta”, na opção “Excluir conta”, ou pedindo pelo e-mail de contato.'],
  ['Idade', 'É preciso ter 13 anos ou mais. Os modos adultos são só para maiores de 18.'],
  ['Anúncios', 'Hoje não há nenhum anúncio ativo.'],
]

export default function PrivacidadeModal({ onClose }) {
  const ref = useRef(null)

  // <dialog> nativo já prende o foco, fecha no Esc e devolve o foco pra quem abriu
  useEffect(() => {
    const dialogo = ref.current
    if (!dialogo.open) dialogo.showModal()
    // foco no título: sem isso o foco cai no link do fim e o modal abre rolado
    dialogo.querySelector('h2').focus()
    dialogo.scrollTop = 0
    return () => dialogo.close()
  }, [])

  return (
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); onClose() }} aria-labelledby="privacidade-titulo" className="m-auto w-[calc(100%-2.5rem)] max-w-md rounded-2xl border border-border-strong bg-surface p-5 text-left text-primary backdrop:bg-black/80">
      <h2 id="privacidade-titulo" tabIndex={-1} className="outline-none text-lg font-bold tracking-tight">Privacidade</h2>
      <dl className="mt-4 space-y-3">
        {ITENS.map(([titulo, texto]) => (
          <div key={titulo}>
            <dt className="text-sm font-medium">{titulo}</dt>
            <dd className="mt-0.5 text-sm leading-relaxed text-secondary">{texto}</dd>
          </div>
        ))}
        <div>
          <dt className="text-sm font-medium">Contato</dt>
          <dd className="mt-0.5 text-sm text-secondary"><a href="mailto:contato@cerne.dev.br" className="underline underline-offset-4">contato@cerne.dev.br</a></dd>
        </div>
      </dl>
      <button type="button" onClick={onClose} className="mt-5 w-full rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-black">Fechar</button>
    </dialog>
  )
}
