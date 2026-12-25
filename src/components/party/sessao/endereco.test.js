import test from 'node:test'
import assert from 'node:assert/strict'
import { enderecoParty, ipValido } from './endereco.js'

const local = { protocol: 'https:', hostname: 'localhost', port: '5173' }

test('endereço party usa somente IP configurado e preserva protocolo, porta e base', () => {
  const endereco = enderecoParty({ location: local, base: '/jogo/', host: '192.168.0.24', dev: true })
  assert.equal(endereco.url, 'https://192.168.0.24:5173/jogo/?party=')
  assert.equal(endereco.aviso, null)
  assert.equal(ipValido('minha-tv.local'), false)
})

test('não usa host inválido, loopback ou host de produção', () => {
  for (const host of ['[::1]', '127.0.0.1', '0.0.0.0', '::']) assert.equal(ipValido(host), false)
  assert.match(enderecoParty({ location: local, host: '127.0.0.1', dev: true }).aviso, /IP/)
  assert.equal(enderecoParty({ location: local, host: '192.168.0.24', dev: false }).url, 'https://localhost:5173/?party=')
})

test('localhost sem VITE_PARTY_HOST mantém endereço e avisa', () => {
  const endereco = enderecoParty({ location: local, base: '/', host: '' })
  assert.equal(endereco.url, 'https://localhost:5173/?party=')
  assert.match(endereco.aviso, /VITE_PARTY_HOST/)
})
