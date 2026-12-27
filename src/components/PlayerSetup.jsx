import { useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { ArrowLeft, Pencil, Play, Plus, User, X } from 'lucide-react'
import Cabecalho from './core/Cabecalho.jsx'
import { ACAO, Bloco, TelaColunas } from './core/Tela.jsx'
import {
  MAX_NOME,
  adicionar,
  aplicarTurma,
  confirmar,
  criarLinhas,
  remover,
  temPlaceholder,
} from './setup/jogadores.js'

const CHAVE_GRUPO = 'jogo-role:ultimo-grupo'

function lerUltimoGrupo() {
  try {
    const lista = JSON.parse(localStorage.getItem(CHAVE_GRUPO) ?? '[]')
    return Array.isArray(lista) ? lista.filter((n) => typeof n === 'string').slice(0, 20) : []
  } catch {
    return []
  }
}

function salvarUltimoGrupo(players) {
  try {
    localStorage.setItem(CHAVE_GRUPO, JSON.stringify(players))
  } catch {
    // sem localStorage: só não lembra da turma
  }
}

// Sem isso o blur do input confirma antes do clique, o layout muda e o toque se perde
const manterFoco = (e) => e.preventDefault()

export default function PlayerSetup({ capa, foco, gameName, minPlayers, maxPlayers, onBack, onStart, onAccount, onTv }) {
  const [linhas, setLinhas] = useState(() => criarLinhas(minPlayers))
  const [edicao, setEdicao] = useState(null)
  const [erro, setErro] = useState('')
  const [ultimoGrupo] = useState(lerUltimoGrupo)
  // A ref muda na hora: um blur atrasado (depois de Enter/Esc) não confirma de novo
  const edicaoRef = useRef(null)

  function mudarEdicao(nova) {
    edicaoRef.current = nova
    setEdicao(nova)
  }

  function encerrarEdicao() {
    mudarEdicao(null)
    setErro('')
  }

  // Devolve a lista já com a edição aplicada, ou null se o nome não puder ser salvo
  function resolverEdicao(base = linhas) {
    const atual = edicaoRef.current
    if (!atual) return base
    const resultado = confirmar(base, atual.id, atual.texto)
    if (resultado.erro) {
      setErro(resultado.erro)
      return null
    }
    setLinhas(resultado.linhas)
    encerrarEdicao()
    return resultado.linhas
  }

  function editar(linha) {
    if (!resolverEdicao()) return
    mudarEdicao({ id: linha.id, texto: linha.placeholder ? '' : linha.nome })
  }

  function adicionarJogador() {
    const lista = resolverEdicao()
    if (lista) setLinhas(adicionar(lista, maxPlayers))
  }

  function removerJogador(id) {
    if (edicaoRef.current?.id === id) encerrarEdicao()
    // Remove antes de validar: tirar a outra linha pode resolver o nome repetido
    const lista = remover(linhas, id, minPlayers)
    setLinhas(lista)
    resolverEdicao(lista)
  }

  function usarUltimoGrupo() {
    setLinhas(aplicarTurma(ultimoGrupo, minPlayers, maxPlayers))
  }

  function comecar() {
    const lista = resolverEdicao()
    if (!lista) return
    const nomes = lista.map((l) => l.nome)
    if (!temPlaceholder(lista)) salvarUltimoGrupo(nomes)
    onStart(nomes)
  }

  const mostrarTurma = !edicao && ultimoGrupo.length > 0 && linhas.every((l) => l.placeholder)
  const podeAdicionar = !maxPlayers || linhas.length < maxPlayers

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Cabecalho onAccount={onAccount} onTv={onTv} />

      <div className="flex flex-1 flex-col px-5 py-5 lg:py-8">
        <TelaColunas>
          <div className="mx-auto w-full max-w-sm flex-1 lg:contents">
            <Bloco area="esq1">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onBack}
                  aria-label="Voltar"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] bg-[#23182C]"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <h1 className="min-w-0 font-display text-2xl font-extrabold leading-tight">{gameName}</h1>
              </div>

              <div className="mt-4 aspect-[2.4] overflow-hidden rounded-[14px] bg-[#211629]">
                {capa && (
                  <img
                    src={capa}
                    alt=""
                    className="h-full w-full scale-[1.03] object-cover"
                    style={{ objectPosition: foco }}
                  />
                )}
              </div>
            </Bloco>

            <Bloco area="dir1" className="lg:pb-24">
              <h2 className="mt-5 font-display text-[22px] font-extrabold leading-tight lg:mt-0">Quem vai jogar?</h2>

              {mostrarTurma && (
                <button
                  type="button"
                  onMouseDown={manterFoco}
                  onClick={usarUltimoGrupo}
                  className="mt-3 w-full rounded-xl border border-dashed border-border-strong px-4 py-3 text-left text-xs text-secondary"
                >
                  ↺ Usar a mesma turma da última vez: <span className="text-primary">{ultimoGrupo.join(', ')}</span>
                </button>
              )}

              <ul className="mt-3 flex flex-col gap-[10px] lg:grid lg:grid-cols-2">
                <AnimatePresence initial={false}>
                  {linhas.map((linha) => (
                    <motion.li
                      key={linha.id}
                      initial={{ opacity: 0, x: -8, height: 0 }}
                      animate={{ opacity: 1, x: 0, height: 'auto' }}
                      exit={{ opacity: 0, x: 8, height: 0 }}
                      transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                    >
                      <div className="flex h-12 items-center rounded-[10px] border border-[rgba(167,64,245,.35)] bg-[#1E1625] focus-within:border-purple">
                        {edicao?.id === linha.id ? (
                          <div className="flex h-full min-w-0 flex-1 items-center gap-3 px-4">
                            <User className="h-5 w-5 shrink-0 text-muted" />
                            <input
                              autoFocus
                              value={edicao.texto}
                              maxLength={MAX_NOME}
                              placeholder={linha.nome}
                              aria-label={`Nome de ${linha.nome}`}
                              onChange={(e) => {
                                mudarEdicao({ id: linha.id, texto: e.target.value })
                                setErro('')
                              }}
                              onBlur={() => {
                                if (edicaoRef.current?.id === linha.id) resolverEdicao()
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') resolverEdicao()
                                if (e.key === 'Escape') encerrarEdicao()
                              }}
                              className="h-full min-w-0 flex-1 bg-transparent text-base outline-none"
                            />
                          </div>
                        ) : (
                          <button
                            type="button"
                            onMouseDown={manterFoco}
                            onClick={() => editar(linha)}
                            aria-label={`Editar nome de ${linha.nome}`}
                            className="flex h-full min-w-0 flex-1 items-center gap-3 px-4 text-left"
                          >
                            <User className="h-5 w-5 shrink-0 text-muted" />
                            <span className="min-w-0 flex-1 truncate text-base leading-tight">{linha.nome}</span>
                            <Pencil className="h-4 w-4 shrink-0 text-muted" />
                          </button>
                        )}
                        {linhas.length > minPlayers && (
                          <button
                            type="button"
                            onMouseDown={manterFoco}
                            onClick={() => removerJogador(linha.id)}
                            aria-label={`Remover ${linha.nome}`}
                            className="flex h-full w-11 shrink-0 items-center justify-center text-muted"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>

              {erro && (
                <p role="alert" className="mt-2 text-xs text-danger">
                  {erro}
                </p>
              )}

              {podeAdicionar && (
                <button
                  type="button"
                  onMouseDown={manterFoco}
                  onClick={adicionarJogador}
                  className="mt-[10px] flex h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-purple font-display text-base font-extrabold leading-none"
                >
                  <Plus className="h-5 w-5" /> Adicionar jogador
                </button>
              )}
            </Bloco>
          </div>

          <div className={`mx-auto w-full max-w-sm pt-6 ${ACAO}`}>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onMouseDown={manterFoco}
              onClick={comecar}
              className="flex h-[54px] w-full items-center justify-center gap-2 rounded-[14px] bg-lime font-display text-xl font-extrabold leading-none text-[#0A0A0D]"
            >
              <Play className="h-5 w-5 fill-current" /> Começar jogo
            </motion.button>
          </div>
        </TelaColunas>
      </div>
    </div>
  )
}
