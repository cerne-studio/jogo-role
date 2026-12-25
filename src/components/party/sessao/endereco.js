const ipv4 = valor => {
  const partes = valor.split('.')
  return partes.length === 4 && partes.every(parte => /^\d+$/.test(parte) && Number(parte) >= 0 && Number(parte) <= 255)
}

const ipv6 = valor => /^[0-9a-f:]+$/i.test(valor) && valor.includes(':')

const normalizar = valor => String(valor || '').trim().replace(/^\[|\]$/g, '')
const reservado = valor => ['127.0.0.1', '0.0.0.0', '::1', '::'].includes(normalizar(valor))
export const ipValido = valor => !reservado(valor) && typeof valor === 'string' && (ipv4(normalizar(valor)) || ipv6(normalizar(valor)))

// O host vem do ambiente somente quando é um IP explicitamente informado: a
// TV não tenta descobrir o IP da rede local.
export function enderecoParty({ location, base = '/', host, dev = false } = {}) {
  const configurado = String(host || '').trim()
  const usarConfigurado = !!dev && ipValido(configurado)
  const nomeHost = usarConfigurado ? (configurado.includes(':') ? `[${configurado}]` : configurado) : location.hostname
  const porta = location.port ? `:${location.port}` : ''
  const origem = `${location.protocol}//${nomeHost}${porta}`
  return {
    url: `${origem}${base}?party=`,
    aviso: configurado && !ipValido(configurado)
      ? 'VITE_PARTY_HOST deve ser um IP local utilizável.'
      : !usarConfigurado && ['localhost', '127.0.0.1', '0.0.0.0', '::1', '::'].includes(normalizar(location.hostname))
        ? 'Para celulares na mesma rede, defina VITE_PARTY_HOST com o IP desta TV.'
      : null,
  }
}
