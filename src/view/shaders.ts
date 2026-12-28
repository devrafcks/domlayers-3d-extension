/** Toda a altura das placas sai de um uniform: mexer no espaçamento não reenvia geometria. */
const PLACE = /* glsl */ `
  attribute vec4 aRect;   // x, y, largura, altura em pixels da página
  attribute vec4 aClip;   // x0, y0, x1, y1 visíveis
  attribute vec4 aLook;   // pele, borda, andar, espessura
  attribute vec3 aColor;
  attribute vec2 aState;  // presença 0..1, destaque
  attribute vec3 aSpan;   // primeiro e último id da subárvore, ordem de pintura
  uniform vec2 uView;
  uniform float uGap;
  float floorY(float level) { return level * (uGap + 0.5); }
`;

export const BOARD_VERTEX = /* glsl */ `
  ${PLACE}
  varying vec2 vPage; varying vec3 vN; varying vec2 vLocal; varying vec4 vRect; varying vec4 vClip; varying vec4 vLook; varying vec3 vColor; varying vec2 vState; varying vec3 vSpan;
  void main() {
    vSpan = aSpan;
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
  uniform sampler2D uPhoto; uniform vec2 uView; uniform float uGap; uniform float uHasPhoto; uniform float uGlass; uniform highp sampler2D uCover;
  varying vec2 vPage; varying vec3 vN; varying vec2 vLocal; varying vec4 vRect; varying vec4 vClip; varying vec4 vLook; varying vec3 vColor; varying vec2 vState; varying vec3 vSpan;
  vec3 edgeColor(float kind) {
    if (kind > 1.5) return vec3(1.0, 0.478, 0.102);
    if (kind > 0.5) return vec3(0.604, 0.129, 0.463);
    return vec3(0.965, 0.957, 0.925);
  }
  void main() {
    if (vState.x < 0.02) discard;
    float open = clamp(uGap / 12.0, 0.0, 1.0);
    vec3 edge = edgeColor(vLook.y);
    float hot = step(0.5, vState.y) * step(vState.y, 2.5);
    if (vState.y > 1.5 && vState.y < 2.5) edge = vec3(1.0, 0.86, 0.12);
    vec3 color; float alpha = 1.0;
    if (vN.y > 0.5) {
      vec2 d2 = min(vLocal, vRect.zw - vLocal);
      float d = min(d2.x, d2.y);
      float width = min(vState.y > 1.5 ? 5.0 : 2.6, min(vRect.z, vRect.w) * 0.22);
      float skin = vLook.x;
      bool inside = vPage.x >= vClip.x && vPage.y >= vClip.y && vPage.x <= vClip.z && vPage.y <= vClip.w;
      vec3 photo = texture2D(uPhoto, vec2(vPage.x / uView.x, 1.0 - vPage.y / uView.y)).rgb;
      // O que a foto mostra aqui é outra camada pintada por cima desta?
      vec2 cover = texture2D(uCover, vPage / uView).xy;
      bool covered = skin < 2.5 && cover.y > vSpan.z + 0.5 && (cover.x < vSpan.x - 0.5 || cover.x > vSpan.y + 0.5);
      bool usePhoto = skin > 0.5 && uHasPhoto > 0.5 && !covered;
      if (!usePhoto && vColor.r < 0.0 && inside && d > width && open > 0.0) discard;
      color = usePhoto ? photo : max(vColor, vec3(0.0));
      if (skin > 2.5) color = mix(color, vec3(0.93, 0.96, 0.94), 0.62 * open);
      if (!inside) {
        float stripe = step(0.5, fract((vPage.x + vPage.y) / 14.0));
        color = mix(vec3(0.99, 0.86, 0.84), vec3(0.85, 0.16, 0.15), stripe);
        alpha = uGlass > 0.5 ? 0.75 : 1.0;
      }
      float onEdge = (1.0 - smoothstep(width - 1.0, width + 0.4, d)) * max(open, hot);
      if (uGlass > 0.5 && inside) { color = vec3(0.85, 0.97, 1.0); alpha = 0.10 * open + 0.16 * hot; edge = vLook.y > 0.5 || hot > 0.5 ? edge : vec3(0.75, 0.93, 0.95); }
      color = mix(color, edge, onEdge);
      alpha = max(alpha, onEdge * (uGlass > 0.5 ? 0.85 : 1.0));
    } else {
      float shade = abs(vN.z) > 0.5 ? 0.80 : 0.62;
      color = edge * shade;
      alpha = uGlass > 0.5 ? 0.6 * open : 1.0;
    }
    if (vState.y > 2.5) color = mix(color, vec3(0.043, 0.30, 0.26), 0.66);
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
    vSize = aRect.zw + reach * 2.0; vLocal = p * vSize; vOn = aState.x * step(0.5, aLook.z) * step(aState.y, 2.5);
    vec2 page = aRect.xy - reach + p * vSize + vec2(uGap * 0.22, uGap * 0.30);
    gl_Position = projectionMatrix * viewMatrix * vec4(page.x - uView.x * 0.5, floorY(aLook.z - 1.0) + 0.35, page.y - uView.y * 0.5, 1.0);
  }
`;

export const SHADOW_FRAGMENT = /* glsl */ `
  uniform float uGap; varying vec2 vLocal; varying vec2 vSize; varying float vOn;
  void main() {
    float reach = 44.0 * min(1.0, uGap / 30.0) + 0.01;
    vec2 d = min(vLocal, vSize - vLocal);
    float a = smoothstep(0.0, reach, d.x) * smoothstep(0.0, reach, d.y) * 0.34 * min(1.0, uGap / 10.0) * vOn;
    if (a < 0.004) discard;
    gl_FragColor = vec4(0.05, 0.02, 0.10, a);
  }
`;

export const MAT_VERTEX = /* glsl */ `
  varying vec2 vPos; void main() { vPos = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

/** Base de corte verde, com a régua impressa na borda. */
export const MAT_FRAGMENT = /* glsl */ `
  uniform vec2 uHalf; varying vec2 vPos;
  float line(float v, float step_, float w) { float f = abs(fract(v / step_ + 0.5) - 0.5) * step_; float aa = fwidth(v) * 0.9; return 1.0 - smoothstep(w, w + aa, f); }
  float roundBox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  void main() {
    float edge = roundBox(vPos, uHalf, 46.0);
    if (edge > 0.0) discard;
    vec3 base = vec3(0.043, 0.42, 0.353); vec3 ink = vec3(0.56, 0.86, 0.76);
    float frame = roundBox(vPos, uHalf - 62.0, 4.0);
    float inside = step(frame, 0.0);
    float fine = max(line(vPos.x, 50.0, 0.5), line(vPos.y, 50.0, 0.5)) * 0.22;
    float bold = max(line(vPos.x, 250.0, 1.1), line(vPos.y, 250.0, 1.1)) * 0.5;
    float g = max(fine, bold) * inside;
    g = max(g, 1.0 - smoothstep(1.4, 2.6, abs(frame)));
    float tick = max(line(vPos.x, 10.0, 0.7) * step(abs(vPos.x), uHalf.x - 62.0), line(vPos.y, 10.0, 0.7) * step(abs(vPos.y), uHalf.y - 62.0));
    g = max(g, tick * step(0.0, frame) * step(frame, 9.0) * 0.8);
    vec3 color = mix(base, ink, g * 0.75);
    color = mix(color, vec3(0.03, 0.30, 0.25), smoothstep(-7.0, -5.0, edge));
    gl_FragColor = vec4(color, 1.0);
  }
`;
