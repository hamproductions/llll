import * as THREE from 'three';

export interface ToonMaterialParams {
  mainTex?: THREE.Texture | null;
  shadowTex?: THREE.Texture | null;
  shadow2ndTex?: THREE.Texture | null;
}

const toonVertexShader = `
#include <common>
#include <uv_pars_vertex>
#include <skinning_pars_vertex>
#include <morphtarget_pars_vertex>

varying vec3 vNormalWS;
varying vec3 vPositionWS;
varying vec3 vViewDirWS;
varying vec2 vUv;
varying vec3 vNormalVS;

void main() {
  vUv = uv;

  #include <skinbase_vertex>
  #include <beginnormal_vertex>
  #include <morphnormal_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>

  vNormalWS = normalize(transformedNormal);

  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  #include <project_vertex>

  vec4 worldPos = modelMatrix * vec4(transformed, 1.0);
  vPositionWS = worldPos.xyz;
  vViewDirWS = cameraPosition - worldPos.xyz;
  vNormalVS = normalize((viewMatrix * vec4(vNormalWS, 0.0)).xyz);
}
`;

const toonFragmentShader = `
#include <common>

uniform sampler2D uMainTex;
uniform sampler2D uShadowTex;
uniform sampler2D uShadow2ndTex;
uniform float u1stShadowStep;
uniform float u1stShadowFather;
uniform float u2ndShadowStep;
uniform float u2ndShadowFather;
uniform vec3 u1stShadowColor;
uniform vec3 u2ndShadowColor;
uniform vec3 uShadowBorderColor;
uniform float uShadowBorderRange;
uniform vec3 uRimColor;
uniform float uRimPower;
uniform float uRimSmoothness;
uniform vec3 uLightDir;
uniform vec3 uLightColor;
uniform vec3 uAmbientColor;
uniform float uMatcapBlendLevel;
uniform vec3 uSpecularColor;
uniform float uSpecularPower;
uniform float uSpecularSmoothness;
uniform float uAmbientMode;

varying vec3 vNormalWS;
varying vec3 vPositionWS;
varying vec3 vViewDirWS;
varying vec2 vUv;
varying vec3 vNormalVS;

float smoothstepFeather(float edge0, float edge1, float x) {
  float t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

void main() {
  vec3 normal = normalize(vNormalWS);
  vec3 viewDir = normalize(vViewDirWS);
  vec3 lightDir = normalize(uLightDir);

  vec4 mainCol = texture2D(uMainTex, vUv);
  vec3 shadow1Col = texture2D(uShadowTex, vUv).rgb * u1stShadowColor;
  vec3 shadow2Col = texture2D(uShadow2ndTex, vUv).rgb * u2ndShadowColor;

  float NdotL = dot(lightDir, normal);

  // --- Two-step shadow (from extracted UberToonShader) ---
  float thresh2 = (u2ndShadowStep + 1.0) * (u1stShadowStep + 1.0) * 0.5 - 1.0;
  float shadow2 = smoothstepFeather(thresh2 - u2ndShadowFather, thresh2 + u2ndShadowFather, NdotL);

  float thresh1Lo = u1stShadowStep - u1stShadowFather;
  float thresh1Hi = u1stShadowStep + u1stShadowFather;
  float shadow1 = smoothstepFeather(thresh1Lo, thresh1Hi, NdotL);

  float shadow2inv = 1.0 - shadow2 * (3.0 - 2.0 * shadow2);
  // actually just use the smoothstep result directly
  float s2 = shadow2;
  float s1 = shadow1;

  // Shadow border color
  float borderThreshLo = u1stShadowStep - u1stShadowFather - uShadowBorderRange;
  float borderThreshHi = u1stShadowStep + u1stShadowFather;
  float borderShadow = smoothstepFeather(borderThreshLo, borderThreshHi, NdotL);
  float borderFactor = min(abs(s1 - borderShadow), 1.0);

  // Blend shadow layers: 2ndShadow → 1stShadow → lit
  vec3 mainColor = mainCol.rgb;
  vec3 shadowBlend = mix(shadow2Col, shadow1Col, 1.0 - s2 * (3.0 - 2.0 * s2));
  shadowBlend = mix(shadow2Col, shadow1Col, s2);
  shadowBlend += borderFactor * uShadowBorderColor * (mainColor - shadowBlend);
  vec3 shadedColor = mix(shadowBlend, mainColor, s1);

  // --- Rim lighting (from extracted shader) ---
  float NdotV = clamp(dot(viewDir, normal), 0.0, 1.0);
  float rim = pow(1.0 - NdotV, uRimPower);
  float rimLo = uRimSmoothness * -0.499 + 0.499;
  float rimHi = uRimSmoothness *  0.499 + 0.501;
  rim = smoothstepFeather(rimLo, rimHi, rim);
  vec3 rimResult = rim * uRimColor;
  rimResult *= s1; // affected by shadow

  // --- Matcap (from extracted shader) ---
  vec3 normalVS = normalize(vNormalVS);
  vec2 matcapUV = normalVS.xy * 0.5 + 0.5;
  // No matcap texture — contribute as subtle view-dependent highlight
  vec3 matcapResult = vec3(0.0);

  // --- Specular (Blinn-Phong from extracted shader) ---
  vec3 halfDir = normalize(lightDir + viewDir);
  float NdotH = dot(halfDir, normal) * 0.5 + 0.5;
  float specPow = pow(10.0, (1.0 - uSpecularPower) * -10.0 + 11.0);
  float spec = pow(abs(NdotH), specPow);
  float specLo = uSpecularSmoothness * -0.499 + 0.499;
  float specHi = uSpecularSmoothness *  0.499 + 0.501;
  spec = smoothstepFeather(specLo, specHi, spec);
  vec3 specResult = spec * uSpecularColor * s1;

  // --- Highlights = max(rim, matcap, specular) ---
  vec3 highlights = max(rimResult, max(matcapResult, specResult));

  // --- Final composition (from extracted shader lines 491-495) ---
  // AmbientMode 0: color * light * ambient (multiplicative)
  // AmbientMode 1: color * light + ambient (additive)
  vec3 litColor = shadedColor * uLightColor;
  vec3 finalMode0 = litColor * uAmbientColor;
  vec3 finalMode1 = litColor + uAmbientColor;
  vec3 finalColor = uAmbientMode > 0.5 ? finalMode1 : finalMode0;
  finalColor += highlights;

  finalColor = max(finalColor, vec3(0.00001));

  gl_FragColor = vec4(finalColor, mainCol.a);
}
`;

