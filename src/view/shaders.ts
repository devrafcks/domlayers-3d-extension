/** Toda a altura das placas sai de um uniform: mexer no espaçamento não reenvia geometria. */
const PLACE = /* glsl */ `
  attribute vec4 aRect;   // x, y, largura, altura em pixels da página
  attribute vec4 aClip;   // x0, y0, x1, y1 visíveis
  attribute vec4 aLook;   // pele, borda, andar, espessura
  attribute vec3 aColor;
  attribute vec2 aState;  // presença 0..1, destaque
  attribute vec2 aSelf;   // id e ordem de pintura
  uniform vec2 uView;
  uniform float uGap;
  float floorY(float level) { return level * (uGap + 0.5); }
`;

export const BOARD_VERTEX = /* glsl */ `
  ${PLACE}
  varying vec2 vPage; varying vec3 vN; varying vec2 vLocal; varying vec4 vRect; varying vec4 vClip; varying vec4 vLook; varying vec3 vColor; varying vec2 vState; varying vec2 vSelf;
  void main() {
    vSelf = aSelf;
    vec3 p = position + 0.5;
    float size = mix(0.0, 1.0, aState.x);
    vec2 page = aRect.xy + aRect.zw * (0.5 + (p.xz - 0.5) * size);
    vPage = page; vLocal = p.xz * aRect.zw; vN = normal; vRect = aRect; vClip = aClip; vLook = aLook; vColor = aColor; vState = aState;
    float lift = aState.y > 1.5 ? 1.0 : 0.0;
    vec3 world = vec3(page.x - uView.x * 0.5, floorY(aLook.z) + (p.y - 1.0) * aLook.w * min(1.0, uGap / 12.0) + lift, page.y - uView.y * 0.5);
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }
`;

export const BOARD_FRAGMENT = /* glsl */ `
  uniform sampler2D uPhoto; uniform vec2 uView; uniform float uGap; uniform float uHasPhoto; uniform float uGlass; uniform highp sampler2D uCover; uniform vec3 uBase; uniform vec3 uEdge; uniform vec3 uBlue; uniform vec3 uSoft; uniform vec3 uRed;
  varying vec2 vPage; varying vec3 vN; varying vec2 vLocal; varying vec4 vRect; varying vec4 vClip; varying vec4 vLook; varying vec3 vColor; varying vec2 vState; varying vec2 vSelf;
  vec3 edgeColor(float kind) {
    if (kind > 2.5) return uRed;
    if (kind > 1.5) return uBlue;
    if (kind > 0.5) return uSoft;
    return uEdge;
  }
  void main() {
    if (vState.x < 0.02) discard;
    float open = clamp(uGap / 12.0, 0.0, 1.0);
    vec3 edge = edgeColor(vLook.y);
    bool rival = vState.y > 3.5;
    float hot = rival ? 1.0 : step(0.5, vState.y) * step(vState.y, 2.5);
    if (vState.y > 0.5 && vState.y < 2.5) edge = uBlue;
    if (rival) edge = uRed;
    vec3 color; float alpha = 1.0;
    if (vN.y > 0.5) {
      vec2 d2 = min(vLocal, vRect.zw - vLocal);
      float d = min(d2.x, d2.y);
      float width = min(hot > 0.5 ? 3.5 : vLook.y > 2.5 ? 2.6 : 1.6, min(vRect.z, vRect.w) * 0.22);
      float skin = vLook.x;
      bool inside = vPage.x >= vClip.x && vPage.y >= vClip.y && vPage.x <= vClip.z && vPage.y <= vClip.w;
      vec3 photo = texture2D(uPhoto, vec2(vPage.x / uView.x, 1.0 - vPage.y / uView.y)).rgb;
      // O que a foto mostra aqui é outra camada pintada por cima desta?
      vec2 cover = texture2D(uCover, vPage / uView).xy;
      bool covered = vColor.r >= 0.0 && cover.y > vSelf.y + 0.5 && abs(cover.x - vSelf.x) > 0.5;
      bool usePhoto = skin > 0.5 && uHasPhoto > 0.5 && !covered;
      if (!usePhoto && vColor.r < 0.0 && inside && d > width && open > 0.0) discard;
      color = usePhoto ? photo : max(vColor, vec3(0.0));
      if (!inside) {
        float stripe = step(0.5, fract((vPage.x + vPage.y) / 14.0));
        color = mix(vec3(1.0, 0.94, 0.94), vec3(0.96, 0.68, 0.68), stripe);
        alpha = uGlass > 0.5 ? 0.75 : 1.0;
      }
      float onEdge = (1.0 - smoothstep(width - 1.0, width + 0.4, d)) * max(open, hot);
      if (uGlass > 0.5 && inside) { color = uBase; alpha = 0.10 * open + 0.16 * hot; }
      color = mix(color, edge, onEdge);
      alpha = max(alpha, onEdge * (uGlass > 0.5 && hot < 0.5 ? 0.6 : 1.0));
    } else {
      float shade = abs(vN.z) > 0.5 ? 0.96 : 0.90;
      color = edge * shade;
      alpha = uGlass > 0.5 ? 0.6 * open : 1.0;
    }
    if (vState.y > 2.5 && !rival) { color = mix(color, uBase, 0.74); if (uGlass > 0.5) alpha *= 0.35; }
    gl_FragColor = vec4(color, alpha);
  }
`;

export const SHADOW_VERTEX = /* glsl */ `
  ${PLACE}
  varying vec2 vLocal; varying vec2 vSize; varying float vOn;
  const float SOFT = 22.0;
  void main() {
    vec2 p = position.xz + 0.5;
    float reach = SOFT * min(1.0, uGap / 30.0);
    vSize = aRect.zw + reach * 2.0; vLocal = p * vSize; vOn = aState.x * step(0.5, aLook.z) * (aState.y > 2.5 && aState.y < 3.5 ? 0.25 : 1.0);
    vec2 page = aRect.xy - reach + p * vSize + vec2(uGap * 0.22, uGap * 0.30);
    gl_Position = projectionMatrix * viewMatrix * vec4(page.x - uView.x * 0.5, floorY(aLook.z - 1.0) + 0.35, page.y - uView.y * 0.5, 1.0);
  }
`;

export const SHADOW_FRAGMENT = /* glsl */ `
  uniform float uGap; varying vec2 vLocal; varying vec2 vSize; varying float vOn;
  void main() {
    float reach = 44.0 * min(1.0, uGap / 30.0) + 0.01;
    vec2 d = min(vLocal, vSize - vLocal);
    float a = smoothstep(0.0, reach, d.x) * smoothstep(0.0, reach, d.y) * 0.13 * min(1.0, uGap / 10.0) * vOn;
    if (a < 0.004) discard;
    gl_FragColor = vec4(0.06, 0.12, 0.24, a);
  }
`;
