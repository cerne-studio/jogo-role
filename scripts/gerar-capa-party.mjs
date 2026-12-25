// Gera a capa do Brasil Party no mesmo estilo das outras (fundo facetado de uma cor só, formas chapadas,
// faíscas amarelas), 768x512 .webp em src/assets/role/.
// Precisa do sharp só pra rodar: npm i --no-save sharp && node scripts/gerar-capa-party.mjs
import sharp from 'sharp'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const W = 768
const H = 512
const saida = join(dirname(fileURLToPath(import.meta.url)), '../src/assets/role/capa-party.webp')

function rng(seed) {
  let s = seed >>> 0
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296
}

// Mesmo fundo das capas do HINT e do Respostas: grade sacudida, dois triângulos por célula.
function fundo({ hue, sat, lMin, lMax, foco, seed }) {
  const r = rng(seed)
  const cols = 7
  const rows = 5
  const cw = W / (cols - 2)
  const ch = H / (rows - 2)
  const pts = []
  for (let j = 0; j <= rows; j++) {
    pts[j] = []
    for (let i = 0; i <= cols; i++) pts[j][i] = [(i - 1) * cw + (r() - 0.5) * cw * 0.8, (j - 1) * ch + (r() - 0.5) * ch * 0.8]
  }
  let out = ''
  const tri = (a, b, c) => {
    const d = Math.hypot((a[0] + b[0] + c[0]) / 3 / W - foco[0], ((a[1] + b[1] + c[1]) / 3 / H - foco[1]) * 0.8)
    const luz = Math.max(0, 1 - d * 1.35)
    const l = lMin + (lMax - lMin) * (0.25 + 0.75 * luz) * (0.55 + r() * 0.6)
    const cor = `hsl(${hue + (r() - 0.5) * 8},${sat}%,${Math.min(l, lMax + 6).toFixed(1)}%)`
    out += `<polygon points="${a} ${b} ${c}" fill="${cor}" stroke="${cor}" stroke-width="1.2" stroke-linejoin="round"/>`
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const [a, b, c, d] = [pts[j][i], pts[j][i + 1], pts[j + 1][i + 1], pts[j + 1][i]]
      if (r() < 0.5) {
        tri(a, b, c)
        tri(a, c, d)
      } else {
        tri(a, b, d)
        tri(b, c, d)
      }
    }
  }
  return out
}

const rad = (g) => (g * Math.PI) / 180
const faisca = (x, y, ang, len = 30) =>
  `<line x1="${x}" y1="${y}" x2="${x + Math.cos(rad(ang)) * len}" y2="${y + Math.sin(rad(ang)) * len}" stroke="#ffba38" stroke-width="10" stroke-linecap="round"/>`
const estrela = (x, y, s, cor) =>
  `<path d="M${x} ${y - s} Q${x + s * 0.16} ${y - s * 0.16} ${x + s} ${y} Q${x + s * 0.16} ${y + s * 0.16} ${x} ${y + s} Q${x - s * 0.16} ${y + s * 0.16} ${x - s} ${y} Q${x - s * 0.16} ${y - s * 0.16} ${x} ${y - s}Z" fill="${cor}"/>`

// traço grosso arredondado: braços e pernas
const membro = (d, cor, l = 17) => `<path d="${d}" fill="none" stroke="${cor}" stroke-width="${l}" stroke-linecap="round" stroke-linejoin="round"/>`

const rosto = (pele) => `
  <circle r="47" fill="${pele}"/><circle r="47" fill="url(#brilho)"/>
  <ellipse cx="-17" cy="0" rx="7" ry="10" fill="#14121c"/><ellipse cx="17" cy="0" rx="7" ry="10" fill="#14121c"/>
  <circle cx="-15" cy="-4" r="2.8" fill="#fff"/><circle cx="19" cy="-4" r="2.8" fill="#fff"/>
  <path d="M-17 17 Q0 40 17 17Z" fill="#5a1420"/><path d="M-9 26 Q0 33 9 26 Q0 22 -9 26Z" fill="#ff7b7b"/>`

// personagem cabeçudo; (x, y) é o centro da cabeça
function boneco(x, y, { pele, atras = '', cabelo, roupa, pernas, bracos, inclina = 0 }) {
  return `<g transform="translate(${x} ${y}) rotate(${inclina})">
    ${atras}${pernas}${bracos}${roupa}${rosto(pele)}${cabelo}
  </g>`
}

const pernasDe = (pele, calcao, tenis) => `
  ${membro('M-15 98 L-22 140', pele)}${membro('M15 98 L22 140', pele)}
  <ellipse cx="-27" cy="147" rx="18" ry="10" fill="${tenis}"/><ellipse cx="27" cy="147" rx="18" ry="10" fill="${tenis}"/>
  <path d="M-30 88 L30 88 L34 114 L6 114 L0 102 L-6 114 L-34 114Z" fill="${calcao}"/>`
