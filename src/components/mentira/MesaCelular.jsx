// A mesa vista de cima no celular: todo mundo sentado em volta e as cartas voando até o meio.
// Você sempre fica embaixo, então as suas saem da sua mão e viram no caminho.
import { MotionConfig, motion } from 'motion/react'
import Retrato from './Retrato.jsx'
import { nomeDe } from './comum.js'
import { rotuloDaCarta } from './cena/cartas.js'

const RX = 132, RY = 132
const mola = { type: 'spring', stiffness: 130, damping: 18 }

// Com `voo`, a carta sobe, cresce, para um instante no ar, vira e bate na mesa.
function Carta({ frente, verso, de, ate, atraso = 0, largura = 40, voo = false }) {
  const face = 'absolute inset-0 h-full w-full rounded-md shadow-lg [backface-visibility:hidden]'
  const alvo = voo
    ? {
        x: [de.x, de.x * 0.35 + ate.x * 0.65, ate.x, ate.x],
        y: [de.y, de.y * 0.3 - 70, ate.y, ate.y],
        scale: [de.scale, 2.1, 0.88, 1],
        rotate: [de.rotate, -8, ate.rotate, ate.rotate],
        rotateY: [de.rotateY, de.rotateY, ate.rotateY, ate.rotateY],
      }
    : ate
  const tempo = voo ? { duration: 1.25, delay: atraso, times: [0, 0.48, 0.86, 1], ease: ['easeOut', 'easeIn', 'easeOut'] } : { ...mola, delay: atraso, rotateY: { duration: 0.55, delay: atraso + 0.1 } }
  return (
    <motion.div className="absolute left-1/2 top-1/2 [transform-style:preserve-3d]" style={{ width: largura, height: largura * 1.4, marginLeft: -largura / 2, marginTop: -largura * 0.7, zIndex: voo ? 30 : undefined }}
      initial={de} animate={alvo} transition={tempo}>
      <img src={frente} alt="" className={face} />
      <img src={verso} alt="" className={`${face} [transform:rotateY(180deg)]`} />
    </motion.div>
  )
}

