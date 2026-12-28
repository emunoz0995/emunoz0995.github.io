// Fondo: láminas de luz con los colores de Three Solutions. Sin WebGL queda el degradado de estilos.css.
(() => {
  const lienzo = document.getElementById("luz");
  const gl = lienzo.getContext("webgl", { antialias: false, preserveDrawingBuffer: true, powerPreference: "low-power" });
  const quieto = matchMedia("(prefers-reduced-motion: reduce)");
  let golpe = 0;
  globalThis.Luz = { golpe: () => { if (!quieto.matches) golpe = 1; } };
  if (!gl) return;

  const FRAGMENTO = `
precision highp float;
uniform vec2 r, m; uniform float t, s, g;
float azar(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 lamina(vec2 p, float o, float alto, vec3 c){
  float y = p.y - alto + (.24 + g * .12) * sin(p.x * 1.15 + t * .17 + o) + .1 * sin(p.x * 2.4 - t * .13 + o * 1.7) + .035 * sin(p.x * 5.1 + t * .21 + o * .6);
  float tramo = .3 + .7 * pow(.5 + .5 * sin(p.x * 1.5 + o * 2.3 + t * .11), 2.);
  float velo = smoothstep(-.008, .008, y) * exp(-y * 5.5);
  float filo = exp(-abs(y) * 170.);
  return c * tramo * (velo * .62 + filo * .75);
}
void main(){
  vec2 uv = gl_FragCoord.xy / r, p = (gl_FragCoord.xy - .5 * r) / r.y;
  p += m * .035; p.y -= .26 * sin(s * .8); p.x += s * .22;
  p = mat2(.94, .34, -.34, .94) * p;
  vec3 celeste = vec3(.18, .78, .91), violeta = vec3(.5, .4, .96), rosa = vec3(.89, .25, .63);
  celeste = mix(celeste, rosa, g * .8); violeta = mix(violeta, rosa, g * .6);
  vec3 c = lamina(p, 0., -.42, celeste) + lamina(p, 1.1, -.30, celeste * .7 + violeta * .3)
         + lamina(p, 2.3, -.16, violeta) + lamina(p, 3.2, -.05, violeta * .6 + rosa * .4)
         + lamina(p, 4.6, .10, rosa) + lamina(p, 5.4, .22, rosa * .5 + violeta * .5);
  c *= 1. + g * 1.2;
  c = 1. - exp(-c * 1.25);
  float portada = 1. - smoothstep(.0, .8, s);
  // En escritorio la luz se concentra tras la foto y deja oscuro el lado del texto.
  if (r.x > r.y) c *= mix(1., mix(.22, 1.15, smoothstep(.54, .78, uv.x)), portada); else c *= .88;
  c *= mix(.5, mix(1., .3, r.x < r.y ? smoothstep(.36, .56, uv.y) : smoothstep(.55, .8, uv.y)), portada);
  c += vec3(.031, .027, .075) + (azar(gl_FragCoord.xy) - .5) / 128.;
  gl_FragColor = vec4(c, 1.);
}`;
  const compilar = (tipo, codigo) => { const x = gl.createShader(tipo); gl.shaderSource(x, codigo); gl.compileShader(x); return x; };
  const programa = gl.createProgram();
  gl.attachShader(programa, compilar(gl.VERTEX_SHADER, "attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }"));
  gl.attachShader(programa, compilar(gl.FRAGMENT_SHADER, FRAGMENTO));
  gl.linkProgram(programa);
  if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(programa)); lienzo.remove(); return; }
  gl.useProgram(programa);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(programa, 0, "a");
  gl.vertexAttribPointer(gl.getAttribLocation(programa, "a"), 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(["r", "m", "t", "s", "g"].map((n) => [n, gl.getUniformLocation(programa, n)]));

  const puntero = { x: 0, y: 0 }, suave = { x: 0, y: 0 };
  let scroll = scrollY / innerHeight, ultimo = -1e3;
  function pintar(ahora) {
    suave.x += (puntero.x - suave.x) * .06;
    suave.y += (puntero.y - suave.y) * .06;
    scroll += (scrollY / innerHeight - scroll) * .12;
    golpe *= .965;
    gl.uniform2f(u.r, lienzo.width, lienzo.height);
    gl.uniform2f(u.m, suave.x, suave.y);
    gl.uniform1f(u.t, ahora / 1000 + 8);
    gl.uniform1f(u.s, scroll);
    gl.uniform1f(u.g, golpe);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function medir() {
    // A media resolución: la luz es difusa y así no castiga a los celulares.
    lienzo.width = Math.ceil(innerWidth * .6);
    lienzo.height = Math.ceil(innerHeight * .6);
    gl.viewport(0, 0, lienzo.width, lienzo.height);
    // Cambiar el tamaño borra el lienzo: se repinta ya para que no parpadee al ocultarse la barra del celular.
    if (quieto.matches) scroll = scrollY / innerHeight;
    pintar(quieto.matches ? 0 : performance.now());
  }
  function ciclo(ahora) {
    if (quieto.matches) return;
    if (ahora - ultimo > 30) { ultimo = ahora; pintar(ahora); }
    requestAnimationFrame(ciclo);
  }
  addEventListener("resize", medir);
  addEventListener("pointermove", (e) => { puntero.x = e.clientX / innerWidth - .5; puntero.y = .5 - e.clientY / innerHeight; }, { passive: true });
  addEventListener("scroll", () => { if (quieto.matches) { scroll = scrollY / innerHeight; pintar(0); } }, { passive: true });
  quieto.addEventListener("change", () => requestAnimationFrame(ciclo));
  medir();
  requestAnimationFrame(ciclo);
})();
