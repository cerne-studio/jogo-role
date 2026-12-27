import { useEffect, useRef, useState } from 'react'
import { Lock, Pencil } from 'lucide-react'
import { GRUPOS, TODOS, lerSalvo, salvarAvatar } from '../../lib/avatares.js'
import { definirAvatar, migracaoHistoricoAusente } from '../../lib/conta.js'

const imagens = import.meta.glob('../../assets/avatares/*.webp', { eager: true, import: 'default' })
export const img = (id) => imagens[`../../assets/avatares/${id}.webp`]

// pontos undefined = ranking ainda não carregou: mostra o salvo, sem destravar nada novo.
// servidor = avatar gravado na conta (o que aparece no ranking); vale mais que o do aparelho.
export function useAvatar(pontos, servidor, userId) {
  const [local, setLocal] = useState(() => lerSalvo(userId))
  const [escolha, setEscolha] = useState(null)
  const [erro, setErro] = useState('')
  const fila = useRef(Promise.resolve())
  const ultima = useRef(null)
  const confirmada = useRef(null)
  useEffect(() => {
    const salvo = lerSalvo(userId)
    setLocal(salvo)
    setEscolha(null)
    confirmada.current = TODOS.find((avatar) => avatar.id === servidor)?.id ?? salvo ?? TODOS[0].id
  }, [servidor, userId])
  const id = escolha ?? servidor ?? local
  const escolhido = TODOS.find((a) => a.id === id)
  const avatar = escolhido && (pontos === undefined || escolhido.pts <= pontos) ? escolhido : TODOS[0]
  if (!confirmada.current) confirmada.current = avatar.id
  const guardar = (valor) => salvarAvatar(userId, valor)
  const escolher = (novo) => {
    ultima.current = novo
    setErro('')
    setEscolha(novo)
    guardar(novo)
    fila.current = fila.current.then(() => definirAvatar(novo, pontos, userId)).then(() => {
      confirmada.current = novo
    }).catch((e) => {
      // banco sem a função: a escolha fica só no aparelho
      if (ultima.current !== novo || migracaoHistoricoAusente(e)) return
      setEscolha(confirmada.current)
      guardar(confirmada.current)
      setErro('Não deu para salvar o avatar no ranking.')
    })
  }
  return [avatar, escolher, erro]
}

export function BotaoAvatar({ avatar, aberto, onClick }) {
  return (
    <button type="button" onClick={onClick} aria-expanded={aberto} aria-controls="avatares" aria-label={`Trocar avatar (atual: ${avatar.nome})`} className="relative shrink-0 rounded-full">
      <img src={img(avatar.id)} alt="" className="h-20 w-20 rounded-full border-4 object-cover" style={{ borderColor: avatar.cor }} />
      <span aria-hidden="true" className="absolute -bottom-1 -right-1 grid h-7 w-7 place-items-center rounded-full bg-lime text-black"><Pencil size={14} /></span>
    </button>
  )
}

export function GradeAvatares({ atual, pontos, erro, onEscolher }) {
  const liberado = (a) => a.pts <= (pontos ?? 0)
  const total = TODOS.filter(liberado).length
  const proximo = TODOS.find((a) => !liberado(a))

  return (
    <div id="avatares" className="mt-5 rounded-2xl bg-canvas/85 p-3">
      <p className="text-sm text-secondary" role="status">
        {pontos === undefined
          ? 'Sem seus pontos agora: só os iniciais podem ser escolhidos.'
          : proximo
            ? `${total} de ${TODOS.length} liberados. Faltam ${proximo.pts - pontos} pts para ${proximo.nome}.`
            : 'Todos os avatares liberados.'}
      </p>
      {erro && <p className="mt-2 text-sm text-danger" role="alert">{erro}</p>}
      {GRUPOS.map((grupo) => (
        <fieldset key={grupo.nome} className="mt-4">
          <legend className="font-display text-lg font-extrabold uppercase" style={{ color: grupo.cor }}>{grupo.nome}</legend>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {TODOS.filter((a) => a.cor === grupo.cor).map((a) => {
              const aberto = liberado(a)
              return (
                <button
                  key={a.id}
                  type="button"
                  disabled={!aberto}
                  aria-pressed={a.id === atual}
                  aria-label={aberto ? a.nome : `${a.nome}, bloqueado, libera com ${a.pts} pts`}
                  onClick={() => onEscolher(a.id)}
                  className="flex flex-col items-center gap-1 rounded-xl py-1.5 aria-pressed:bg-white/10"
                >
                  <span className="relative block w-full max-w-16">
                    <img
                      src={img(a.id)}
                      alt=""
                      className={`aspect-square w-full rounded-full border-[3px] object-cover ${aberto ? '' : 'opacity-35 grayscale'}`}
                      style={{ borderColor: a.cor }}
                    />
                    {!aberto && <Lock size={20} aria-hidden="true" className="absolute inset-0 m-auto text-primary" />}
                  </span>
                  <span className="text-xs font-semibold text-secondary">
                    {a.id === atual ? 'Em uso' : aberto ? 'Liberado' : `${a.pts} pts`}
                  </span>
                </button>
              )
            })}
          </div>
        </fieldset>
      ))}
    </div>
  )
}
