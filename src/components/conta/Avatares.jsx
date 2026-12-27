import { useState } from 'react'
import { Lock, Pencil } from 'lucide-react'

const imagens = import.meta.glob('../../assets/avatares/*.webp', { eager: true, import: 'default' })
const img = (id) => imagens[`../../assets/avatares/${id}.webp`]

const GRUPOS = [
  { nome: 'Iniciais', cor: '#C9FA30', itens: [['gamer', 'Gamer', 0], ['black', 'Black power', 0], ['mecha', 'Mecha rosa', 0], ['bone', 'Boné', 0]] },
  { nome: 'Raros', cor: '#2FC6F6', itens: [['espiao', 'Espião', 15], ['ovelha', 'Ovelha', 25], ['mimico', 'Mímico', 40], ['astronauta', 'Astronauta', 60]] },
  { nome: 'Épicos', cor: '#A740F5', itens: [['ninja', 'Ninja', 80], ['bruxa', 'Bruxa', 100], ['robo', 'Robô', 150], ['raposa', 'Raposa', 200]] },
  { nome: 'Lendários', cor: '#FFC531', itens: [['dragao', 'Dragão', 250], ['rainha', 'Rainha', 350], ['fenix', 'Fênix', 500], ['lenda', 'Lenda do Rolê', 750]] },
]
const TODOS = GRUPOS.flatMap(({ cor, itens }) => itens.map(([id, nome, pts]) => ({ id, nome, pts, cor })))

const CHAVE = 'role:avatar'
const lerSalvo = () => { try { return localStorage.getItem(CHAVE) } catch { return null } }

// pontos undefined = ranking ainda não carregou: mostra o salvo, sem destravar nada novo
export function useAvatar(pontos) {
  const [salvo, setSalvo] = useState(lerSalvo)
  const escolhido = TODOS.find((a) => a.id === salvo)
  const avatar = escolhido && (pontos === undefined || escolhido.pts <= pontos) ? escolhido : TODOS[0]
  const escolher = (id) => {
    setSalvo(id)
    try { localStorage.setItem(CHAVE, id) } catch { /* sem armazenamento: vale até sair da tela */ }
  }
  return [avatar, escolher]
}

export function BotaoAvatar({ avatar, aberto, onClick }) {
  return (
    <button type="button" onClick={onClick} aria-expanded={aberto} aria-controls="avatares" aria-label={`Trocar avatar (atual: ${avatar.nome})`} className="relative shrink-0 rounded-full">
      <img src={img(avatar.id)} alt="" className="h-20 w-20 rounded-full border-4 object-cover" style={{ borderColor: avatar.cor }} />
      <span aria-hidden="true" className="absolute -bottom-1 -right-1 grid h-7 w-7 place-items-center rounded-full bg-lime text-black"><Pencil size={14} /></span>
    </button>
  )
}

export function GradeAvatares({ atual, pontos, onEscolher }) {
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