export default function MesaCelular({ visao, eu, minhas, veredito, imagem }) {
  const jogo = visao.jogo
  const n = jogo.jogadores.length
  const inicio = Math.max(0, jogo.jogadores.findIndex((j) => j.id === eu))
  const lugar = (id) => {
    const a = Math.PI / 2 + (2 * Math.PI * (jogo.jogadores.findIndex((j) => j.id === id) - inicio)) / n
    return { x: Math.cos(a) * RX, y: Math.sin(a) * RY }
  }
  const aberta = jogo.duvida && ['revelando', 'mirando', 'disparo'].includes(jogo.fase)
  const quantas = jogo.ultima?.quantas ?? 0
  // com as cartas abertas, as da última jogada saem da pilha e vão para o centro
  const naPilha = Math.max(0, jogo.pilha - (aberta ? jogo.duvida.cartas.length : 0))
  const verso = imagem(null)

  return (
    // o voo é o próprio jogo acontecendo, então vale mesmo com "reduzir animações" ligado no aparelho
    <MotionConfig reducedMotion="never">
    <div className="relative mx-auto h-[350px] w-full max-w-[343px] [perspective:900px]" aria-label="Mesa">
      <div className="absolute left-1/2 top-1/2 h-[254px] w-[258px] -translate-x-1/2 -translate-y-1/2 rounded-[50%] border-[10px] border-[#5a3418] bg-[radial-gradient(circle,#a9672f,#6d3d1a)] shadow-[0_14px_30px_rgba(0,0,0,.6),inset_0_0_30px_rgba(0,0,0,.45)]" />

      {Array.from({ length: naPilha }, (_, i) => {
        const nova = !aberta && jogo.ultima && i >= jogo.pilha - quantas
        const k = i - (jogo.pilha - quantas)
        const meu = nova && jogo.ultima.de === eu
        const origem = nova && (meu ? { x: (k - (quantas - 1) / 2) * 66, y: 285, scale: 1.75, rotateY: 0, rotate: 0 } : { ...lugar(jogo.ultima.de), scale: 0.7, rotateY: 180, rotate: -90 })
        const destino = { x: ((i * 37) % 31) - 15, y: ((i * 53) % 23) - 11, scale: 1, rotate: ((i * 47) % 50) - 25, rotateY: meu ? 180 : nova ? 540 : 180 }
        return <Carta key={`${jogo.rodada}-${i}`} voo={!!origem} verso={verso} frente={meu && minhas[k] ? imagem(minhas[k]) : verso} de={origem || destino} ate={destino} atraso={nova ? k * 0.22 : 0} />
      })}

      {/* o baque: um anel abre na mesa quando a carta chega */}
      {!aberta && jogo.ultima && jogo.pilha > 0 && (
        <motion.span key={`baque-${jogo.rodada}-${jogo.pilha}`} className="pointer-events-none absolute left-1/2 top-1/2 -ml-8 -mt-8 h-16 w-16 rounded-full border-4 border-[#ffe3a8]" initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: [0.3, 2.4], opacity: [0.9, 0] }} transition={{ duration: 0.45, delay: 1.05 }} />
      )}

      {aberta && jogo.duvida.cartas.map((c, i) => {
        const x = (i - (jogo.duvida.cartas.length - 1) / 2) * 72
        const certa = c === jogo.mesa || c === '*'
        return (
          <div key={`${jogo.rodada}-aberta-${i}`} className="absolute inset-0 z-10">
            <Carta largura={64} verso={verso} frente={veredito ? imagem(c) : verso} de={{ x: 0, y: 0, scale: 0.6, rotateY: 180 }} ate={{ x, y: 0, scale: 1, rotateY: veredito ? 0 : 180 }} atraso={i * 0.18} />
            {veredito && <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }} className={`absolute top-[calc(50%+52px)] -translate-x-1/2 rounded-full px-2 text-xs font-black ${certa ? 'bg-success text-black' : 'bg-danger text-white'}`} style={{ left: `calc(50% + ${x}px)` }} aria-label={rotuloDaCarta(c)}>{certa ? '✓' : '✕'}</motion.span>}
          </div>
        )
      })}

      {jogo.jogadores.map((j) => {
        const { x, y } = lugar(j.id)
        const vez = jogo.fase === 'jogando' && jogo.vez === j.id
        return (
          <div key={j.id} className={`absolute z-20 flex w-[76px] -translate-x-1/2 -translate-y-1/2 flex-col items-center ${j.vivo ? '' : 'opacity-40'}`} style={{ left: `calc(50% + ${x}px)`, top: `calc(50% + ${y}px)` }}>
            <motion.span animate={vez ? { scale: [1, 1.18, 1] } : { scale: 1 }} transition={vez ? { duration: 1.1, repeat: Infinity } : undefined} className="relative">
              <Retrato bicho={j.bicho} className={`h-12 w-12 ${vez ? 'outline outline-4 outline-offset-4 outline-accent' : ''} ${j.vivo ? '' : 'grayscale'}`} />
              <span className="absolute -bottom-1 -right-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-[11px] font-black text-black" aria-label={j.vivo ? `${j.cartas} cartas` : 'fora'}>{j.vivo ? j.cartas : '✕'}</span>
            </motion.span>
            <span className="mt-0.5 max-w-full truncate rounded-full bg-black/80 px-2 text-[11px] font-bold">{j.id === eu ? 'Você' : nomeDe(visao, j.id)}</span>
            <span className="text-[9px] leading-none text-[#ffc933]" aria-label={`${j.disparos} de 6 gatilhos puxados`}>{'●'.repeat(6 - j.disparos)}<span className="text-white/30">{'●'.repeat(j.disparos)}</span></span>
          </div>
        )
      })}
    </div>
    </MotionConfig>
  )
}
