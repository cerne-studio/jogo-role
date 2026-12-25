// Desenhos do placar. Herdam o tamanho da letra em volta (1em).
const base = { width: '1em', height: '1em', viewBox: '0 0 24 24', style: { display: 'inline-block', flex: 'none', verticalAlign: '-.14em' } }
const Icone = ({ titulo, children }) => <svg {...base} role={titulo ? 'img' : undefined} aria-label={titulo} aria-hidden={titulo ? undefined : true}>{titulo && <title>{titulo}</title>}{children}</svg>

export const Trofeu = props => <Icone {...props}>
  <path d="M6 5H2.6c0 4.2 1.7 6.6 5 7M18 5h3.4c0 4.2-1.7 6.6-5 7" fill="none" stroke="#c97a08" strokeWidth="2" strokeLinecap="round" />
  <path d="M5.5 2.5h13c0 7-1.7 11.5-6.5 12.5-4.8-1-6.5-5.5-6.5-12.5Z" fill="#ffc928" />
  <path d="M8 4.5c.1 3.7.8 6.2 2.3 7.9" fill="none" stroke="#fff3b8" strokeWidth="1.8" strokeLinecap="round" />
  <path d="M10.5 14.5h3v3.5h-3z" fill="#e09a12" /><path d="M7 17.8h10l1 3.7H6z" fill="#ffc928" />
</Icone>

export const Moeda = props => <Icone {...props}>
  <circle cx="12" cy="12" r="10.5" fill="#b06a06" /><circle cx="12" cy="11.4" r="9.7" fill="#ffc928" />
  <circle cx="12" cy="11.4" r="6.6" fill="none" stroke="#d98f0e" strokeWidth="1.6" /><path d="M8 7.6a5.5 5.5 0 0 1 3-1.7" fill="none" stroke="#fff3b8" strokeWidth="1.8" strokeLinecap="round" />
</Icone>

const Dado = ({ x, y, giro, cor }) => <g transform={`rotate(${giro} ${x + 5.5} ${y + 5.5})`}><rect x={x} y={y} width="11" height="11" rx="2.6" fill={cor} /><circle cx={x + 3.4} cy={y + 3.4} r="1.3" fill="#0d2a3a" /><circle cx={x + 7.6} cy={y + 7.6} r="1.3" fill="#0d2a3a" /></g>
const ITENS = {
  dadoDuplo: <><Dado x={1.5} y={9.5} giro={-10} cor="#d9e6ea" /><Dado x={11} y={3} giro={12} cor="#fff" /></>,
  passeBonde: <><path d="M9 4.5h7M12.5 4.5V7" stroke="#d9e6ea" strokeWidth="1.6" strokeLinecap="round" /><rect x="3" y="7" width="18" height="11.5" rx="2.5" fill="#2fa36b" /><path d="M5.3 9.5h3.8v3.6H5.3zM10.1 9.5h3.8v3.6h-3.8zM14.9 9.5h3.8v3.6h-3.8z" fill="#fff4dc" /><circle cx="8" cy="19" r="2.2" fill="#d9e6ea" /><circle cx="16" cy="19" r="2.2" fill="#d9e6ea" /></>,
  maoLeve: <path d="M7 12V6.2a1.5 1.5 0 0 1 3 0V4.3a1.5 1.5 0 0 1 3 0v1.2a1.5 1.5 0 0 1 3 0v2.3a1.5 1.5 0 0 1 3 0V15c0 4-2.5 7-6.5 7-3.2 0-4.8-1.5-6.3-4.2l-2.7-4.6c-.9-1.7 1.1-2.9 2.3-1.7z" fill="#ffd7ae" />,
  guardaSol: <><path d="M12 4v17" stroke="#d9e6ea" strokeWidth="1.8" strokeLinecap="round" /><path d="M1.5 13C2 7 6.5 3 12 3s10 4 10.5 10z" fill="#ff6b57" /><path d="M8.3 13C8.4 8.5 9.8 5 12 3c2.2 2 3.6 5.5 3.7 10z" fill="#fff4dc" /></>,
}
export const IconeItem = ({ id, titulo }) => <Icone titulo={titulo}>{ITENS[id] ?? <circle cx="12" cy="12" r="8" fill="#fff4dc" />}</Icone>
