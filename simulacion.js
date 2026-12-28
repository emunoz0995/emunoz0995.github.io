// Decisiones del script de despliegue real, sin tocar la página. Script clásico para que funcione con doble clic.
(() => {
  const INICIAL = Object.freeze({ activa: 1, siguiente: 2, rechazada: null });

  function simular(estado, { fallo, version }) {
    const nueva = `v${version}`;
    const previa = `v${estado.activa}`;
    if (version === estado.rechazada) {
      return {
        estado,
        pasos: [{ escena: "ignorada", tipo: "info", registro: `${nueva} está en la lista de rechazadas: no se reintenta.`,
          sencillo: `${nueva} ya falló una vez. El sistema la recuerda y no vuelve a arriesgar el servicio.` }],
      };
    }

    const pasos = [{ escena: "detectada", tipo: "info", registro: `Imagen nueva detectada (${nueva}): actualizando…`,
      sencillo: `El servidor encontró ${nueva} por su cuenta. Lo revisa cada cinco minutos.` }];

    if (fallo === "respaldo") {
      pasos.push({ escena: "detenida", tipo: "error", registro: "ERROR: no se pudo hacer el respaldo previo; no se despliega.",
        sencillo: `Sin copia de los datos no se toca nada. ${previa} sigue en marcha y se reintentará más tarde.` });
      return { estado, pasos };
    }

    pasos.push(fallo === "s3"
      ? { escena: "respaldo", tipo: "aviso", registro: "AVISO: el respaldo previo quedó solo en local (no se subió a S3); se continúa.",
          sencillo: "La copia existe en el servidor, así que se puede seguir. El aviso queda registrado." }
      : { escena: "respaldo", tipo: "ok", registro: "Respaldo previo hecho.",
          sencillo: "Los datos quedaron copiados antes de cambiar nada." });
    pasos.push({ escena: "cambio", tipo: "info", registro: `app:anterior = ${previa} · app:actual = ${nueva}`,
      sencillo: `${nueva} entra a producción y ${previa} queda guardada. El servicio se interrumpe mientras arranca.` });

    if (fallo === "arranque") {
      pasos.push({ escena: "fallo", tipo: "error", registro: "ERROR: la versión nueva no quedó sana en 120s.",
        sencillo: `${nueva} no respondió a tiempo. Queda rechazada.` });
      pasos.push({ escena: "vuelta", tipo: "ok", registro: "Se volvió a la versión anterior y quedó sana.",
        sencillo: `${previa} está de nuevo en marcha. Nadie tuvo que intervenir.` });
      return { pasos, estado: { activa: estado.activa, siguiente: version + 1, rechazada: version } };
    }

    pasos.push({ escena: "sana", tipo: "ok", registro: "Despliegue correcto.",
      sencillo: `${nueva} responde bien y atiende a los usuarios.` });
    return { pasos, estado: { activa: version, siguiente: version + 1, rechazada: null } };
  }

  globalThis.Simulacion = { simular, INICIAL };
})();