const camisa = (cor) => `<path d="M-30 40 Q0 32 30 40 L34 94 Q0 102 -34 94Z" fill="${cor}"/><path d="M-30 40 Q0 32 30 40 L34 94 Q0 102 -34 94Z" fill="url(#brilho)"/>`
const bracosDe = (pele, manga, esq, dir) => `
  ${membro(esq, pele, 15)}${membro(dir, pele, 15)}
  ${membro('M-24 52 L-36 56', manga, 22)}${membro('M24 52 L36 56', manga, 22)}`

const jogador = boneco(226, 232, {
  pele: '#c98a5b',
  inclina: -5,
  pernas: pernasDe('#c98a5b', '#1f4fd6', '#14121c'),
  bracos: bracosDe('#c98a5b', '#ffd21f', 'M-34 56 L-60 30 L-62 2', 'M34 56 L58 76 L50 94'),
  roupa: camisa('#ffd21f') + '<path d="M-14 38 Q0 52 14 38" fill="none" stroke="#12a150" stroke-width="7" stroke-linecap="round"/><path d="M-6 58 L5 54 L5 82" fill="none" stroke="#12a150" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>',
  cabelo: '<path d="M-47 -6 C-52 -62 52 -66 47 -6 C38 -30 20 -26 4 -32 C-12 -22 -36 -30 -47 -6Z" fill="#231a18"/>',
})

const rei = boneco(336, 214, {
  pele: '#7a4a32',
  pernas: pernasDe('#7a4a32', '#f4f1ea', '#14121c'),
  bracos: bracosDe('#7a4a32', '#f4f1ea', 'M-34 56 L-56 80 L-46 96', 'M34 56 L58 28 L56 -4'),
  roupa: camisa('#f4f1ea') + '<path d="M-22 42 L20 98" stroke="#14121c" stroke-width="11"/>',
  cabelo: `<path d="M-46 -10 C-48 -54 48 -54 46 -10 C30 -34 -30 -34 -46 -10Z" fill="#17110f"/>
    <path d="M-33 -40 L-38 -82 L-17 -62 L0 -90 L17 -62 L38 -82 L33 -40Z" fill="#ffc531" stroke="#ffc531" stroke-width="6" stroke-linejoin="round"/>
    <circle cx="0" cy="-55" r="6" fill="#ef4b50"/>`,
})

const baiana = boneco(450, 232, {
  pele: '#8a5538',
  inclina: 4,
  pernas: '<ellipse cx="-20" cy="147" rx="17" ry="9" fill="#ef4b50"/><ellipse cx="20" cy="147" rx="17" ry="9" fill="#ef4b50"/>',
  bracos: bracosDe('#8a5538', '#fff8ec', 'M-34 56 L-58 72 L-62 48', 'M34 56 L60 66 L70 40'),
  roupa: `<path d="M-28 70 L28 70 Q58 112 68 142 Q0 162 -68 142 Q-58 112 -28 70Z" fill="#fff8ec"/>
    <path d="M-58 126 Q0 146 58 126" fill="none" stroke="#38d0ff" stroke-width="8" stroke-linecap="round"/>
    ${camisa('#fff8ec')}
    <path d="M-22 42 Q0 86 22 42" fill="none" stroke="#ef4b50" stroke-width="7" stroke-linecap="round" stroke-dasharray="1 11"/>
    <path d="M-16 40 Q0 70 16 40" fill="none" stroke="#ffba38" stroke-width="7" stroke-linecap="round" stroke-dasharray="1 11"/>`,
  cabelo: `<path d="M-49 -14 C-58 -76 58 -76 49 -14 C24 -36 -24 -36 -49 -14Z" fill="#fff8ec"/>
    <path d="M-40 -46 Q0 -28 40 -46" fill="none" stroke="#d9cfbd" stroke-width="5" stroke-linecap="round"/>
    <circle cx="6" cy="-66" r="15" fill="#fff8ec"/>
    <circle cx="-46" cy="18" r="9" fill="none" stroke="#ffba38" stroke-width="5"/><circle cx="46" cy="18" r="9" fill="none" stroke="#ffba38" stroke-width="5"/>`,
})

