import * as THREE from 'three'

// Material da frota. Cada vértice traz mat = [aspereza, metal, tinta]: numa malha só convivem pintura brilhante,
// cromado, borracha e pelo. "tinta" 1 recebe a cor da instância (lataria, macacão) e 2 recebe o acento (cachecol, boné). Ganha ainda um contorno de luz do céu e
// escurecimento perto do chão, que dão volume sem custo de sombra extra.
export function materialVivo(contorno, forca = 0.5) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 1 })
  m.onBeforeCompile = (s) => {
    s.uniforms.contorno = { value: new THREE.Color(contorno).multiplyScalar(forca) }
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 mat; attribute vec3 acento; varying vec3 vMat; varying float vAlt;')
      .replace('#include <color_vertex>', 'vColor = vec4(color, 1.);\n#ifdef USE_INSTANCING_COLOR\nvColor.rgb *= mat.z > 1.5 ? acento : mix(vec3(1.), instanceColor.rgb, mat.z);\n#endif\nvMat = mat; vAlt = position.y;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMat; varying float vAlt; uniform vec3 contorno;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMat.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y;')
      .replace('#include <opaque_fragment>', `float borda = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.);
        outgoingLight += contorno * borda * (.35 + .65 * saturate(normal.y + .4)) * (diffuseColor.rgb + .25);
        outgoingLight *= mix(.62, 1., smoothstep(0., .5, vAlt));
        #include <opaque_fragment>`)
  }
  return m
}
