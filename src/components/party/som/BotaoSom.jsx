export default function BotaoSom({ ligado, alternar, className = '' }) {
  return <button type="button" aria-pressed={ligado} onClick={alternar} className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-bold ${ligado ? 'bg-[#0d2a3a] text-[#fff4dc]' : 'bg-[#ffc928] text-[#0d2a3a]'} ${className}`}>
    <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 9.5v5h3.5L12 18.500V5.500L7.500 9.500z" fill="currentColor" />{ligado ? <path d="M15.500 9a4 4 0 0 1 0 6M18.300 6.500a8 8 0 0 1 0 11" /> : <path d="M16 9.500l5 5M21 9.500l-5 5" />}</svg>
    {ligado ? 'Som ligado' : 'Ligar o som'}
  </button>
}