const surfista = boneco(556, 236, {
  pele: '#e0a875',
  inclina: 6,
  atras: `<g transform="translate(52 34) rotate(17)"><path d="M0 -118 C30 -80 34 60 0 118 C-34 60 -30 -80 0 -118Z" fill="#ff7a45"/>
    <path d="M0 -108 L0 108" stroke="#fff1c2" stroke-width="7" stroke-linecap="round"/></g>`,
  pernas: pernasDe('#e0a875', '#16b8a6', '#e0a875'),
  bracos: bracosDe('#e0a875', '#e0a875', 'M-34 56 L-58 34 L-54 8', 'M34 56 L60 70 L72 54'),
  roupa: camisa('#e0a875') + '<path d="M-14 46 Q0 60 14 46" fill="none" stroke="#14121c" stroke-width="3"/><circle cx="0" cy="55" r="5" fill="#fff1c2"/>',
  cabelo: '<path d="M-50 4 C-62 -52 -22 -66 -6 -54 C6 -76 40 -66 36 -48 C62 -44 58 -10 48 8 C42 -22 20 -20 12 -34 C-4 -18 -36 -28 -50 4Z" fill="#ffd45a"/>',
})

// dado: três faces chapadas
const bolinha = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="8" ry="7" fill="#1b2350"/>`
const dado = `<g transform="translate(103 214) rotate(-12)">
  <path d="M0 -62 L56 -34 L0 -6 L-56 -34Z" fill="#fffaf0"/>
  <path d="M-56 -34 L0 -6 L0 62 L-56 30Z" fill="#e4dccb"/>
  <path d="M56 -34 L0 -6 L0 62 L56 30Z" fill="#c9bfae"/>
  ${bolinha(0, -34)}
  ${bolinha(-39, -8)}${bolinha(-17, 32)}
  ${bolinha(14, 16)}${bolinha(28, 8)}${bolinha(42, 0)}
</g>`

const trofeu = `<g transform="translate(674 214) rotate(8)">
  <path d="M-42 -50 C-78 -50 -70 6 -28 6 M42 -50 C78 -50 70 6 28 6" fill="none" stroke="#e79a14" stroke-width="12" stroke-linecap="round"/>
  <path d="M-44 -62 L44 -62 C44 -4 24 24 0 24 C-24 24 -44 -4 -44 -62Z" fill="#ffc531"/>
  <path d="M-44 -62 L44 -62 C44 -4 24 24 0 24 C-24 24 -44 -4 -44 -62Z" fill="url(#brilho)"/>
  <rect x="-10" y="20" width="20" height="26" fill="#e79a14"/>
  <rect x="-34" y="44" width="68" height="20" rx="7" fill="#ffc531"/>
  ${estrela(0, -28, 24, '#fff1c2')}
</g>`

// trilha do tabuleiro, com as casas coloridas
const casas = [
  [44, 452, '#38d0ff'],
  [150, 424, '#ff5a5f'],
  [270, 408, '#38d0ff'],
  [390, 402, '#7ee787'],
  [510, 408, '#38d0ff'],
  [628, 426, '#ff7ad9'],
  [736, 456, '#ffba38'],
]
const trilha = `<path d="M-40 486 Q384 328 808 492" fill="none" stroke="#f6ead0" stroke-width="66" stroke-linecap="round"/>
  ${casas.map(([x, y, cor]) => `<ellipse cx="${x}" cy="${y + 6}" rx="42" ry="21" fill="#0b1030" opacity=".22"/><ellipse cx="${x}" cy="${y}" rx="42" ry="21" fill="${cor}" stroke="#fff8e6" stroke-width="5"/>`).join('')}`

const moeda = (x, y, s) =>
  `<g transform="translate(${x} ${y}) rotate(-14)"><ellipse rx="${s}" ry="${s * 1.08}" fill="#ffc531"/><ellipse rx="${s * 0.62}" ry="${s * 0.7}" fill="none" stroke="#e08a0c" stroke-width="${s * 0.18}"/></g>`

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <radialGradient id="glow" cx="50%" cy="48%" r="52%"><stop offset="0" stop-color="#8fb4ff" stop-opacity=".45"/><stop offset="1" stop-color="#8fb4ff" stop-opacity="0"/></radialGradient>
    <linearGradient id="brilho" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".14"/></linearGradient>
  </defs>
  ${fundo({ hue: 228, sat: 66, lMin: 11, lMax: 44, foco: [0.5, 0.45], seed: 47 })}
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  ${trilha}
  ${dado}${trofeu}
  ${jogador}${surfista}${baiana}${rei}
  ${moeda(128, 326, 24)}${moeda(668, 338, 22)}${moeda(196, 120, 18)}${moeda(566, 110, 20)}
  ${faisca(62, 150, -125)}${faisca(98, 128, -95, 24)}${faisca(40, 184, -160, 24)}
  ${faisca(708, 128, -60)}${faisca(674, 116, -92, 24)}${faisca(734, 156, -28, 24)}
  ${estrela(270, 82, 20, '#fff1c2')}${estrela(470, 76, 14, '#ffd55a')}${estrela(46, 62, 14, '#d9e4ff')}${estrela(722, 58, 18, '#d9e4ff')}
</svg>`

await sharp(Buffer.from(svg)).webp({ quality: 84 }).toFile(saida)
console.log('ok capa-party.webp')
