(() => {
  const CLAVES = [
    "cm_productos",
    "cm_v2_productos",
    "cm_ventas",
    "cm_v2_ventas",
    "cm_mov_credito",
    "cm_gastos",
    "cm_cierres_caja",
    "cm_caja_inicial",
    "cm_carrito_venta"
  ];

  function saldoSeguro(c) {
    const vals = [c.saldo_pendiente, c.deuda, c.saldo, c.pendiente, c.deuda_total];
    let n = 0;
    for (const v of vals) {
      const num = Number(v);
      if (!Number.isNaN(num) && num > 0) {
        n = num;
        break;
      }
    }
    return { ...c, saldo_pendiente: n, deuda: n, saldo: n, pendiente: n };
  }

  function restaurarJSON(raw) {
    const obj = raw && raw.data ? raw.data : raw;
    const base = Array.isArray(obj.cm_v2_clientes) && obj.cm_v2_clientes.length
      ? obj.cm_v2_clientes
      : (Array.isArray(obj.cm_clientes) ? obj.cm_clientes : []);
    const clientes = base.map(saldoSeguro);

    for (const k of CLAVES) {
      if (obj[k] !== undefined) localStorage.setItem(k, JSON.stringify(obj[k]));
    }
    localStorage.setItem("cm_clientes", JSON.stringify(clientes));
    localStorage.setItem("cm_v2_clientes", JSON.stringify(clientes));

    if (typeof window.actualizarTodaVista === "function") window.actualizarTodaVista();
    if (typeof window.renderizarClientes === "function") window.renderizarClientes();
    return clientes.length;
  }

  let input = document.getElementById("archivoRespaldo");
  let btn = document.getElementById("btnRestaurar");
  let msg = document.getElementById("estadoMelida");

  if (!input || !btn) {
    const box = document.createElement("div");
    box.style.cssText = "position:fixed;bottom:16px;right:16px;z-index:99999;background:#fff;border:2px solid #15803d;padding:12px;border-radius:8px;box-shadow:0 4px 14px rgba(0,0,0,.2);font-family:sans-serif;font-size:13px;";
    input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "Cargar respaldo JSON";
    btn.style.cssText = "margin-left:8px;background:#15803d;color:#fff;border:0;padding:6px 10px;border-radius:5px;cursor:pointer;";
    msg = document.createElement("div");
    msg.id = "estadoMelida";
    msg.style.marginTop = "6px";
    box.append(input, btn, msg);
    document.body.appendChild(box);
  }

  btn.addEventListener("click", async () => {
    const file = input.files && input.files[0];
    if (!file) {
      msg.textContent = "Elige primero el JSON de respaldo.";
      return;
    }
    try {
      const parsed = JSON.parse(await file.text());
      const total = restaurarJSON(parsed);
      msg.textContent = `Restaurados ${total} clientes. Revisa o recarga.`;
    } catch (e) {
      msg.textContent = "Error: " + e.message;
    }
  });
})();
