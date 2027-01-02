// Registro obrigatório: TODO jogo da Home aparece aqui dizendo como conta para o competitivo.
// `npm run test:competitivo` cobra isto e o deploy não publica se falhar (ver CLAUDE.md).
//   sala    — tem sala no banco; o gatilho de `salas` grava o histórico
//   gatilho — sala própria com gatilho dedicado no banco
//   local   — uma tela comanda (TV ou celular); usa src/lib/competitivo.js
//   fora    — só para jogo sem conta por jogador (um aparelho passando de mão em mão) ou de um jogador só
const sala = (id) => ({ via: 'sala', id })
const passa = (online) => ({ via: 'fora', motivo: 'um aparelho só, sem conta por jogador', online })

export const COMPETITIVO = {
  draft: { via: 'gatilho', id: 'draft' },
  golpe: { via: 'local', id: 'golpe', arquivos: ['src/components/golpe/GolpeTv.jsx', 'src/components/golpe/GolpeCelular.jsx'] },
  agentes: { via: 'local', id: 'agentes', arquivos: ['src/components/agentes/AgentesTv.jsx', 'src/components/agentes/AgentesCelular.jsx'] },
  mentira: { via: 'local', id: 'mentira', arquivos: ['src/components/mentira/MentiraTv.jsx', 'src/components/mentira/MentiraCelular.jsx'] },
  party: { via: 'local', id: 'party', arquivos: ['src/components/party/PartyTv.jsx', 'src/components/party/PartyCelular.jsx'] },
  kart: { via: 'local', id: 'kart', arquivos: ['src/components/kart/KartTv.jsx', 'src/components/kart/KartControle.jsx'] },
  pdf: sala('pdf'),
  manada: sala('manada'),
  themind: sala('themind'),
  respostas: sala('respostas'),
  hint: sala('hint'),
  'palpite-online': sala('palpite'),
  'mimica-online': sala('mimica'),
  'tabu-online': sala('tabu'),
  'papelitos-online': sala('papelitos'),
  'resistencia-online': sala('resistencia'),
  'quemsoueu-online': sala('quemsoueu'),
  'nota-online': sala('nota'),
  'impostor-online': sala('impostor'),
  impostor: passa('impostor-online'),
  resistencia: passa('resistencia-online'),
  mimica: passa('mimica-online'),
  tabu: passa('tabu-online'),
  papelitos: passa('papelitos-online'),
  quemsoueu: passa('quemsoueu-online'),
  nota: passa('nota-online'),
  palpite: passa('palpite-online'),
  carreira: { via: 'fora', motivo: 'jogo de uma pessoa só' },
}
