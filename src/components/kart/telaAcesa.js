// Segura a tela ligada. O navegador solta a trava quando a aba some, então ela é pedida de novo na volta.
export function manterAcesa() {
  let trava, solta = false
  const pedir = () => {
    if (document.visibilityState !== 'visible') return
    navigator.wakeLock?.request('screen').then((w) => { if (solta) w.release(); else trava = w }).catch(() => {})
  }
  pedir()
  document.addEventListener('visibilitychange', pedir)
  return () => { solta = true; document.removeEventListener('visibilitychange', pedir); trava?.release().catch(() => {}) }
}
