// Endereço público do app (usado no link/QR da TV). No app de loja o origin é local (capacitor://), então
// vale sempre o endereço publicado.
export const URL_PUBLICA = (import.meta.env.VITE_PUBLIC_URL || 'https://cerne-studio.github.io/jogo-role/').replace(/\/?$/, '/')
export const urlDaTv = (codigo) => `${URL_PUBLICA}?tv=${codigo}`
