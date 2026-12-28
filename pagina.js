(() => {
  const { Simulacion: { simular, INICIAL }, Cristal, Luz } = globalThis;
  const $ = (id) => document.getElementById(id);
  const ensayo = $("ensayo"), registro = $("registro"), servicio = $("servicio");
  const publicar = $("publicar"), reintentar = $("reintentar");
  const quieto = matchMedia("(prefers-reduced-motion: reduce)");
  const pausa = (ms) => new Promise((r) => setTimeout(r, quieto.matches ? 0 : ms));
  let estado = INICIAL;

  const textoServicio = (escena, activa, version) => ({
    cambio: `interrumpido, arrancando v${version}`,
    fallo: `interrumpido, v${version} no responde`,
    sana: `v${version} en marcha`,
  })[escena] ?? `v${activa} en marcha`;

  function preparar(version) {
    ensayo.classList.add("sin-transicion");
    $("anterior").querySelector("b").textContent = `v${estado.activa}`;
    $("nueva").querySelector("b").textContent = `v${version}`;
    ensayo.dataset.escena = version === estado.rechazada ? "ignorada" : "listo";
    ensayo.offsetWidth; // aplica las posiciones iniciales antes de volver a animar
    ensayo.classList.remove("sin-transicion");
  }

  function anotar({ tipo, registro: linea, sencillo }) {
    const li = document.createElement("li");
    li.className = tipo;
    const codigo = document.createElement("code");
    codigo.textContent = linea;
    const p = document.createElement("p");
    p.textContent = sencillo;
    li.append(codigo, p);
    registro.append(li);
    registro.scrollTop = registro.scrollHeight;
  }

  async function ejecutar(version) {
    const controles = [...$("controles").elements];
    const foco = document.activeElement;
    const activa = estado.activa;
    const fallo = new FormData($("controles")).get("fallo");
    controles.forEach((c) => (c.disabled = true));
    preparar(version);
    registro.replaceChildren();
    const r = simular(estado, { fallo, version });
    for (const paso of r.pasos) {
      ensayo.dataset.escena = paso.escena;
      servicio.textContent = textoServicio(paso.escena, activa, version);
      anotar(paso);
      if (paso.escena === "fallo") { Cristal.romper(); Luz.golpe(); }
      if (paso.escena === "vuelta") Cristal.recomponer();
      await pausa({ cambio: 1900, fallo: 2300, vuelta: 1300 }[paso.escena] ?? 1100);
    }
    estado = r.estado;
    controles.forEach((c) => (c.disabled = false));
    publicar.textContent = `Publicar v${estado.siguiente}`;
    reintentar.hidden = estado.rechazada === null;
    reintentar.textContent = `Reintentar v${estado.rechazada}`;
    if (controles.includes(foco)) (foco.hidden ? publicar : foco).focus({ preventScroll: true });
  }

  $("controles").addEventListener("submit", (e) => { e.preventDefault(); ejecutar(estado.siguiente); });
  reintentar.addEventListener("click", () => ejecutar(estado.rechazada));

  // El borde de cada vidrio se ilumina donde está el puntero.
  document.querySelectorAll(".vidrio").forEach((v) => v.addEventListener("pointermove", (e) => {
    const c = v.getBoundingClientRect();
    v.style.setProperty("--x", `${e.clientX - c.left}px`);
    v.style.setProperty("--y", `${e.clientY - c.top}px`);
  }));

  const retrato = $("retrato"), foto = $("foto");
  if (quieto.matches) return;
  retrato.classList.add("roto");
  foto.decode().then(() => foto, () => null).then((f) => Cristal.armar(retrato, f));

  const contar = (el) => {
    const final = el.textContent, total = Number(final.replace(".", "")), inicio = performance.now();
    const paso = (ahora) => {
      const a = Math.min((ahora - inicio) / 1400, 1);
      el.textContent = a < 1 ? Math.round(total * (1 - (1 - a) ** 4)).toLocaleString("es-EC", { useGrouping: "always" }) : final;
      if (a < 1) requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  };
  const observador = new IntersectionObserver((entradas) => entradas.filter((e) => e.isIntersecting).forEach(({ target }) => {
    observador.unobserve(target);
    target.classList.add("vista");
    const cifra = target.querySelector("#cifra");
    if (cifra) contar(cifra);
  }), { threshold: .45 });
  document.querySelectorAll("figure").forEach((f) => observador.observe(f));
})();
