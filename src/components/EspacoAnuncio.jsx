export const ANUNCIOS_ATIVOS = import.meta.env.VITE_ADS_SLOTS === '1'

const VARIANTES = {
  rodape: 'mx-auto mt-10 flex h-24 w-full max-w-md md:max-w-3xl lg:max-w-[1520px]',
  lateral: 'absolute right-6 top-[330px] hidden h-[600px] w-40 min-[1920px]:flex',
}

// Só reserva o lugar (sem script de anúncio). Altura fixa pra não pular o layout; nunca position: fixed.
export default function EspacoAnuncio({ variante = 'rodape' }) {
  if (!ANUNCIOS_ATIVOS) return null
  return (
    <aside aria-label="Publicidade" className={`${VARIANTES[variante]} items-center justify-center rounded-xl border border-dashed border-border-strong text-center text-[11px] text-muted`}>
      Espaço para anúncio
    </aside>
  )
}
