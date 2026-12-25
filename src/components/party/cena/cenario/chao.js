import * as THREE from 'three'
import { CASAS, ELIPSE } from '../layout.js'

// O chão inteiro é um plano só, pintado no shader em coordenadas do mundo: mar com espuma, areia, gramado,
// asfalto e o calçadão de ondas que acompanha o percurso. Uma chamada de desenho e bordas sempre nítidas.
export const CANAL = { x0: -9.175, inclina: -.0764, meia: 1.2, agua: -.62 }
export const RUA = { z: -16, meia: 1.35 }
export const FAIXA = 2.15 // meia largura do calçadão
export const canalEm = z => CANAL.x0 + CANAL.inclina * z
// Vila Belmiro no meio do jardim, com um passeio de pedra em volta
export const ESTADIO = { x: 4, z: 1.8, rx: 4.7, rz: 3.7 }
export const costa = x => 22.5 - .021 * x * x // onde a areia acaba

const ramo = ids => ids.map(id => new THREE.Vector2(CASAS[id].x, CASAS[id].z))

export function criarChao() {
  const uniforms = {
    uTempo: { value: 0 }, uElipse: { value: new THREE.Vector2(ELIPSE.a, ELIPSE.b) },
    uDentro: { value: ramo([17, 18, 19, 20, 25]) }, uFora: { value: ramo([17, 21, 22, 23, 24, 25]) },
  }
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .9, metalness: 0 })
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vChao;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvChao = (modelMatrix * vec4(position, 1.)).xz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vChao; uniform float uTempo; uniform vec2 uElipse, uDentro[5], uFora[6];
      float gMar = 0.;
      vec3 tinta(float r, float g, float b) { return pow(vec3(r, g, b) / 255., vec3(2.2)); }
      float corte(float d) { float w = max(fwidth(d), .0001); return clamp(.5 - d / w, 0., 1.); }
      float trecho(vec2 p, vec2 a, vec2 b) { vec2 q = b - a; return length(p - a - q * clamp(dot(p - a, q) / dot(q, q), 0., 1.)); }
      float ruido(vec2 p) { return sin(p.x * 1.7 + sin(p.y * 1.3)) * sin(p.y * 1.9 + sin(p.x * 1.1)); }`)
      .replace('#include <color_fragment>', `
      vec2 p = vChao;
      float f = length(p / uElipse), anel = (f - 1.) * f / max(.0001, length(p / (uElipse * uElipse)));
      float volta = atan(p.y / uElipse.y, p.x / uElipse.x);
      float galho = 1e3;
      for (int i = 0; i < 4; i++) galho = min(galho, trecho(p, uDentro[i], uDentro[i + 1]));
      for (int i = 0; i < 5; i++) galho = min(galho, trecho(p, uFora[i], uFora[i + 1]));
      float dAnel = abs(anel) - ${FAIXA.toFixed(2)}, dGalho = galho - 1.75, passeio = min(dAnel, dGalho);
      float rua = abs(p.y - ${RUA.z.toFixed(2)}) - ${RUA.meia.toFixed(2)};
      float canal = abs(p.x - (${CANAL.x0.toFixed(4)} + ${CANAL.inclina.toFixed(4)} * p.y)) - ${CANAL.meia.toFixed(2)};
      float praia = (22.5 - .021 * p.x * p.x - p.y) / sqrt(1. + .001764 * p.x * p.x);
      if (canal < 0. && passeio > .1 && rua > .3 && praia > 1.2) discard;

      // gramado quente com manchas largas e tufos miúdos; atrás da avenida, calçamento claro da cidade
      vec3 c = mix(tinta(92., 146., 58.), tinta(136., 178., 74.), smoothstep(-.8, .8, ruido(p * .4) + .35 * ruido(p * 1.3 + 4.)));
      c *= 1. + .07 * ruido(p * 5.3) * smoothstep(.12, .02, fwidth(p.x));
      // passeio de pedra em volta do estádio e até o calçadão da frente
      vec2 noEst = (p - vec2(${ESTADIO.x.toFixed(2)}, ${ESTADIO.z.toFixed(2)}));
      float volEst = (length(noEst / vec2(${(ESTADIO.rx + .95).toFixed(2)}, ${(ESTADIO.rz + .95).toFixed(2)})) - 1.) * ${(ESTADIO.rz + .95).toFixed(2)};
      float trilha = min(volEst, max(abs(noEst.x) - .8, max(-noEst.y, noEst.y - 9.)));
      c = mix(c, c * .78, smoothstep(.45, 0., trilha));
      c = mix(c, tinta(250., 244., 230.), corte(trilha));
      vec2 laje = abs(fract(p / .8) - .5);
      c = mix(c, mix(tinta(226., 204., 168.), tinta(206., 182., 146.), corte(.47 - max(laje.x, laje.y))), corte(trilha + .14));
      c = mix(c, tinta(226., 217., 200.), corte(p.y + 17.2));
      // areia: tudo que fica do calçadão para o mar
      float areia = max(-(p.y - 4. - .006 * p.x * p.x), -(anel - 2.));
      areia = min(areia, praia - 5.2);
      vec3 corAreia = mix(tinta(246., 214., 150.), tinta(252., 226., 172.), smoothstep(-.6, .6, ruido(p * 1.1)));
      float jardim = step(-17., p.y);
      corAreia *= 1. - .05 * smoothstep(.3, .9, sin(p.y * 5. + 1.6 * ruido(p * .7)));
      c = mix(c, c * .74, smoothstep(.6, 0., areia) * jardim);
      c = mix(c, tinta(252., 246., 234.), corte(areia - .16) * jardim); // guia branca entre a grama e a areia
      c = mix(c, corAreia, corte(areia) * jardim);
      // avenida
      c = mix(c, tinta(238., 232., 218.), corte(rua - .32));
      c = mix(c, tinta(74., 80., 94.), corte(rua));
      c = mix(c, tinta(255., 205., 64.), corte(abs(p.y - ${RUA.z.toFixed(2)}) - .07) * corte(abs(fract(p.x / 1.8) - .5) * 1.8 - .5));
      // calçadão: ondas pretas e brancas, contornadas por guia clara
      // anel e bifurcação têm desenhos próprios: a passagem de um para o outro é gradual, sem emenda
      float noAnel = anel + .34 * sin(volta * 37.7), noGalho = p.y - uElipse.y + .34 * sin(p.x * 1.974);
      float faixa = mix(noAnel, noGalho, smoothstep(-1.1, 1.1, dAnel - dGalho));
      float listra = abs(fract(faixa / 1.24) - .5) * 1.24 - .235;
      vec3 pedra = mix(tinta(247., 242., 231.), tinta(68., 76., 92.), corte(listra));
      c = mix(c, c * .72, smoothstep(.5, 0., passeio) * .8);
      c = mix(c, tinta(255., 250., 238.), corte(passeio));
      c = mix(c, tinta(196., 190., 180.), corte(passeio + .2));
      c = mix(c, pedra, corte(passeio + .25));
      // mar
      float maré = praia + .4 * sin(p.x * .42 + uTempo * .55) + .18 * sin(p.x * 1.25 - uTempo * .8) + .45 * sin(uTempo * .5);
      maré -= 3.6 * smoothstep(2.6, .2, canal); // o mar entra pela boca do canal
      c = mix(c, c * vec3(.82, .76, .68), smoothstep(1.5, .5, maré));
      vec3 agua = mix(tinta(126., 232., 222.), tinta(38., 190., 214.), smoothstep(0., -4., maré));
      agua = mix(agua, tinta(16., 132., 200.), smoothstep(-4., -18., maré));
      float crista = maré + .25 * sin(p.x * 2.1 + uTempo) * sin(p.x * .7);
      float vem = fract(uTempo * .06);
      for (int i = 0; i < 3; i++) {
        float r = -1.6 - 2.6 * (float(i) + 1. - vem), largo = .2 + .05 * sin(p.x * 1.7 + float(i));
        agua = mix(agua, tinta(236., 253., 250.), corte(abs(crista - r) - largo) * smoothstep(-.35, .5, sin(p.x * .55 + float(i) * 2.1 + uTempo * .15)) * (i == 0 ? 1. - vem * .3 : .75));
      }
      gMar = corte(maré);
      c = mix(c, agua, gMar);
      c = mix(c, tinta(255., 255., 252.), corte(abs(maré + .12) - .3 - .1 * sin(p.x * 3.1 + uTempo * .6)));
      diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .34, gMar);')
      // GLSL só aceita ASCII nos nomes
      .replace(/maré/g, 'mare')
  }
  const malha = new THREE.Mesh(new THREE.PlaneGeometry(240, 200).rotateX(-Math.PI / 2), mat)
  malha.position.y = -.01
  malha.receiveShadow = true
  malha.userData.oclusor = false
  malha.name = 'chao'
  return { malha, atualizar(tempo) { uniforms.uTempo.value = tempo } }
}

// Mancha redonda e macia no chão: a sombra de contato que o mapa de sombras não dá.
export function materialContato(forca = .5) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { forca: { value: forca } },
    vertexShader: `varying vec2 q; void main() { q = uv * 2. - 1.;
      #ifdef USE_INSTANCING
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
      #else
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      #endif
    }`,
    fragmentShader: 'varying vec2 q; uniform float forca; void main() { float k = max(0., 1. - length(q)); gl_FragColor = vec4(.1, .09, .16, forca * k * k * (3. - 2. * k)); }',
  })
}
