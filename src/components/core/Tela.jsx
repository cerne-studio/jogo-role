export const LARGURA = {
  coluna: 'mx-auto w-full max-w-sm lg:max-w-4xl xl:max-w-[clamp(72rem,75vw,90rem)]',
  foco: 'w-full max-w-sm lg:max-w-xl xl:max-w-2xl tela-foco',
}

export function TelaColunas({ children }) {
  return (
    <div className="contents lg:mx-auto lg:grid lg:w-full lg:max-w-4xl xl:max-w-[clamp(72rem,75vw,90rem)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-[auto_auto_1fr] lg:items-start lg:gap-x-10">
      {children}
    </div>
  )
}

const AREAS = {
  esq1: 'lg:col-start-1 lg:row-start-1',
  esq2: 'lg:col-start-1 lg:row-start-2',
  dir1: 'lg:col-start-2 lg:row-start-1',
  dir2: 'lg:col-start-2 lg:row-start-2 lg:pb-24',
}

export function Bloco({ area, children, className = '' }) {
  return <div className={`contents lg:block lg:min-w-0 ${AREAS[area] ?? ''} ${className}`}>{children}</div>
}

export const ACAO = 'lg:sticky lg:bottom-0 lg:z-10 lg:col-start-2 lg:row-start-1 lg:row-end-4 lg:mx-0 lg:max-w-none lg:self-end lg:bg-[var(--bg-canvas)] lg:py-4'
