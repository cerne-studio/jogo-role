export class RedeFalsa {
  constructor({ clock = () => Date.now(), perda = 0, duplicar = 0, atraso = 0, randomness = Math.random } = {}) {
    Object.assign(this, { clock, perda, duplicar, atraso, randomness, fila: [], enviados: [] })
  }
  ligarTv(anfitriao) { this.tv = anfitriao }
  ligarCelular(id, celular) { (this.celulares ||= new Map()).set(id, celular) }
  tvTransport() { return { enviar: (id, mensagem) => this.agendar('tv', id, mensagem), fechar: () => {} } }
  celularTransport(id) { return { enviar: mensagem => this.agendar(id, 'tv', mensagem) } }
  agendar(de, para, mensagem) {
    this.enviados.push({ de, para, mensagem })
    if (this.randomness() < this.perda) return
    this.fila.push({ de, para, mensagem, em: this.clock() + this.atraso })
    if (this.randomness() < this.duplicar) this.fila.push({ de, para, mensagem, em: this.clock() + this.atraso })
  }
  entregar(agora = this.clock()) {
    const pronta = this.fila.filter(x => x.em <= agora); this.fila = this.fila.filter(x => x.em > agora)
    for (const m of pronta) {
      if (m.para === 'tv') { if (m.mensagem.t === 'oi') this.tv.aoEntrar(m.de, m.mensagem); else this.tv.aoMensagem(m.de, m.mensagem) }
      else this.celulares?.get(m.para)?.receber(m.mensagem)
    }
  }
}