export function createToonMaterial(params: ToonMaterialParams = {}): THREE.ShaderMaterial {
  const mainTex = params.mainTex;
  const shadowTex = params.shadowTex || params.mainTex;
  const shadow2ndTex = params.shadow2ndTex || params.shadowTex || params.mainTex;

  const uniforms = {
    uMainTex: { value: mainTex },
    uShadowTex: { value: shadowTex },
    uShadow2ndTex: { value: shadow2ndTex },
    u1stShadowStep: { value: 0.0 },
    u1stShadowFather: { value: 0.3 },
    u2ndShadowStep: { value: -0.5 },
    u2ndShadowFather: { value: 0.1 },
    u1stShadowColor: { value: new THREE.Color(1, 1, 1) },
    u2ndShadowColor: { value: new THREE.Color(0.8, 0.8, 0.8) },
    uShadowBorderColor: { value: new THREE.Color(1, 0.95, 0.9) },
    uShadowBorderRange: { value: 0.05 },
    uRimColor: { value: new THREE.Color(0, 0, 0) },
    uRimPower: { value: 10.0 },
    uRimSmoothness: { value: 1.0 },
    uLightDir: { value: new THREE.Vector3(0.3, 1.0, 0.5).normalize() },
    uLightColor: { value: new THREE.Color(1, 1, 1) },
    uAmbientColor: { value: new THREE.Color(1, 1, 1) },
    uAmbientMode: { value: 0.0 },
    uMatcapBlendLevel: { value: 0.0 },
    uSpecularColor: { value: new THREE.Color(0, 0, 0) },
    uSpecularPower: { value: 0.0 },
    uSpecularSmoothness: { value: 1.0 },
  };

  return new THREE.ShaderMaterial({
    vertexShader: toonVertexShader,
    fragmentShader: toonFragmentShader,
    uniforms,
    side: THREE.FrontSide,
    transparent: true,
  });
}

export function createOutlineMaterial(): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.15, 0.1, 0.1),
    side: THREE.BackSide,
  });
}
