// Un panel (la foto o la pista) se parte en fragmentos y se vuelve a armar. `e` es cuánto está abierto: 0 entero, 1 roto.
(() => {
  const lienzo = document.getElementById("cristal"), pista = document.querySelector(".pista"), lectura = document.querySelector(".lectura");
  const ctx = lienzo.getContext("2d");
  const quieto = matchMedia("(prefers-reduced-motion: reduce)");
  const PIEZAS = 84, FOCO = 1100;
  const luz = document.getElementById("luz");
  let panel = pista, imagen = null, piezas = [], centro, destello = 0, e = 0, brillo = 0, tramo = null, vivo = false;

  const azar = (a, b) => a + Math.random() * (b - a);

  // Celda de Voronoi: se recorta el rectángulo con la mediatriz de cada semilla vecina.
  function celda(semilla, semillas, w, h) {
    let poli = [[0, 0], [w, 0], [w, h], [0, h]];
    for (const otra of semillas) {
      if (otra === semilla) continue;
      const nx = otra[0] - semilla[0], ny = otra[1] - semilla[1];
      const lado = ([x, y]) => (x - (semilla[0] + otra[0]) / 2) * nx + (y - (semilla[1] + otra[1]) / 2) * ny;
      const nuevo = [];
      poli.forEach((a, i) => {
        const b = poli[(i + 1) % poli.length], da = lado(a), db = lado(b);
        if (da <= 0) nuevo.push(a);
        if (da * db < 0) nuevo.push([a[0] + (b[0] - a[0]) * da / (da - db), a[1] + (b[1] - a[1]) * da / (da - db)]);
      });
      poli = nuevo;
    }
    return poli;
  }

  function preparar(elemento, foto = null) {
    panel.classList.remove("roto");
    panel = elemento;
    imagen = foto;
    panel.closest("section").append(lienzo);
    const marco = lienzo.parentElement.getBoundingClientRect(), c = panel.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio, 1.5);
    lienzo.width = marco.width * dpr;
    lienzo.height = marco.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = c.width, h = c.height, ox = c.left - marco.left, oy = c.top - marco.top;
    centro = [ox + w * .625, oy + h * .66];
    // Más semillas cerca del impacto, como en un vidrio real.
    const semillas = Array.from({ length: PIEZAS }, (_, i) => {
      if (i % 3 === 0) return [azar(0, w), azar(0, h)];
      const a = azar(0, Math.PI * 2), d = Math.random() ** 1.7 * w * .6;
      return [Math.min(Math.max(w * .625 + Math.cos(a) * d, 1), w - 1), Math.min(Math.max(h * .66 + Math.sin(a) * d * .7, 1), h - 1)];
    });
    piezas = semillas.map((s) => {
      const poli = celda(s, semillas, w, h);
      if (poli.length < 3) return null;
      const cx = poli.reduce((n, p) => n + p[0], 0) / poli.length, cy = poli.reduce((n, p) => n + p[1], 0) / poli.length;
      const dx = cx - w * .625, dy = cy - h * .66, d = Math.hypot(dx, dy) || 1, fuerza = azar(90, 330);
      return {
        verts: poli.map(([x, y]) => [x - cx, y - cy]), x: ox + cx, y: oy + cy, cx, cy,
        vx: dx / d * fuerza * 1.25, vy: dy / d * fuerza - azar(0, 70), vz: azar(-250, 620),
        rx: azar(-2.6, 2.6), ry: azar(-2.6, 2.6), rz: azar(-1.4, 1.4), tono: 190 + cx / w * 135, luz: azar(.5, 1),
      };
    }).filter(Boolean);
  }

  // Lleva el trozo de foto que le toca a la pieza al plano ya girado de esa pieza.
  function pegarFoto(p, proyectar, cara) {
    const [o, a, b] = [[0, 0], [10, 0], [0, 10]].map(proyectar);
    const { offsetWidth: w, offsetHeight: h } = imagen, { naturalWidth: nw, naturalHeight: nh } = imagen;
    const k = Math.max(w / nw, h / nh), sw = w / k, sh = h / k;
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = .45 + cara * .55;
    ctx.transform((a[0] - o[0]) / 10, (a[1] - o[1]) / 10, (b[0] - o[0]) / 10, (b[1] - o[1]) / 10, o[0], o[1]);
    ctx.drawImage(imagen, (nw - sw) / 2, (nh - sh) / 2, sw, sh, imagen.offsetLeft - p.cx, imagen.offsetTop - p.cy, w, h);
  }

  function dibujar() {
    ctx.clearRect(0, 0, lienzo.width, lienzo.height);
    const marco = lienzo.parentElement.getBoundingClientRect();
    if (destello > .01) {
      const [x, y] = centro, radio = 120 + (1 - destello) * 620, g = ctx.createRadialGradient(x, y, 0, x, y, radio);
      g.addColorStop(0, `rgb(255 255 255 / ${destello})`);
      g.addColorStop(.25, `rgb(255 130 205 / ${destello * .6})`);
      g.addColorStop(1, "rgb(141 123 255 / 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, marco.width, marco.height);
      destello *= .9;
    }
    const orden = [...piezas].sort((a, b) => a.vz - b.vz);
    for (const p of orden) {
      const [sx, cx, sy, cy, sz, cz] = [p.rx * e, p.ry * e, p.rz * e].flatMap((a) => [Math.sin(a), Math.cos(a)]);
      const proyectar = ([x, y]) => {
        const x1 = x * cz - y * sz, y1 = x * sz + y * cz, y2 = y1 * cx, z1 = y1 * sx;
        const k = FOCO / (FOCO - (p.vz * e + z1 * cy - x1 * sy));
        return [p.x + (p.vx * e + x1 * cy + z1 * sy) * k + (p.x - centro[0]) * (k - 1) * .4, p.y + (p.vy * e + 60 * e * e + y2) * k];
      };
      const puntos = p.verts.map(proyectar);
      const cara = Math.abs(cx * cy), alfa = e > 0 ? 1 : brillo;
      ctx.beginPath();
      puntos.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      if (e > 0) {
        const g = ctx.createLinearGradient(puntos[0][0], puntos[0][1], puntos[puntos.length >> 1][0], puntos[puntos.length >> 1][1]);
        g.addColorStop(0, `hsl(${p.tono} 95% 80% / ${.12 + (1 - cara) * .5 * p.luz})`);
        g.addColorStop(1, `hsl(${p.tono + 20} 80% 60% / .07)`);
        // Refracción: cada pieza muestra la luz del fondo desplazada según su giro.
        ctx.save();
        ctx.clip();
        ctx.globalCompositeOperation = "screen";
        ctx.drawImage(luz, -marco.left - 60 + p.ry * 90 * e, -marco.top - 60 + p.rx * 90 * e, innerWidth + 120, innerHeight + 120);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, marco.width, marco.height);
        if (imagen) pegarFoto(p, proyectar, cara);
        ctx.restore();
        // Canto del vidrio: el mismo contorno corrido da espesor.
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = `hsl(${p.tono} 90% 70% / .28)`;
        ctx.translate(1.6, 2.4);
        ctx.stroke();
        ctx.translate(-1.6, -2.4);
      }
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = `hsl(${p.tono} 100% 86% / ${alfa * (.25 + p.luz * .55)})`;
      ctx.stroke();
    }
    // Los fragmentos pasan por detrás del registro: es lo que hay que leer mientras vuelan.
    if (panel !== pista) return;
    const l = lectura.getBoundingClientRect();
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = "rgb(0 0 0 / .88)";
    ctx.beginPath();
    ctx.roundRect(l.left - marco.left, l.top - marco.top, l.width, l.height, 24);
    ctx.fill();
    ctx.restore();
  }

  function ciclo(ahora) {
    if (tramo) {
      tramo.t0 ??= ahora;
      const a = Math.min((ahora - tramo.t0) / tramo.ms, 1);
      e = tramo.de + (tramo.a - tramo.de) * tramo.curva(a);
      if (a === 1) { tramo = null; if (e === 0) { brillo = 1; panel.classList.remove("roto"); } }
    } else if (e > 0) e += .0006;
    else brillo -= .03;
    if (e === 0 && !tramo && brillo <= 0) { ctx.clearRect(0, 0, lienzo.width, lienzo.height); vivo = false; return; }
    dibujar();
    requestAnimationFrame(ciclo);
  }

  function mover(a, ms, curva) {
    tramo = { de: e, a, ms, curva };
    if (!vivo) { vivo = true; requestAnimationFrame(ciclo); }
  }
  const frenar = (a) => (a === 1 ? 1 : 1 - 2 ** (-9 * a));
  const juntar = (a) => (a < .5 ? 4 * a ** 3 : 1 - (2 - 2 * a) ** 3 / 2);

  globalThis.Cristal = {
    romper() { if (quieto.matches) return; preparar(pista); e = 0; destello = 1; panel.classList.add("roto"); mover(1, 1900, frenar); },
    recomponer() { if (!quieto.matches) mover(0, 1050, juntar); },
    armar(elemento, foto) { preparar(elemento, foto); e = 1.25; panel.classList.add("roto"); mover(0, 1900, juntar); },
  };
})();
