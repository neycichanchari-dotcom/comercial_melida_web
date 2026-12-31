/* =========================================================
   COMERCIAL MELIDA - LÓGICA COMPLETA DEL SISTEMA
   Calle Garcilazo N° 112 - Yurimaguas | Cel. 944 850 197
   ========================================================= */
const SUPABASE_URL = "https://ftcvkwknkotklnyjlnob.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_C418CSYwg4zDeklYthIRMg_5tmzMDWS";

const sb = window.supabase
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

const $ = (id) => document.getElementById(id);

const state = {
  usuario: null,
  modoVenta: "MENOR",
  productos: [],
  clientes: [],
  ventas: [],
  gastos: [],
  proveedoresDeudas: [],
  movimientosCredito: [],
  cajaInicialPorFecha: {},
  cierresCaja: [],
  carritoVenta: [],
  ultimaBoleta: null,
  reporteActual: "ventas",
  productoEditandoId: null
};

function formatoMoneda(valor) {
  const num = parseFloat(valor) || 0;
  return `S/ ${num.toFixed(2)}`;
}

function formatoNumero(valor) {
  const num = parseFloat(valor) || 0;
  return num.toFixed(2);
}

function obtenerFechaHoraActual() {
  const ahora = new Date();
  const fecha = ahora.toLocaleDateString("es-PE");
  const hora = ahora.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" });
  const yyyy = ahora.getFullYear();
  const mm = String(ahora.getMonth() + 1).padStart(2, "0");
  const dd = String(ahora.getDate()).padStart(2, "0");
  return { fecha, hora, iso: `${yyyy}-${mm}-${dd}` };
}

function normalizarFechaISO(raw) {
  if (!raw) return "";
  const str = String(raw).trim().split("T")[0].split(" ")[0];
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const partesSlash = str.split("/");
  if (partesSlash.length === 3) {
    const [d, m, y] = partesSlash;
    if (y && m && d) {
      return `${y.padStart(4, "0")}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
    }
  }
  return str;
}

function formatoFechaMostrar(v) {
  if (v.fechaCorta) return v.fechaCorta;
  const iso = normalizarFechaISO(v.fecha);
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [y, m, d] = iso.split("-");
    return `${d}/${m}/${y}`;
  }
  return v.fecha || "-";
}

function obtenerSiguienteNumeroBoleta() {
  const total = state.ventas.length + 1;
  return String(total).padStart(4, "0");
}

function cargarDatosLocales() {
  try {
    state.productos = JSON.parse(localStorage.getItem("cm_productos") || "[]");
    state.clientes = JSON.parse(localStorage.getItem("cm_clientes") || "[]");
    state.ventas = JSON.parse(localStorage.getItem("cm_ventas") || "[]");
    state.gastos = JSON.parse(localStorage.getItem("cm_gastos") || "[]");
    state.proveedoresDeudas = JSON.parse(localStorage.getItem("cm_proveedores_deudas") || "[]");
    state.movimientosCredito = JSON.parse(localStorage.getItem("cm_mov_credito") || "[]");
    state.cajaInicialPorFecha = JSON.parse(localStorage.getItem("cm_caja_inicial") || "{}");
    state.cierresCaja = JSON.parse(localStorage.getItem("cm_cierres_caja") || "[]");
  } catch (e) {
    console.warn("Error leyendo almacenamiento local:", e);
  }
  normalizarEstadoMelida();
}

function guardarDatosLocales() {
  localStorage.setItem("cm_productos", JSON.stringify(state.productos));
  localStorage.setItem("cm_clientes", JSON.stringify(state.clientes));
  localStorage.setItem("cm_ventas", JSON.stringify(state.ventas));
  localStorage.setItem("cm_gastos", JSON.stringify(state.gastos));
  localStorage.setItem("cm_proveedores_deudas", JSON.stringify(state.proveedoresDeudas));
  localStorage.setItem("cm_mov_credito", JSON.stringify(state.movimientosCredito));
  localStorage.setItem("cm_caja_inicial", JSON.stringify(state.cajaInicialPorFecha));
  localStorage.setItem("cm_cierres_caja", JSON.stringify(state.cierresCaja));
}

async function sincronizarDesdeSupabase() {
  if (!sb || !navigator.onLine) return;
  try {
    const [resProd, resCli, resVen, resGas] = await Promise.all([
      sb.from("productos").select("*").order("nombre", { ascending: true }),
      sb.from("clientes").select("*").order("nombre", { ascending: true }),
      sb.from("ventas").select("*").order("id", { ascending: false }),
      sb.from("gastos").select("*").order("id", { ascending: false })
    ]);

    if (!resProd.error && Array.isArray(resProd.data) && resProd.data.length > 0 && state.productos.length === 0) {
      state.productos = resProd.data;
    }
    if (!resCli.error && Array.isArray(resCli.data) && resCli.data.length > 0 && state.clientes.length === 0) {
      state.clientes = resCli.data;
    }
    if (!resVen.error && Array.isArray(resVen.data) && resVen.data.length > 0 && state.ventas.length === 0) {
      state.ventas = resVen.data;
    }
    if (!resGas.error && Array.isArray(resGas.data) && resGas.data.length > 0 && state.gastos.length === 0) {
      state.gastos = resGas.data;
    }
    normalizarEstadoMelida();
    guardarDatosLocales();
  } catch (err) {
    console.warn("Trabajando con respaldo local:", err);
  }
}

function activarApp(email) {
  state.usuario = email;
  if ($("login-screen")) $("login-screen").classList.add("hidden");
  if ($("app-shell")) $("app-shell").classList.remove("hidden");
  if ($("current-user-label")) $("current-user-label").textContent = email;
  if ($("fecha-actual-label")) {
    const { fecha, hora } = obtenerFechaHoraActual();
    $("fecha-actual-label").textContent = `${fecha} • ${hora}`;
  }
  const hoyISO = obtenerFechaHoraActual().iso;
  if ($("gasto-fecha") && !$("gasto-fecha").value) {
    $("gasto-fecha").value = hoyISO;
  }
  if ($("prov-fecha") && !$("prov-fecha").value) {
    $("prov-fecha").value = hoyISO;
  }
  if ($("caja-fecha") && !$("caja-fecha").value) {
    $("caja-fecha").value = hoyISO;
  }

  cargarDatosLocales();

  const fechaCajaAct = $("caja-fecha")?.value || hoyISO;
  if ($("caja-inicial")) {
    const inicialGuardado = state.cajaInicialPorFecha[fechaCajaAct];
    $("caja-inicial").value = (inicialGuardado !== undefined ? parseFloat(inicialGuardado) : 60).toFixed(2);
  }

  cambiarModulo("inicio");
  actualizarTodaLaVista();
  sincronizarDesdeSupabase().then(actualizarTodaLaVista);
}

function cambiarModulo(seccionKey) {
  const mapaSecciones = {
    inicio: "sec-inicio",
    ventas: "sec-ventas",
    inventario: "sec-inventario",
    creditos: "sec-creditos",
    gastos: "sec-gastos",
    caja: "sec-caja",
    reportes: "sec-reportes"
  };
  const targetId = mapaSecciones[seccionKey] || seccionKey;

  document.querySelectorAll(".module-section").forEach((sec) => {
    sec.classList.add("hidden");
    sec.classList.remove("active");
  });

  const destino = $(targetId);
  if (destino) {
    destino.classList.remove("hidden");
    destino.classList.add("active");
  }

  document.querySelectorAll(".nav-btn").forEach((btn) => {
    const coincide = btn.dataset.section === seccionKey || btn.dataset.target === targetId;
    btn.classList.toggle("active", coincide);
  });

  if (targetId === "sec-caja") {
    renderizarCaja();
  }

  if (targetId === "sec-reportes") {
    renderizarReporte(state.reporteActual);
  }
}

function actualizarModoFormularioProducto() {
  const editando = state.productoEditandoId !== null;
  if ($("titulo-form-producto")) {
    $("titulo-form-producto").textContent = editando
      ? "Editar Producto (Corrige stock, precios, presentación o vencimiento)"
      : "Registrar Nuevo Producto (Cálculo Automático por Saco, Paquete, Caja, Docena, Kilo y Unidad)";
  }
  if ($("lbl-prod-stock")) {
    $("lbl-prod-stock").textContent = editando
      ? "Stock Total Actual (Kilos / Unidades)"
      : "Cantidad de Bultos / Sacos / Cajas";
  }
  if ($("btn-guardar-producto")) {
    $("btn-guardar-producto").textContent = editando ? "Actualizar Producto" : "Guardar Producto";
  }
  if ($("btn-cancelar-edicion-prod")) {
    $("btn-cancelar-edicion-prod").classList.toggle("hidden", !editando);
  }
}

function iniciarEdicionProducto(id) {
  const prod = state.productos.find((p) => Number(p.id) === Number(id));
  if (!prod) return;

  state.productoEditandoId = prod.id;
  actualizarModoFormularioProducto();

  const contenido = Math.max(1, parseFloat(prod.contenido_bulto) || 1);
  if ($("prod-nombre")) $("prod-nombre").value = prod.nombre || "";
  if ($("prod-categoria")) $("prod-categoria").value = prod.categoria || "Abarrotes";
  if ($("prod-presentacion")) $("prod-presentacion").value = prod.presentacion || "Unidad";
  if ($("prod-stock")) $("prod-stock").value = parseFloat(prod.stock) || 0;
  if ($("prod-contenido")) $("prod-contenido").value = contenido;
  if ($("prod-precio-compra")) $("prod-precio-compra").value = (parseFloat(prod.precio_compra) || 0).toFixed(2);
  if ($("prod-precio-mayor")) $("prod-precio-mayor").value = (parseFloat(prod.precio_mayor) || 0).toFixed(2);
  if ($("prod-precio-docena")) $("prod-precio-docena").value = (parseFloat(prod.precio_docena) || 0).toFixed(2);
  if ($("prod-precio-venta")) $("prod-precio-venta").value = (parseFloat(prod.precio_venta) || 0).toFixed(2);
  if ($("prod-vencimiento")) $("prod-vencimiento").value = prod.fecha_vencimiento || "";

  recalcularPreviewInventario();
  $("form-producto")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function cancelarEdicionProducto() {
  state.productoEditandoId = null;
  actualizarModoFormularioProducto();
  $("form-producto")?.reset();
  if ($("prod-stock")) $("prod-stock").value = 1;
  if ($("prod-contenido")) $("prod-contenido").value = 24;
  recalcularPreviewInventario();
}

function actualizarSugerenciaContenidoInventario() {
  const pres = $("prod-presentacion")?.value || "Unidad";
  const inpCont = $("prod-contenido");
  if (!inpCont) return;

  if (state.productoEditandoId === null) {
    if (pres === "Saco") inpCont.value = 50;
    else if (pres === "Docena") inpCont.value = 12;
    else if (pres === "Ciento") inpCont.value = 100;
    else if (pres === "Caja" || pres === "Paquete") inpCont.value = 24;
    else if (pres === "Kilo" || pres === "Unidad") inpCont.value = 1;
  }

  recalcularPreviewInventario();
}

function recalcularPreviewInventario() {
  const pres = $("prod-presentacion")?.value || "Unidad";
  const cantIngresada = parseFloat($("prod-stock")?.value) || 0;
  const contenido = Math.max(1, parseFloat($("prod-contenido")?.value) || 1);
  const costoBulto = parseFloat($("prod-precio-compra")?.value) || 0;
  const precioMayor = parseFloat($("prod-precio-mayor")?.value) || 0;
  const precioDocena = parseFloat($("prod-precio-docena")?.value) || 0;
  const precioMenor = parseFloat($("prod-precio-venta")?.value) || 0;

  const stockTotal = state.productoEditandoId !== null ? cantIngresada : cantIngresada * contenido;
  const costoUnitario = contenido > 0 ? costoBulto / contenido : costoBulto;
  const gananciaMayor = precioMayor - costoBulto;
  const gananciaDocena = precioDocena - (costoUnitario * 12);
  const gananciaMenorBulto = (precioMenor * contenido) - costoBulto;

  const unidadTexto = pres === "Saco" || pres === "Kilo" ? "Kilos" : "Unidades";

  if ($("inv-stock-total-calc")) $("inv-stock-total-calc").textContent = formatoNumero(stockTotal);
  if ($("inv-unidad-calc")) $("inv-unidad-calc").textContent = unidadTexto;
  if ($("inv-costo-unit-calc")) $("inv-costo-unit-calc").textContent = formatoMoneda(costoUnitario);
  if ($("inv-ganancia-mayor-calc")) $("inv-ganancia-mayor-calc").textContent = formatoMoneda(gananciaMayor);
  if ($("inv-ganancia-docena-calc")) $("inv-ganancia-docena-calc").textContent = formatoMoneda(gananciaDocena);
  if ($("inv-ganancia-menor-calc")) $("inv-ganancia-menor-calc").textContent = formatoMoneda(gananciaMenorBulto);
}

function calcularCapitalInvertidoProducto(p) {
  const stockActual = Math.max(0, parseFloat(p.stock) || 0);
  const costoBulto = Math.max(0, parseFloat(p.precio_compra) || 0);
  const contenidoBulto = Math.max(1, parseFloat(p.contenido_bulto) || 1);

  if (contenidoBulto > 1) {
    const costoUnitario = costoBulto / contenidoBulto;
    return stockActual * costoUnitario;
  }
  return stockActual * costoBulto;
}

function actualizarResumenCapitalInventario(mostrarAlerta = false) {
  let stockTotalGeneral = 0;
  let capitalTotal = 0;

  state.productos.forEach((p) => {
    stockTotalGeneral += Math.max(0, parseFloat(p.stock) || 0);
    capitalTotal += calcularCapitalInvertidoProducto(p);
  });

  if ($("inv-total-productos-label")) {
    $("inv-total-productos-label").textContent = String(state.productos.length);
  }
  if ($("inv-total-stock-general-label")) {
    $("inv-total-stock-general-label").textContent = formatoNumero(stockTotalGeneral);
  }
  if ($("inv-capital-total-label")) {
    $("inv-capital-total-label").textContent = formatoMoneda(capitalTotal);
  }

  if (mostrarAlerta) {
    alert(
      `Inventario actual:\n• Productos registrados: ${state.productos.length}\n• Stock total acumulado: ${formatoNumero(stockTotalGeneral)}\n• Capital invertido total: ${formatoMoneda(capitalTotal)}`
    );
  }
}

async function guardarProducto(e) {
  e.preventDefault();
  const nombre = ($("prod-nombre")?.value || "").trim();
  const categoria = $("prod-categoria")?.value || "Abarrotes";
  const presentacion = $("prod-presentacion")?.value || "Unidad";
  const cantIngresada = parseFloat($("prod-stock")?.value) || 0;
  const contenido = Math.max(1, parseFloat($("prod-contenido")?.value) || 1);
  const costoBulto = parseFloat($("prod-precio-compra")?.value) || 0;
  const precioMayor = parseFloat($("prod-precio-mayor")?.value) || 0;
  const precioDocena = parseFloat($("prod-precio-docena")?.value) || 0;
  const precioMenor = parseFloat($("prod-precio-venta")?.value) || 0;
  const vencimiento = $("prod-vencimiento")?.value || null;

  if (!nombre) return;

  const esEdicion = state.productoEditandoId !== null;
  const stockTotal = esEdicion ? cantIngresada : cantIngresada * contenido;
  const pMayorFinal = precioMayor > 0 ? precioMayor : precioMenor * contenido;
  const pDocenaFinal = precioDocena > 0 ? precioDocena : precioMenor * 12;

  if (esEdicion) {
    const idx = state.productos.findIndex((p) => Number(p.id) === Number(state.productoEditandoId));
    if (idx !== -1) {
      const actualizado = {
        ...state.productos[idx],
        nombre,
        categoria,
        presentacion,
        contenido_bulto: contenido,
        stock: stockTotal,
        precio_compra: costoBulto,
        precio_mayor: pMayorFinal,
        precio_docena: pDocenaFinal,
        precio_venta: precioMenor,
        fecha_vencimiento: vencimiento
      };

      if (sb && navigator.onLine) {
        try {
          await sb.from("productos").update({
            nombre,
            categoria,
            presentacion,
            stock: stockTotal,
            precio_compra: costoBulto,
            precio_venta: precioMenor,
            fecha_vencimiento: vencimiento
          }).eq("id", actualizado.id);
        } catch (err) {
          console.warn("Edición guardada en local:", err);
        }
      }

      state.productos[idx] = actualizado;
    }

    state.productoEditandoId = null;
    actualizarModoFormularioProducto();
    guardarDatosLocales();
    e.target.reset();
    if ($("prod-stock")) $("prod-stock").value = 1;
    if ($("prod-contenido")) $("prod-contenido").value = 24;
    recalcularPreviewInventario();
    actualizarTodaLaVista();
    alert(`Producto actualizado: ${nombre} (Stock: ${formatoNumero(stockTotal)}).`);
    return;
  }

  const nuevo = {
    id: Date.now(),
    nombre,
    categoria,
    presentacion,
    contenido_bulto: contenido,
    stock: stockTotal,
    precio_compra: costoBulto,
    precio_mayor: pMayorFinal,
    precio_docena: pDocenaFinal,
    precio_venta: precioMenor,
    fecha_vencimiento: vencimiento
  };

  if (sb && navigator.onLine) {
    try {
      const { data, error } = await sb
        .from("productos")
        .insert([{
          nombre,
          categoria,
          presentacion,
          stock: stockTotal,
          precio_compra: costoBulto,
          precio_venta: precioMenor,
          fecha_vencimiento: vencimiento
        }])
        .select();
      if (!error && data && data[0]) nuevo.id = data[0].id;
    } catch (err) {
      console.warn("Guardado local de producto:", err);
    }
  }

  state.productos.push(nuevo);
  guardarDatosLocales();
  e.target.reset();
  if ($("prod-stock")) $("prod-stock").value = 1;
  if ($("prod-contenido")) $("prod-contenido").value = 24;
  recalcularPreviewInventario();
  actualizarTodaLaVista();
  alert(`Producto guardado: ${nombre} (${formatoNumero(stockTotal)} disponibles en total).`);
}

function renderizarInventario() {
  const tbody = $("tabla-inventario")?.querySelector("tbody");
  if (!tbody) return;
  const filtro = ($("buscar-producto")?.value || "").toLowerCase();

  const lista = state.productos.filter((p) =>
    (p.nombre || "").toLowerCase().includes(filtro)
  );

  tbody.innerHTML = lista.length
    ? lista.map((p) => {
        const cont = parseFloat(p.contenido_bulto) || 1;
        const pMayor = parseFloat(p.precio_mayor) || (parseFloat(p.precio_venta) || 0) * cont;
        const pDocena = parseFloat(p.precio_docena) || (parseFloat(p.precio_venta) || 0) * 12;
        const etiquetaUnidad = p.presentacion === "Saco" || p.presentacion === "Kilo" ? "kg" : "unid.";
        return `
          <tr>
            <td><strong>${p.nombre}</strong></td>
            <td>${p.categoria || "-"}</td>
            <td>${p.presentacion || "Unidad"} (${cont} ${etiquetaUnidad})</td>
            <td><strong>${formatoNumero(p.stock)} ${etiquetaUnidad}</strong></td>
            <td>${formatoMoneda(p.precio_compra)}</td>
            <td>${formatoMoneda(pMayor)}</td>
            <td>${formatoMoneda(pDocena)}</td>
            <td>${formatoMoneda(p.precio_venta)}</td>
            <td>${p.fecha_vencimiento || "-"}</td>
            <td style="white-space:nowrap;">
              <button type="button" class="btn btn-outline" onclick="iniciarEdicionProducto(${p.id})">Editar</button>
              <button type="button" class="btn btn-danger" onclick="eliminarProducto(${p.id})">Eliminar</button>
            </td>
          </tr>
        `;
      }).join("")
    : `<tr><td colspan="10">No hay productos registrados.</td></tr>`;

  actualizarResumenCapitalInventario(false);
}

async function eliminarProducto(id) {
  if (!confirm("¿Eliminar este producto del inventario?")) return;
  if (Number(state.productoEditandoId) === Number(id)) {
    cancelarEdicionProducto();
  }
  state.productos = state.productos.filter((p) => Number(p.id) !== Number(id));
  guardarDatosLocales();
  if (sb && navigator.onLine) {
    try {
      await sb.from("productos").delete().eq("id", id);
    } catch (err) {
      console.warn("Eliminado local:", err);
    }
  }
  actualizarTodaLaVista();
}

function calcularEquivalenciaVenta(prod, presentacionVenta, modoVenta) {
  const contBulto = Math.max(1, parseFloat(prod.contenido_bulto) || 1);
  const costoBulto = parseFloat(prod.precio_compra) || 0;
  const costoUnit = contBulto > 1 ? costoBulto / contBulto : costoBulto;
  const precioMenorUnit = parseFloat(prod.precio_venta) || 0;
  const precioDocena = parseFloat(prod.precio_docena) > 0
    ? parseFloat(prod.precio_docena)
    : precioMenorUnit * 12;
  const precioMayorBulto = parseFloat(prod.precio_mayor) > 0
    ? parseFloat(prod.precio_mayor)
    : precioMenorUnit * contBulto;

  let factorStock = 1;
  let precioSugerido = precioMenorUnit;
  let costoSugerido = costoUnit;

  switch (presentacionVenta) {
    case "Saco":
    case "Paquete":
    case "Caja":
      factorStock = contBulto;
      precioSugerido = precioMayorBulto;
      costoSugerido = costoBulto;
      break;
    case "Medio Saco":
    case "Medio Paquete":
    case "Media Caja":
      factorStock = contBulto * 0.5;
      precioSugerido = (modoVenta === "MAYOR" ? precioMayorBulto : precioMenorUnit * contBulto) * 0.5;
      costoSugerido = costoBulto * 0.5;
      break;
    case "Cuarto de Caja":
      factorStock = contBulto * 0.25;
      precioSugerido = (modoVenta === "MAYOR" ? precioMayorBulto : precioMenorUnit * contBulto) * 0.25;
      costoSugerido = costoBulto * 0.25;
      break;
    case "Docena":
      factorStock = 12;
      precioSugerido = precioDocena;
      costoSugerido = costoUnit * 12;
      break;
    case "Media Docena":
      factorStock = 6;
      precioSugerido = precioDocena * 0.5;
      costoSugerido = costoUnit * 6;
      break;
    case "Cuarto de Docena":
      factorStock = 3;
      precioSugerido = precioDocena * 0.25;
      costoSugerido = costoUnit * 3;
      break;
    case "Kilo":
    case "Unidad":
      factorStock = 1;
      precioSugerido = precioMenorUnit;
      costoSugerido = costoUnit;
      break;
    case "Medio Kilo":
      factorStock = 0.5;
      precioSugerido = precioMenorUnit * 0.5;
      costoSugerido = costoUnit * 0.5;
      break;
    case "Cuarto Kilo":
      factorStock = 0.25;
      precioSugerido = precioMenorUnit * 0.25;
      costoSugerido = costoUnit * 0.25;
      break;
    case "Java":
    case "Jaba":
      factorStock = contBulto || 1;
      precioSugerido = precioMayorBulto;
      costoSugerido = costoBulto || (costoUnit * factorStock);
      break;
    case "Media Java":
    case "Media Jaba":
      factorStock = (contBulto || 1) * 0.5;
      precioSugerido = (modoVenta === "MAYOR") ? precioMayorBulto * 0.5 : (precioMayorBulto > 0 ? precioMayorBulto * 0.5 : precioMenorUnit * factorStock);
      costoSugerido = (costoBulto || (costoUnit * (contBulto || 1))) * 0.5;
      break;
    case "Casillero":
      factorStock = 30;
      precioSugerido = parseFloat(prod.precio_docena) > 0 ? parseFloat(prod.precio_docena) : (precioMenorUnit * 30);
      costoSugerido = costoUnit * 30;
      break;
     case "Medio Ciento":
      factorStock = 50;
      precioSugerido = (modoVenta === "MAYOR" && precioMayorBulto > 0)
        ? (precioMayorBulto * 0.5)
        : (precioMayorBulto > 0 ? (precioMayorBulto + 1) * 0.5 : precioMenorUnit * 50);
      costoSugerido = costoUnit * 50;
      break;
    case "Ciento":
      factorStock = 100;
      precioSugerido = (modoVenta === "MAYOR" && precioMayorBulto > 0)
        ? precioMayorBulto
        : (precioMayorBulto > 0 ? precioMayorBulto + 1 : precioMenorUnit * 100);
      costoSugerido = costoUnit * 100;
      break;
    case "Millar":
      factorStock = 1000;
      precioSugerido = precioMayorBulto > 0 ? (precioMayorBulto * 10) : (precioMenorUnit * 1000);
      costoSugerido = costoUnit * 1000;
      break;
    case "Display": {
      const unidDisplay = parseFloat(prod.unidades_display) || contBulto || 1;
      factorStock = unidDisplay;
      precioSugerido = (unidDisplay === contBulto && precioMayorBulto > 0)
        ? precioMayorBulto
        : (precioMenorUnit * unidDisplay);
      costoSugerido = costoUnit * unidDisplay;
      break;
    }
    default:
      factorStock = 1;
      precioSugerido = modoVenta === "MAYOR" ? precioMayorBulto : precioMenorUnit;
      costoSugerido = modoVenta === "MAYOR" ? costoBulto : costoUnit;
      break;
  } 
     
      
  return { factorStock, precioSugerido, costoSugerido };
}

function cambiarModoVenta(modo) {
  state.modoVenta = modo;
  if ($("btn-modo-menor")) {
    $("btn-modo-menor").classList.toggle("active", modo === "MENOR");
  }
  if ($("btn-modo-mayor")) {
    $("btn-modo-mayor").classList.toggle("active", modo === "MAYOR");
  }
  if ($("modo-venta-actual")) {
    $("modo-venta-actual").textContent = `POR ${modo}`;
  }
  if ($("lbl-precio-compra")) {
    $("lbl-precio-compra").textContent = modo === "MAYOR" ? "Costo Por Mayor (S/)" : "Costo Por Menor (S/)";
  }
  if ($("lbl-precio-venta")) {
    $("lbl-precio-venta").textContent = modo === "MAYOR" ? "Precio Venta Por Mayor (S/)" : "Precio Venta Por Menor (S/)";
  }

  const id = Number($("venta-producto")?.value);
  const prod = state.productos.find((p) => Number(p.id) === id);
  if (prod && $("venta-presentacion")) {
    if (modo === "MAYOR" && prod.presentacion) {
      $("venta-presentacion").value = prod.presentacion;
    } else if (modo === "MENOR") {
      $("venta-presentacion").value = prod.presentacion === "Saco" ? "Kilo" : "Unidad";
    }
  }

  alSeleccionarProductoVenta();
}

function poblarSelectProductosVenta() {
  const sel = $("venta-producto");
  if (!sel) return;
  const cat = $("venta-categoria")?.value || "Todos";
  const filtrados = state.productos.filter((p) => cat === "Todos" || p.categoria === cat);

  sel.innerHTML = `<option value="">-- Seleccionar producto --</option>` +
    filtrados.map((p) => {
      const etq = p.presentacion === "Saco" || p.presentacion === "Kilo" ? "kg" : "unid.";
      return `<option value="${p.id}">${p.nombre} (Stock: ${formatoNumero(p.stock)} ${etq})</option>`;
    }).join("");
}

function alSeleccionarProductoVenta() {
  const id = Number($("venta-producto")?.value);
  const prod = state.productos.find((p) => Number(p.id) === id);
  if (!prod) {
    recalcularPreviewVenta();
    return;
  }

  const pres = $("venta-presentacion")?.value || "Unidad";
  const { precioSugerido, costoSugerido } = calcularEquivalenciaVenta(prod, pres, state.modoVenta);

  if ($("venta-precio-compra")) {
    $("venta-precio-compra").value = costoSugerido.toFixed(2);
  }
  if ($("venta-precio-venta")) {
    $("venta-precio-venta").value = precioSugerido.toFixed(2);
  }
  recalcularPreviewVenta();
}

function recalcularPreviewVenta() {
  const id = Number($("venta-producto")?.value);
  const prod = state.productos.find((p) => Number(p.id) === id);
  const cant = parseFloat($("venta-cantidad")?.value) || 0;
  const pres = $("venta-presentacion")?.value || "Unidad";
  const costo = parseFloat($("venta-precio-compra")?.value) || 0;
  const precio = parseFloat($("venta-precio-venta")?.value) || 0;

  let factor = 1;
  let unidadEtiqueta = "Unid./Kg";
  if (prod) {
    factor = calcularEquivalenciaVenta(prod, pres, state.modoVenta).factorStock;
    unidadEtiqueta = prod.presentacion === "Saco" || prod.presentacion === "Kilo" ? "Kilos" : "Unidades";
    const esHuevos = String(prod.nombre || "").toUpperCase().includes("HUEVO");
    const presLower = String(pres || "").toLowerCase();
    if (esHuevos && presLower.includes("casillero")) {
      factor = 30;
      unidadEtiqueta = "Unidades";
    } else if (esHuevos && (presLower.includes("media jaba") || presLower.includes("media java"))) {
      factor = 180;
      unidadEtiqueta = "Unidades";
    } else if (esHuevos && (presLower.includes("jaba") || presLower.includes("java"))) {
      factor = 360;
      unidadEtiqueta = "Unidades";
    }
    
  }

  const descStock = cant * factor;
  const subtotal = cant * precio;
  const ganancia = (precio - costo) * cant;

  if ($("stock-descuento-calc")) {
    $("stock-descuento-calc").textContent = descStock.toFixed(2);
  }
  if ($("stock-unidad-label")) {
    $("stock-unidad-label").textContent = unidadEtiqueta;
  }
  if ($("venta-subtotal-calc")) {
    $("venta-subtotal-calc").textContent = formatoMoneda(subtotal);
  }
  if ($("venta-ganancia-calc")) {
    $("venta-ganancia-calc").textContent = formatoMoneda(ganancia);
  }
}

function agregarItemCarrito() {
  const id = Number($("venta-producto")?.value);
  const prod = state.productos.find((p) => Number(p.id) === id);
  if (!prod) {
    alert("Seleccione un producto primero.");
    return;
  }

  const cant = parseFloat($("venta-cantidad")?.value) || 0;
  const presActual = (typeof pres !== "undefined" && pres)
    ? pres
    : ($("venta-presentacion")?.value || "Unidad");
  let factor = calcularEquivalenciaVenta(prod, presActual, state.modoVenta).factorStock;
  const esHuevosCarrito = String(prod?.nombre || "").toUpperCase().includes("HUEVOS");
  const presCarrito = String(presActual).toLowerCase();
  if (esHuevosCarrito && presCarrito.includes("casillero")) factor = 30;
  if (esHuevosCarrito && presCarrito.includes("java")) factor = 360;

  const costo = parseFloat($("venta-precio-compra")?.value) || 0;
  const precio = parseFloat($("venta-precio-venta")?.value) || 0;

  if (cant <= 0 || precio <= 0) {
    alert("Ingrese una cantidad y precio válidos.");
    return;
  }

  const descuentoStock = cant * factor;
  const subtotal = cant * precio;
  const ganancia = (precio - costo) * cant;

  state.carritoVenta.push({
    productoId: prod.id,
    descripcion: prod.nombre,
    modo: state.modoVenta,
    presentacion: presActual,
    cantidad: cant,
    precioUnitario: precio,
    subtotal,
    ganancia,
    descuentoStock
  });

  renderizarCarritoYBoleta();
}

function eliminarItemCarrito(index) {
  state.carritoVenta.splice(index, 1);
  renderizarCarritoYBoleta();
}

function renderizarCarritoYBoleta() {
  const tbodyCarrito = $("tabla-detalle-venta")?.querySelector("tbody");
  const tbodyBoleta = $("bol-items-body");
  const { fecha, hora } = obtenerFechaHoraActual();

  if ($("bol-numero")) $("bol-numero").textContent = obtenerSiguienteNumeroBoleta();
  if ($("bol-fecha")) $("bol-fecha").textContent = fecha;
  if ($("bol-hora")) $("bol-hora").textContent = hora;

  const selCli = $("venta-cliente");
  const nombreCli = selCli && selCli.value !== "Publico General"
    ? selCli.options[selCli.selectedIndex]?.text || "Público General"
    : "Público General";
  if ($("bol-cliente")) $("bol-cliente").textContent = nombreCli;

  if (tbodyCarrito) {
    tbodyCarrito.innerHTML = state.carritoVenta.length
      ? state.carritoVenta.map((item, idx) => `
        <tr>
          <td>${item.descripcion}</td>
          <td>${item.modo} / ${item.presentacion}</td>
          <td>${formatoNumero(item.cantidad)}</td>
          <td>${formatoMoneda(item.precioUnitario)}</td>
          <td>${formatoMoneda(item.subtotal)}</td>
          <td>${formatoMoneda(item.ganancia)}</td>
          <td>${formatoNumero(item.descuentoStock)}</td>
          <td><button type="button" class="btn btn-danger" onclick="eliminarItemCarrito(${idx})">X</button></td>
        </tr>
      `).join("")
      : `<tr><td colspan="8">Sin ítems agregados.</td></tr>`;
  }

  let total = 0;
  state.carritoVenta.forEach((i) => { total += i.subtotal; });

  if (tbodyBoleta) {
    tbodyBoleta.innerHTML = state.carritoVenta.length
      ? state.carritoVenta.map((item) => `
        <tr>
          <td>${item.descripcion} (${item.presentacion})</td>
          <td>${formatoNumero(item.cantidad)}</td>
          <td>${formatoNumero(item.precioUnitario)}</td>
          <td>${formatoNumero(item.subtotal)}</td>
        </tr>
      `).join("")
      : `<tr><td colspan="4" style="text-align:center;">Agregue productos para emitir la boleta</td></tr>`;
  }

  if ($("bol-subtotal")) $("bol-subtotal").textContent = formatoNumero(total);
  if ($("bol-igv")) $("bol-igv").textContent = "0.00";
  if ($("bol-total")) $("bol-total").textContent = formatoNumero(total);
}

async function guardarVenta() {
  if (state.carritoVenta.length === 0) {
    alert("Agregue al menos un producto a la boleta.");
    return;
  }

  const { fecha, hora, iso } = obtenerFechaHoraActual();
  const numero = obtenerSiguienteNumeroBoleta();
  const clienteVal = $("venta-cliente")?.value || "Publico General";
  const condicion = $("venta-condicion")?.value || "Contado";
  const clienteObj = state.clientes.find((c) => String(c.id) === String(clienteVal));
  const nombreCliente = clienteObj ? clienteObj.nombre : "Público General";

  const total = state.carritoVenta.reduce((acc, i) => acc + i.subtotal, 0);
  const gananciaTotal = state.carritoVenta.reduce((acc, i) => acc + i.ganancia, 0);

  for (const item of state.carritoVenta) {
    const prod = state.productos.find((p) => Number(p.id) === Number(item.productoId));
    if (prod) {
      const stockAnterior = parseFloat(prod.stock) || 0;
      const cantSalida = parseFloat(item.descuentoStock) || 0;
      prod.stock = Math.max(0, stockAnterior - cantSalida);

      if (sb && navigator.onLine) {
        try {
          await sb.from("productos").update({ stock: prod.stock }).eq("id", prod.id);

          if (typeof registrarMovimientoKardex === "function") {
            await registrarMovimientoKardex({
              productoId: prod.id,
              productoNombre: prod.nombre || item.nombre || "Producto",
              tipo: "SALIDA",
              cantidad: cantSalida,
              stockAnterior,
              stockNuevo: prod.stock,
              motivo: `Venta (${condicion}) - ${nombreCliente}`,
              referencia: `BOLETA-${numero}`
            });
          }
        } catch (err) {
          console.warn("Stock actualizado en local:", err);
        }
      }
    }
  }

  if (condicion === "Credito" && clienteObj) {
    clienteObj.deuda_total = (parseFloat(clienteObj.deuda_total) || 0) + total;
    clienteObj.ultimo_movimiento = `Venta Boleta N° ${numero} (${formatoMoneda(total)})`;
    state.movimientosCredito.push({
      id: Date.now(),
      clienteId: clienteObj.id,
      clienteNombre: clienteObj.nombre,
      fecha: iso,
      fechaCorta: fecha,
      tipo: "FIADO",
      monto: total,
      ganancia: gananciaTotal,
      detalle: `Boleta N° ${numero}`
    });
    if (sb && navigator.onLine) {
      try {
        await sb.from("clientes").update({ deuda_total: clienteObj.deuda_total }).eq("id", clienteObj.id);
      } catch (err) {
        console.warn("Crédito actualizado en local:", err);
      }
    }
  }

  const nuevaVenta = {
    id: Date.now(),
    numero,
    fecha: iso,
    fechaCorta: fecha,
    hora,
    cliente: nombreCliente,
    condicion,
    total,
    ganancia: gananciaTotal,
    items: [...state.carritoVenta]
  };

  if (sb && navigator.onLine) {
    try {
      await sb.from("ventas").insert([{
        numero_boleta: numero,
        cliente_nombre: nombreCliente,
        condicion_pago: condicion,
        total,
        ganancia: gananciaTotal
      }]);
    } catch (err) {
      console.warn("Venta guardada en local:", err);
    }
  }

  state.ventas.unshift(nuevaVenta);
  state.ultimaBoleta = nuevaVenta;
  state.carritoVenta = [];
  guardarDatosLocales();
  actualizarTodaLaVista();
  alert(`Venta N° ${numero} guardada correctamente por ${formatoMoneda(total)}.`);
}

async function anularVentaGuardada(ventaId) {
  const idx = state.ventas.findIndex((v) => Number(v.id) === Number(ventaId));
  if (idx === -1) return;
  const venta = state.ventas[idx];

  if (!confirm(`¿Cancelar y eliminar la Venta Boleta N° ${venta.numero || "-"} por ${formatoMoneda(venta.total)}? Devolverá el stock al inventario.`)) {
    return;
  }

  for (const item of venta.items || []) {
    const prod = state.productos.find((p) => Number(p.id) === Number(item.productoId));
    if (prod) {
      prod.stock = (parseFloat(prod.stock) || 0) + (parseFloat(item.descuentoStock) || 0);
      if (sb && navigator.onLine) {
        try {
          await sb.from("productos").update({ stock: prod.stock }).eq("id", prod.id);
        } catch (err) {
          console.warn("Stock devuelto en local:", err);
        }
      }
    }
  }

  if (String(venta.condicion || "").toLowerCase() === "credito") {
    const cli = state.clientes.find((c) => c.nombre === venta.cliente);
    if (cli) {
      cli.deuda_total = Math.max(0, (parseFloat(cli.deuda_total) || 0) - (parseFloat(venta.total) || 0));
      cli.ultimo_movimiento = `Anulación Boleta N° ${venta.numero || "-"}`;
      if (sb && navigator.onLine) {
        try {
          await sb.from("clientes").update({ deuda_total: cli.deuda_total }).eq("id", cli.id);
        } catch (err) {
          console.warn("Crédito revertido en local:", err);
        }
      }
    }
    state.movimientosCredito = state.movimientosCredito.filter(
      (m) => !(m.tipo === "FIADO" && m.detalle === `Boleta N° ${venta.numero}`)
    );
  }

  state.ventas.splice(idx, 1);
  if (state.ultimaBoleta && Number(state.ultimaBoleta.id) === Number(ventaId)) {
    state.ultimaBoleta = state.ventas[0] || null;
  }

  if (sb && navigator.onLine && venta.numero) {
    try {
      await sb.from("ventas").delete().eq("numero_boleta", venta.numero);
    } catch (err) {
      console.warn("Venta eliminada en local:", err);
    }
  }

  guardarDatosLocales();
  actualizarTodaLaVista();
  alert(`Venta N° ${venta.numero || ""} cancelada y retirada del sistema.`);
}

async function cancelarVentaActual() {
  if (state.carritoVenta.length > 0) {
    if (!confirm("¿Cancelar la venta actual y limpiar la boleta en curso?")) return;
    state.carritoVenta = [];
    renderizarCarritoYBoleta();
    return;
  }

  if (state.ultimaBoleta) {
    await anularVentaGuardada(state.ultimaBoleta.id);
  } else {
    alert("No hay ninguna venta en curso ni venta reciente para cancelar.");
  }
}

function imprimirBoleta() {
  const boletaEl = $("boleta-imprimible");
  const esTicket = boletaEl?.classList.contains("modo-ticket");
  document.body.classList.toggle("ticket-mode-activo", Boolean(esTicket));
  window.print();
}

function alternarModoTicket() {
  const boletaEl = $("boleta-imprimible");
  if (!boletaEl) return;
  boletaEl.classList.toggle("modo-ticket");
  const activo = boletaEl.classList.contains("modo-ticket");
  document.body.classList.toggle("ticket-mode-activo", activo);
  if ($("btn-modo-ticket")) {
    $("btn-modo-ticket").classList.toggle("btn-primary", activo);
    $("btn-modo-ticket").classList.toggle("btn-outline", !activo);
  }
}

function descargarBoletaPDF() {
  if (!window.jspdf?.jsPDF) {
    window.print();
    return;
  }
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  const boletaRef =
    state.carritoVenta.length > 0
      ? {
          numero: obtenerSiguienteNumeroBoleta(),
          fechaCorta: obtenerFechaHoraActual().fecha,
          hora: obtenerFechaHoraActual().hora,
          cliente: $("bol-cliente")?.textContent || "Público General",
          total: parseFloat($("bol-total")?.textContent || "0") || 0,
          items: state.carritoVenta
        }
      : state.ultimaBoleta;

  if (!boletaRef) {
    alert("Agregue productos o guarde una venta primero para generar el PDF.");
    return;
  }

  doc.setFillColor(11, 46, 89);
  doc.rect(14, 12, 182, 12, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.text("COMERCIAL MELIDA - BOLETA DE VENTA", 18, 20);

  doc.setTextColor(11, 46, 89);
  doc.setFontSize(9.5);
  doc.text("VENTA DE ABARROTES - BEBIDAS Y GOLOSINAS EN GENERAL | CALLE GARCILAZO N° 112", 14, 30);
  doc.text("YURIMAGUAS | CEL. 944 850 197", 14, 35);
  doc.text(
    `Boleta N° ${boletaRef.numero}  |  Fecha: ${boletaRef.fechaCorta || ""} ${boletaRef.hora || ""}  |  Cliente: ${boletaRef.cliente}`,
    14,
    41
  );

  doc.setLineDash([1.5, 2]);
  doc.line(14, 44, 196, 44);
  doc.setLineDash([]);

  const filas = (boletaRef.items || []).map((i) => [
    `${i.descripcion} (${i.presentacion})`,
    formatoNumero(i.cantidad),
    formatoMoneda(i.precioUnitario),
    formatoMoneda(i.subtotal)
  ]);

  if (doc.autoTable) {
    doc.autoTable({
      startY: 48,
      head: [["DESCRIPCIÓN", "CANTIDAD", "PRECIO UNITARIO", "SUBTOTAL"]],
      body: filas,
      headStyles: { fillColor: [11, 46, 89], textColor: [255, 255, 255] },
      styles: { fontSize: 9, lineColor: [20, 83, 154], lineWidth: 0.2 }
    });
  }

  const finalY = doc.lastAutoTable ? doc.lastAutoTable.finalY + 10 : 75;
  doc.setLineDash([1.5, 2]);
  doc.line(120, finalY - 4, 196, finalY - 4);
  doc.setLineDash([]);

  doc.setFontSize(11);
  doc.text(`SUBTOTAL S/. ${formatoNumero(boletaRef.total)}`, 125, finalY + 2);
  doc.text("IGV (0%) S/. 0.00", 125, finalY + 8);
  doc.setFontSize(12);
  doc.text(`TOTAL S/. ${formatoNumero(boletaRef.total)}`, 125, finalY + 15);

  doc.setFontSize(10);
  doc.text("¡Gracias por su compra! - Comercial Melida", 14, finalY + 24);
  doc.save(`Boleta_Comercial_Melida_${boletaRef.numero}.pdf`);
}

function enviarBoletaWhatsApp() {
  const boletaRef = state.carritoVenta.length > 0
    ? {
        numero: obtenerSiguienteNumeroBoleta(),
        cliente: $("bol-cliente")?.textContent || "Público General",
        total: parseFloat($("bol-total")?.textContent || "0") || 0,
        items: state.carritoVenta
      }
    : state.ultimaBoleta;

  if (!boletaRef) {
    alert("Agregue productos o guarde una venta primero.");
    return;
  }

  const detalle = (boletaRef.items || [])
    .map((i) => `• ${i.cantidad} ${i.presentacion} ${i.descripcion}: ${formatoMoneda(i.subtotal)}`)
    .join("\n");

  const texto = encodeURIComponent(
    `*COMERCIAL MELIDA*\nCalle Garcilazo N° 112 - Yurimaguas\nBoleta N° ${boletaRef.numero}\nCliente: ${boletaRef.cliente}\n\n${detalle}\n\n*TOTAL: ${formatoMoneda(boletaRef.total)}*\n¡Gracias por su compra!`
  );
  window.open(`https://wa.me/?text=${texto}`, "_blank");
}

async function guardarCliente(e) {
  e.preventDefault();
  const nombre = ($("cli-nombre")?.value || "").trim();
  const telefono = ($("cli-telefono")?.value || "").trim();
  if (!nombre) return;

  const nuevo = {
    id: Date.now(),
    nombre,
    telefono,
    deuda_total: 0,
    ultimo_movimiento: "Registrado"
  };

  if (sb && navigator.onLine) {
    try {
      const { data, error } = await sb
        .from("clientes")
        .insert([{ nombre, telefono, deuda_total: 0 }])
        .select();
      if (!error && data && data[0]) nuevo.id = data[0].id;
    } catch (err) {
      console.warn("Cliente guardado en local:", err);
    }
  }

  state.clientes.push(nuevo);
  guardarDatosLocales();
  e.target.reset();
  actualizarTodaLaVista();
}

function actualizarSaldoSeleccionadoCredito() {
  const id = Number($("credito-cliente")?.value);
  const cli = state.clientes.find((c) => Number(c.id) === id);
  if ($("credito-saldo-actual")) {
    $("credito-saldo-actual").textContent = formatoMoneda(cli ? cli.deuda_total : 0);
  }
}

async function aplicarMovimientoCredito(tipo, montoManual = null) {
  const id = Number($("credito-cliente")?.value);
  const cli = state.clientes.find((c) => Number(c.id) === id);
  if (!cli) {
    alert("Seleccione un cliente de la lista.");
    return;
  }

  const monto = montoManual !== null
    ? montoManual
    : parseFloat($("credito-monto")?.value) || 0;

  if (monto <= 0) {
    alert("Ingrese un monto válido.");
    return;
  }

  const detalle = ($("credito-detalle")?.value || "").trim();
  const prodId = Number($("credito-producto")?.value);
  let gananciaEstimada = 0;

  if (tipo === "FIADO" && prodId) {
    const prod = state.productos.find((p) => Number(p.id) === prodId);
    if (prod) {
      prod.stock = Math.max(0, (parseFloat(prod.stock) || 0) - 1);
      const cont = Math.max(1, parseFloat(prod.contenido_bulto) || 1);
      const costoUnit = cont > 1 ? (parseFloat(prod.precio_compra) || 0) / cont : (parseFloat(prod.precio_compra) || 0);
      const precioUnit = parseFloat(prod.precio_venta) || 0;
      gananciaEstimada = precioUnit > 0 ? Math.max(0, precioUnit - costoUnit) : 0;

      if (sb && navigator.onLine) {
        try {
          await sb.from("productos").update({ stock: prod.stock }).eq("id", prod.id);
        } catch (err) {
          console.warn("Stock actualizado en local:", err);
        }
      }
    }
  }

  const { fecha, iso } = obtenerFechaHoraActual();
  const actual = parseFloat(cli.deuda_total) || 0;
  const montoAbonadoReal = tipo === "ABONO" ? Math.min(actual, monto) : 0;
  cli.deuda_total = tipo === "FIADO" ? actual + monto : Math.max(0, actual - monto);
  cli.ultimo_movimiento = `${tipo === "FIADO" ? "Consumo" : "Abono"} ${formatoMoneda(monto)}${detalle ? ` (${detalle})` : ""}`;

  state.movimientosCredito.push({
    id: Date.now(),
    clienteId: cli.id,
    clienteNombre: cli.nombre,
    fecha: iso,
    fechaCorta: fecha,
    tipo,
    monto: tipo === "FIADO" ? monto : montoAbonadoReal,
    ganancia: tipo === "FIADO" ? gananciaEstimada : 0,
    detalle
  });

  if ($("credito-monto") && montoManual === null) $("credito-monto").value = "";
  if ($("credito-detalle")) $("credito-detalle").value = "";

  guardarDatosLocales();
  if (sb && navigator.onLine) {
    try {
      await sb.from("clientes").update({ deuda_total: cli.deuda_total }).eq("id", cli.id);
    } catch (err) {
      console.warn("Cuenta actualizada en local:", err);
    }
  }
  actualizarTodaLaVista();
}

function enviarCuentaClienteWhatsApp() {
  const id = Number($("credito-cliente")?.value);
  const cli = state.clientes.find((c) => Number(c.id) === id);
  if (!cli) {
    alert("Seleccione un cliente primero.");
    return;
  }
  const tel = (cli.telefono || "").replace(/\D/g, "");
  const msg = encodeURIComponent(
    `*COMERCIAL MELIDA*\nCalle Garcilazo N° 112 - Yurimaguas\nCliente: ${cli.nombre}\nSaldo pendiente actual: *${formatoMoneda(cli.deuda_total)}*\nÚltimo movimiento: ${cli.ultimo_movimiento || "-"}`
  );
  const url = tel ? `https://wa.me/51${tel}?text=${msg}` : `https://wa.me/?text=${msg}`;
  window.open(url, "_blank");
}function renderizarClientes() {
  const opcionesCli = state.clientes
    .map((c) => `<option value="${c.id}">${c.nombre}</option>`)
    .join("");

  if ($("venta-cliente")) {
    $("venta-cliente").innerHTML = `<option value="Publico General">Público General</option>` + opcionesCli;
  }
  if ($("credito-cliente")) {
    const prev = $("credito-cliente").value;
    $("credito-cliente").innerHTML = `<option value="">-- Seleccionar cliente --</option>` + opcionesCli;
    if (prev) $("credito-cliente").value = prev;
  }
  if ($("credito-producto")) {
    $("credito-producto").innerHTML = `<option value="">-- Monto libre / Sin descontar producto --</option>` +
      state.productos.map((p) => `<option value="${p.id}">${p.nombre} (${formatoMoneda(p.precio_venta)})</option>`).join("");
  }

  actualizarSaldoSeleccionadoCredito();

  const tbody = $("tabla-creditos")?.querySelector("tbody");
  if (!tbody) return;
  tbody.innerHTML = state.clientes.length
    ? state.clientes.map((c) => `
      <tr>
        <td>${c.nombre}</td>
        <td>${c.telefono || "-"}</td>
        <td><strong>${formatoMoneda(c.deuda_total)}</strong></td>
        <td>${c.ultimo_movimiento || "-"}</td>
        <td>
          <button type="button" class="btn btn-outline" onclick="seleccionarClienteRapido(${c.id})">Seleccionar</button>
        </td>
      </tr>
    `).join("")
    : `<tr><td colspan="5">No hay clientes registrados.</td></tr>`;
}

function seleccionarClienteRapido(id) {
  if ($("credito-cliente")) {
    $("credito-cliente").value = String(id);
    actualizarSaldoSeleccionadoCredito();
  }
}

async function guardarGasto(e) {
  e.preventDefault();
  const descripcion = ($("gasto-descripcion")?.value || "").trim();
  const fecha = $("gasto-fecha")?.value || obtenerFechaHoraActual().iso;
  const monto = parseFloat($("gasto-monto")?.value) || 0;

  if (!descripcion || monto <= 0) return;
  const nuevo = { id: Date.now(), fecha, descripcion, monto };

  if (sb && navigator.onLine) {
    try {
      await sb.from("gastos").insert([{ fecha, descripcion, monto }]);
    } catch (err) {
      console.warn("Gasto guardado en local:", err);
    }
  }

  state.gastos.unshift(nuevo);
  guardarDatosLocales();
  e.target.reset();
  if ($("gasto-fecha")) $("gasto-fecha").value = obtenerFechaHoraActual().iso;
  actualizarTodaLaVista();
}

function guardarDeudaProveedor(e) {
  e.preventDefault();
  const proveedor = ($("prov-nombre")?.value || "").trim();
  const detalle = ($("prov-detalle")?.value || "").trim();
  const fecha = $("prov-fecha")?.value || obtenerFechaHoraActual().iso;
  const montoTotal = parseFloat($("prov-monto")?.value) || 0;

  if (!proveedor || !detalle || montoTotal <= 0) return;

  const nuevaDeuda = {
    id: Date.now(),
    fecha,
    proveedor,
    detalle,
    monto_total: montoTotal,
    abonado: 0,
    saldo_pendiente: montoTotal,
    ultimo_abono: "-",
    abonosHistorial: []
  };

  state.proveedoresDeudas.unshift(nuevaDeuda);
  guardarDatosLocales();
  e.target.reset();
  if ($("prov-fecha")) $("prov-fecha").value = obtenerFechaHoraActual().iso;
  renderizarProveedoresDeudas();
  renderizarCaja();
  alert(`Cuenta por pagar registrada a ${proveedor} por ${formatoMoneda(montoTotal)}.`);
}

function registrarAbonoProveedor(idManual = null) {
  const id = idManual !== null ? Number(idManual) : Number($("prov-abono-select")?.value);
  const montoAbono = parseFloat($("prov-abono-monto")?.value) || 0;

  const deuda = state.proveedoresDeudas.find((d) => Number(d.id) === id);
  if (!deuda) {
    alert("Seleccione primero la deuda del proveedor.");
    return;
  }
  if (montoAbono <= 0) {
    alert("Ingrese el monto del abono (por ejemplo 500.00).");
    return;
  }

  const saldoActual = Math.max(0, parseFloat(deuda.saldo_pendiente) || 0);
  if (saldoActual <= 0) {
    alert("Esta deuda con el proveedor ya está cancelada.");
    return;
  }

  const abonoAplicado = Math.min(saldoActual, montoAbono);
  const { fecha, iso } = obtenerFechaHoraActual();
  deuda.abonado = (parseFloat(deuda.abonado) || 0) + abonoAplicado;
  deuda.saldo_pendiente = Math.max(0, saldoActual - abonoAplicado);
  deuda.ultimo_abono = `${fecha} (${formatoMoneda(abonoAplicado)})`;
  if (!Array.isArray(deuda.abonosHistorial)) deuda.abonosHistorial = [];
  deuda.abonosHistorial.push({ fecha: iso, monto: abonoAplicado });

  if ($("prov-abono-monto")) $("prov-abono-monto").value = "";
  guardarDatosLocales();
  renderizarProveedoresDeudas();
  renderizarCaja();
  alert(`Abono de ${formatoMoneda(abonoAplicado)} registrado. Saldo restante: ${formatoMoneda(deuda.saldo_pendiente)}.`);
}

function seleccionarDeudaProveedor(id) {
  if ($("prov-abono-select")) {
    $("prov-abono-select").value = String(id);
    $("prov-abono-monto")?.focus();
  }
}

function renderizarProveedoresDeudas() {
  const sel = $("prov-abono-select");
  if (sel) {
    const prev = sel.value;
    sel.innerHTML = `<option value="">-- Seleccionar deuda de proveedor --</option>` +
      state.proveedoresDeudas.map((d) => {
        const saldo = Math.max(0, parseFloat(d.saldo_pendiente) || 0);
        return `<option value="${d.id}">${d.proveedor} - ${d.detalle} (Saldo: ${formatoMoneda(saldo)})</option>`;
      }).join("");
    if (prev) sel.value = prev;
  }

  const totalPendiente = state.proveedoresDeudas.reduce(
    (acc, d) => acc + Math.max(0, parseFloat(d.saldo_pendiente) || 0),
    0
  );
  if ($("total-deuda-proveedores-label")) {
    $("total-deuda-proveedores-label").textContent = formatoMoneda(totalPendiente);
  }

  const tbody = $("tabla-proveedores-deudas")?.querySelector("tbody");
  if (!tbody) return;

  tbody.innerHTML = state.proveedoresDeudas.length
    ? state.proveedoresDeudas.map((d) => {
        const total = parseFloat(d.monto_total) || 0;
        const abonado = parseFloat(d.abonado) || 0;
        const saldo = Math.max(0, parseFloat(d.saldo_pendiente) || 0);
        return `
          <tr>
            <td>${formatoFechaMostrar(d)}</td>
            <td><strong>${d.proveedor}</strong></td>
            <td>${d.detalle}</td>
            <td>${formatoMoneda(total)}</td>
            <td>${formatoMoneda(abonado)}</td>
            <td><strong>${formatoMoneda(saldo)}</strong></td>
            <td>${d.ultimo_abono || "-"}</td>
            <td>
              <button type="button" class="btn btn-outline" onclick="seleccionarDeudaProveedor(${d.id})">Abonar</button>
            </td>
          </tr>
        `;
      }).join("")
    : `<tr><td colspan="8">No hay cuentas por pagar a proveedores registradas.</td></tr>`;
}

function calcularResumenCajaFecha(fechaISO) {
  const iso = normalizarFechaISO(fechaISO) || obtenerFechaHoraActual().iso;
  const inicialInput = parseFloat($("caja-inicial")?.value);
  const inicialGuardado = state.cajaInicialPorFecha[iso];

  const cajaInicial = inicialGuardado !== undefined
    ? parseFloat(inicialGuardado) || 0
    : (!Number.isNaN(inicialInput) ? inicialInput : 60);

  const ventasIngreso = state.ventas
    .filter((v) => normalizarFechaISO(v.fecha) === iso && String(v.condicion || "").toLowerCase() !== "credito")
    .reduce((acc, v) => acc + (parseFloat(v.total) || 0), 0);

  const abonosClientes = state.movimientosCredito
    .filter((m) => normalizarFechaISO(m.fecha) === iso && m.tipo === "ABONO")
    .reduce((acc, m) => acc + (parseFloat(m.monto) || 0), 0);

  const gastosDia = state.gastos
    .filter((g) => normalizarFechaISO(g.fecha) === iso)
    .reduce((acc, g) => acc + (parseFloat(g.monto) || 0), 0);

  let abonosProveedoresDia = 0;
  state.proveedoresDeudas.forEach((d) => {
    if (Array.isArray(d.abonosHistorial) && d.abonosHistorial.length > 0) {
      d.abonosHistorial.forEach((ab) => {
        if (normalizarFechaISO(ab.fecha) === iso) {
          abonosProveedoresDia += parseFloat(ab.monto) || 0;
        }
      });
    }
  });

  const ingresosTotales = ventasIngreso + abonosClientes;
  const salidasTotales = gastosDia + abonosProveedoresDia;
  const esperadoEnCaja = cajaInicial + ingresosTotales - salidasTotales;

  const contadoRaw = $("caja-contado-real")?.value;
  const tieneContado = contadoRaw !== undefined && String(contadoRaw).trim() !== "";
  const contado = tieneContado ? (parseFloat(contadoRaw) || 0) : esperadoEnCaja;
  const diferencia = contado - esperadoEnCaja;

  return {
    fechaISO: iso,
    cajaInicial,
    ventasIngreso,
    abonosClientes,
    ingresosTotales,
    gastosDia,
    abonosProveedoresDia,
    salidasTotales,
    esperadoEnCaja,
    contado,
    diferencia
  };
}

function guardarCajaInicial(e) {
  if (e) e.preventDefault();
  const iso = normalizarFechaISO($("caja-fecha")?.value) || obtenerFechaHoraActual().iso;
  const montoInicial = Math.max(0, parseFloat($("caja-inicial")?.value) || 0);
  state.cajaInicialPorFecha[iso] = montoInicial;
  guardarDatosLocales();
  renderizarCaja();
  alert(`Caja inicial de ${formatoMoneda(montoInicial)} guardada para la fecha ${iso}.`);
}

function registrarCierreCaja() {
  const iso = normalizarFechaISO($("caja-fecha")?.value) || obtenerFechaHoraActual().iso;
  guardarCajaInicial(null);
  const res = calcularResumenCajaFecha(iso);

  const cierre = {
    id: Date.now(),
    fecha: res.fechaISO,
    fechaCorta: formatoFechaMostrar({ fecha: res.fechaISO }),
    cajaInicial: res.cajaInicial,
    ingresos: res.ingresosTotales,
    salidas: res.salidasTotales,
    esperado: res.esperadoEnCaja,
    contado: res.contado,
    diferencia: res.diferencia
  };

  state.cierresCaja.unshift(cierre);
  guardarDatosLocales();
  renderizarCaja();
  alert(
    `Cierre de caja (${cierre.fechaCorta}) guardado.\n• Debería haber en caja: ${formatoMoneda(cierre.esperado)}\n• Efectivo contado: ${formatoMoneda(cierre.contado)}\n• Diferencia: ${formatoMoneda(cierre.diferencia)}`
  );
}

function renderizarCaja() {
  const iso = normalizarFechaISO($("caja-fecha")?.value) || obtenerFechaHoraActual().iso;
  const res = calcularResumenCajaFecha(iso);

  if ($("caja-kpi-inicial")) $("caja-kpi-inicial").textContent = formatoMoneda(res.cajaInicial);
  if ($("caja-kpi-ingresos")) $("caja-kpi-ingresos").textContent = formatoMoneda(res.ingresosTotales);
  if ($("caja-kpi-salidas")) $("caja-kpi-salidas").textContent = formatoMoneda(res.salidasTotales);
  if ($("caja-kpi-esperado")) $("caja-kpi-esperado").textContent = formatoMoneda(res.esperadoEnCaja);

  if ($("caja-det-inicial")) $("caja-det-inicial").textContent = formatoMoneda(res.cajaInicial);
  if ($("caja-det-ventas")) $("caja-det-ventas").textContent = formatoMoneda(res.ventasIngreso);
  if ($("caja-det-abonos-cli")) $("caja-det-abonos-cli").textContent = formatoMoneda(res.abonosClientes);
  if ($("caja-det-gastos")) $("caja-det-gastos").textContent = formatoMoneda(res.gastosDia);
  if ($("caja-det-abonos-prov")) $("caja-det-abonos-prov").textContent = formatoMoneda(res.abonosProveedoresDia);
  if ($("caja-det-diferencia")) $("caja-det-diferencia").textContent = formatoMoneda(res.diferencia);

  const tbody = $("tabla-cierres-caja")?.querySelector("tbody");
  if (tbody) {
    tbody.innerHTML = state.cierresCaja.length
      ? state.cierresCaja.map((c) => `
        <tr>
          <td>${c.fechaCorta || c.fecha}</td>
          <td>${formatoMoneda(c.cajaInicial)}</td>
          <td>${formatoMoneda(c.ingresos)}</td>
          <td>${formatoMoneda(c.salidas)}</td>
          <td><strong>${formatoMoneda(c.esperado)}</strong></td>
          <td>${formatoMoneda(c.contado)}</td>
          <td>${formatoMoneda(c.diferencia)}</td>
        </tr>
      `).join("")
      : `<tr><td colspan="7">Aún no hay cierres de caja guardados.</td></tr>`;
  }
}

function renderizarGastosYResumen() {
  const tbodyGastos = $("tabla-gastos")?.querySelector("tbody");
  const totalGastosHist = state.gastos.reduce((a, b) => a + (parseFloat(b.monto) || 0), 0);
  if ($("total-gastos-label")) $("total-gastos-label").textContent = formatoMoneda(totalGastosHist);

  if (tbodyGastos) {
    tbodyGastos.innerHTML = state.gastos.length
      ? state.gastos.map((g) => `
        <tr>
          <td>${g.fecha || "-"}</td>
          <td>${g.descripcion || g.concepto || "-"}</td>
          <td>${formatoMoneda(g.monto)}</td>
        </tr>
      `).join("")
      : `<tr><td colspan="3">Sin gastos registrados.</td></tr>`;
  }

  renderizarProveedoresDeudas();
  renderizarCaja();

  const { iso } = obtenerFechaHoraActual();
  const ventasHoy = state.ventas.filter((v) => normalizarFechaISO(v.fecha) === iso);
  const gastosHoy = state.gastos.filter((g) => normalizarFechaISO(g.fecha) === iso);

  const totalVentas = ventasHoy.reduce((a, b) => a + (parseFloat(b.total) || 0), 0);
  const totalGanancia = ventasHoy.reduce((a, b) => a + (parseFloat(b.ganancia) || 0), 0);
  const totalCreditos = state.clientes.reduce((a, b) => a + (parseFloat(b.deuda_total) || 0), 0);
  const totalGastos = gastosHoy.reduce((a, b) => a + (parseFloat(b.monto) || 0), 0);

  if ($("kpi-ventas-hoy")) $("kpi-ventas-hoy").textContent = formatoMoneda(totalVentas);
  if ($("kpi-ganancia-hoy")) $("kpi-ganancia-hoy").textContent = formatoMoneda(totalGanancia);
  if ($("kpi-creditos-pendientes")) $("kpi-creditos-pendientes").textContent = formatoMoneda(totalCreditos);
  if ($("kpi-gastos-hoy")) $("kpi-gastos-hoy").textContent = formatoMoneda(totalGastos);

  if ($("lista-stock-bajo")) {
    const bajos = state.productos.filter((p) => (parseFloat(p.stock) || 0) <= 5);
    $("lista-stock-bajo").innerHTML = bajos.length
      ? bajos.map((p) => `<li>⚠️ <strong>${p.nombre}</strong>: quedan ${formatoNumero(p.stock)}</li>`).join("")
      : `<li class="muted">Sin alertas pendientes por cargar.</li>`;
  }

  if ($("lista-por-vencer")) {
    const conFecha = state.productos.filter((p) => p.fecha_vencimiento);
    $("lista-por-vencer").innerHTML = conFecha.length
      ? conFecha.map((p) => `<li>📅 <strong>${p.nombre}</strong>: vence el ${p.fecha_vencimiento}</li>`).join("")
      : `<li class="muted">Sin fechas críticas por cargar.</li>`;
  }
}

const NOMBRES_MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
];

function filtrarPorRangoYMes(lista) {
  const desde = ($("rep-fecha-desde")?.value || "").trim();
  const hasta = ($("rep-fecha-hasta")?.value || "").trim();
  const mesSel = ($("rep-mes-filtro")?.value || "").trim();

  return lista.filter((item) => {
    const iso = normalizarFechaISO(item.fecha);
    if (!iso) return false;
    if (desde && iso < desde) return false;
    if (hasta && iso > hasta) return false;
    if (mesSel && !iso.startsWith(mesSel)) return false;
    return true;
  });
}

function obtenerDatosReporte(tipo) {
  const ventasFiltradas = filtrarPorRangoYMes(state.ventas)
    .slice()
    .sort((a, b) => normalizarFechaISO(a.fecha).localeCompare(normalizarFechaISO(b.fecha)));

  const gastosFiltrados = filtrarPorRangoYMes(state.gastos)
    .slice()
    .sort((a, b) => normalizarFechaISO(a.fecha).localeCompare(normalizarFechaISO(b.fecha)));

  const mesSel = ($("rep-mes-filtro")?.value || "").trim();
  const desde = ($("rep-fecha-desde")?.value || "").trim();
  const hasta = ($("rep-fecha-hasta")?.value || "").trim();

  let subEtiqueta = "";
  if (mesSel) subEtiqueta = ` (${mesSel})`;
  else if (desde || hasta) subEtiqueta = ` (${desde || "Inicio"} a ${hasta || "Hoy"})`;

  if (tipo === "ganancia-cliente") {
    const porCliente = {};

    const asegurarCliente = (nombreRaw) => {
      const nombre = (nombreRaw || "Público General").trim() || "Público General";
      const key = nombre.toLowerCase();
      if (!porCliente[key]) {
        porCliente[key] = {
          nombre,
          compras: 0,
          creditoDado: 0,
          cancelado: 0,
          saldoActual: 0,
          ganancia: 0
        };
      }
      return porCliente[key];
    };

    state.clientes.forEach((c) => {
      const reg = asegurarCliente(c.nombre);
      reg.saldoActual = Math.max(0, parseFloat(c.deuda_total) || 0);
    });

    ventasFiltradas.forEach((v) => {
      const reg = asegurarCliente(v.cliente);
      const vt = Math.max(0, parseFloat(v.total) || 0);
      const gt = parseFloat(v.ganancia) || 0;
      reg.compras += vt;
      reg.ganancia += gt;
      if (String(v.condicion || "").toLowerCase() === "credito") {
        reg.creditoDado += vt;
      }
    });

    const movsFiltrados = filtrarPorRangoYMes(state.movimientosCredito);
    movsFiltrados.forEach((m) => {
      const reg = asegurarCliente(m.clienteNombre);
      const monto = Math.max(0, parseFloat(m.monto) || 0);
      const gan = parseFloat(m.ganancia) || 0;
      if (m.tipo === "FIADO") {
        reg.creditoDado += monto;
        reg.ganancia += gan;
      } else if (m.tipo === "ABONO") {
        reg.cancelado += monto;
      }
    });

    const ordenados = Object.values(porCliente).sort((a, b) => b.ganancia - a.ganancia);

    let sumCompras = 0;
    let sumCredito = 0;
    let sumCancelado = 0;
    let sumSaldo = 0;
    let sumGanancia = 0;

    const rows = ordenados.map((d) => {
      sumCompras += d.compras;
      sumCredito += d.creditoDado;
      sumCancelado += d.cancelado;
      sumSaldo += d.saldoActual;
      sumGanancia += d.ganancia;
      return [
        d.nombre,
        formatoMoneda(d.compras),
        formatoMoneda(d.creditoDado),
        formatoMoneda(d.cancelado),
        formatoMoneda(d.saldoActual),
        formatoMoneda(d.ganancia)
      ];
    });

    rows.push([
      "TOTAL",
      formatoMoneda(sumCompras),
      formatoMoneda(sumCredito),
      formatoMoneda(sumCancelado),
      formatoMoneda(sumSaldo),
      formatoMoneda(sumGanancia)
    ]);

    return {
      titulo: `Ganancia por Cliente (Detalle)${subEtiqueta}`,
      headers: ["Cliente", "Compras", "Crédito Dado", "Cancelado / Abono", "Saldo Pendiente", "Ganancia Total"],
      rows
    };
  }

  if (tipo === "ganancia-dia") {
    const porDia = {};
    ventasFiltradas.forEach((v) => {
      const iso = normalizarFechaISO(v.fecha) || "Sin fecha";
      if (!porDia[iso]) {
        porDia[iso] = { fechaTexto: formatoFechaMostrar(v), ventas: 0, ganancia: 0, cantBoletas: 0 };
      }
      porDia[iso].ventas += parseFloat(v.total) || 0;
      porDia[iso].ganancia += parseFloat(v.ganancia) || 0;
      porDia[iso].cantBoletas += 1;
    });

    const diasOrdenados = Object.keys(porDia).sort();
    let sumVentas = 0;
    let sumGan = 0;
    const rows = diasOrdenados.map((iso) => {
      const d = porDia[iso];
      sumVentas += d.ventas;
      sumGan += d.ganancia;
      return [d.fechaTexto, String(d.cantBoletas), formatoMoneda(d.ventas), formatoMoneda(d.ganancia)];
    });
    rows.push(["TOTAL", "", formatoMoneda(sumVentas), formatoMoneda(sumGan)]);

    return {
      titulo: `Ganancia Diaria (Por Fecha)${subEtiqueta}`,
      headers: ["Fecha", "N° Boletas", "Venta Total", "Ganancia del Día"],
      rows
    };
  }

  if (tipo === "ganancia-mes") {
    const porMes = {};
    ventasFiltradas.forEach((v) => {
      const iso = normalizarFechaISO(v.fecha);
      const ym = iso.length >= 7 ? iso.slice(0, 7) : "Sin mes";
      if (!porMes[ym]) {
        const [y, m] = ym.split("-");
        const nombreMes = NOMBRES_MESES[Number(m) - 1] || ym;
        porMes[ym] = { etiqueta: y ? `${nombreMes} ${y}` : ym, ventas: 0, ganancia: 0 };
      }
      porMes[ym].ventas += parseFloat(v.total) || 0;
      porMes[ym].ganancia += parseFloat(v.ganancia) || 0;
    });

    const mesesOrdenados = Object.keys(porMes).sort();
    let sumVentas = 0;
    let sumGan = 0;
    const rows = mesesOrdenados.map((ym) => {
      const d = porMes[ym];
      sumVentas += d.ventas;
      sumGan += d.ganancia;
      return [d.etiqueta, formatoMoneda(d.ventas), formatoMoneda(d.ganancia)];
    });
    rows.push(["TOTAL GENERAL", formatoMoneda(sumVentas), formatoMoneda(sumGan)]);

    return {
      titulo: `Ganancia Mensual (Todo el Mes)${subEtiqueta}`,
      headers: ["Mes", "Venta Total del Mes", "Ganancia Total del Mes"],
      rows
    };
  }

  if (tipo === "ganancia-2027") {
    let sumVentas2027 = 0;
    let sumGan2027 = 0;
    const rows = NOMBRES_MESES.map((nombreMes, idx) => {
      const mm = String(idx + 1).padStart(2, "0");
      const ym = `2027-${mm}`;
      const ventasMes = state.ventas.filter((v) => normalizarFechaISO(v.fecha).startsWith(ym));
      const vTot = ventasMes.reduce((a, b) => a + (parseFloat(b.total) || 0), 0);
      const gTot = ventasMes.reduce((a, b) => a + (parseFloat(b.ganancia) || 0), 0);
      sumVentas2027 += vTot;
      sumGan2027 += gTot;
      return [`${nombreMes} 2027`, formatoMoneda(vTot), formatoMoneda(gTot)];
    });
    rows.push(["TOTAL AÑO 2027", formatoMoneda(sumVentas2027), formatoMoneda(sumGan2027)]);

    return {
      titulo: "Ganancia Año 2027 (Enero a Diciembre)",
      headers: ["Mes (2027)", "Venta Total", "Ganancia Total"],
      rows
    };
  }

  if (tipo === "ganancias") {
    let sumVentas = 0;
    let sumGan = 0;
    const rows = ventasFiltradas.map((v) => {
      const vt = parseFloat(v.total) || 0;
      const gt = parseFloat(v.ganancia) || 0;
      sumVentas += vt;
      sumGan += gt;
      return [
        v.numero || "-",
        formatoFechaMostrar(v),
        v.cliente || "Público General",
        formatoMoneda(vt),
        formatoMoneda(gt)
      ];
    });
    rows.push(["TOTAL", "", "", formatoMoneda(sumVentas), formatoMoneda(sumGan)]);

    return {
      titulo: `Reporte de Ganancias (Detalle)${subEtiqueta}`,
      headers: ["Boleta", "Fecha", "Cliente", "Venta Total", "Ganancia"],
      rows
    };
  }

  if (tipo === "gastos") {
    let sumGastos = 0;
    const rows = gastosFiltrados.map((g) => {
      const m = parseFloat(g.monto) || 0;
      sumGastos += m;
      return [
        formatoFechaMostrar(g),
        g.descripcion || g.concepto || "-",
        formatoMoneda(m)
      ];
    });
    rows.push(["TOTAL", "", formatoMoneda(sumGastos)]);

    return {
      titulo: `Reporte de Gastos${subEtiqueta}`,
      headers: ["Fecha", "Descripción", "Monto"],
      rows
    };
  }

  if (tipo === "top") {
    const conteo = {};
    let sumCant = 0;
    let sumTot = 0;
    ventasFiltradas.forEach((v) => {
      (v.items || []).forEach((i) => {
        const key = i.descripcion;
        if (!conteo[key]) conteo[key] = { cant: 0, total: 0 };
        conteo[key].cant += parseFloat(i.cantidad) || 0;
        conteo[key].total += parseFloat(i.subtotal) || 0;
      });
    });
    const ordenados = Object.entries(conteo).sort((a, b) => b[1].cant - a[1].cant);
    const rows = ordenados.map(([nombre, d]) => {
      sumCant += d.cant;
      sumTot += d.total;
      return [nombre, formatoNumero(d.cant), formatoMoneda(d.total)];
    });
    rows.push(["TOTAL", formatoNumero(sumCant), formatoMoneda(sumTot)]);

    return {
      titulo: `Top Productos Más Vendidos${subEtiqueta}`,
      headers: ["Producto", "Cantidad Vendida", "Total Vendido"],
      rows
    };
  }

  let sumVentas = 0;
  const rows = ventasFiltradas.map((v) => {
    const vt = parseFloat(v.total) || 0;
    sumVentas += vt;
    return {
      id: v.id,
      celdas: [
        v.numero || "-",
        formatoFechaMostrar(v),
        v.cliente || "Público General",
        v.condicion || "Contado",
        formatoMoneda(vt)
      ]
    };
  });
  rows.push({
    esTotal: true,
    celdas: ["TOTAL", "", "", "", formatoMoneda(sumVentas)]
  });

  return {
    titulo: `Reporte de Ventas${subEtiqueta}`,
    headers: ["Boleta", "Fecha", "Cliente", "Condición", "Total", "Acción"],
    rows
  };
}

function marcarBotonReporteActivo(tipo) {
  const mapaBotones = {
    ventas: "btn-rep-ventas",
    ganancias: "btn-rep-ganancias",
    "ganancia-dia": "btn-rep-ganancia-dia",
    "ganancia-mes": "btn-rep-ganancia-mes",
    "ganancia-2027": "btn-rep-ganancia-2027",
    gastos: "btn-rep-gastos",
    top: "btn-rep-top",
    "ganancia-cliente": "btn-rep-ganancia-cliente"
  };

  Object.values(mapaBotones).forEach((idBtn) => {
    const el = $(idBtn);
    if (!el) return;
    const activo = idBtn === mapaBotones[tipo];
    el.classList.toggle("btn-primary", activo);
    el.classList.toggle("btn-outline", !activo);
  });
}

function renderizarReporte(tipo = "ventas") {
  state.reporteActual = tipo;
  marcarBotonReporteActivo(tipo);

  const tabla = $("tabla-reportes");
  if (!tabla) return;
  const datos = obtenerDatosReporte(tipo);
  if ($("titulo-reporte-activo")) $("titulo-reporte-activo").textContent = datos.titulo;

  const thead = tabla.querySelector("thead");
  const tbody = tabla.querySelector("tbody");
  if (thead) {
    thead.innerHTML = `<tr>${datos.headers.map((h) => `<th>${h}</th>`).join("")}</tr>`;
  }

  if (tbody) {
    if (!datos.rows.length) {
      tbody.innerHTML = `<tr><td colspan="${datos.headers.length}">Sin registros para mostrar.</td></tr>`;
      return;
    }

    tbody.innerHTML = datos.rows.map((r, idx) => {
      if (tipo === "ventas") {
        if (r.esTotal) {
          return `<tr style="background:#e8f2fc; font-weight:800;">${r.celdas.map((c) => `<td>${c}</td>`).join("")}<td></td></tr>`;
        }
        return `
          <tr>
            ${r.celdas.map((c) => `<td>${c}</td>`).join("")}
            <td><button type="button" class="btn btn-danger" onclick="anularVentaGuardada(${r.id})">Cancelar</button></td>
          </tr>
        `;
      }

      const esTotal = idx === datos.rows.length - 1 && String(r[0] || "").startsWith("TOTAL");
      const estilo = esTotal ? ` style="background:#e8f2fc; font-weight:800;"` : "";
      return `<tr${estilo}>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`;
    }).join("");
  }
}

function aplanarFilasParaExportar(datos) {
  if (state.reporteActual === "ventas") {
    return datos.rows.map((r) => (Array.isArray(r) ? r : r.celdas));
  }
  return datos.rows;
}

function exportarReporteExcel() {
  const datos = obtenerDatosReporte(state.reporteActual);
  const filas = aplanarFilasParaExportar(datos);
  const encabezados = state.reporteActual === "ventas" ? datos.headers.slice(0, -1) : datos.headers;
  if (window.XLSX) {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([encabezados, ...filas]);
    XLSX.utils.book_append_sheet(wb, ws, "Reporte");
    XLSX.writeFile(wb, `Reporte_Comercial_Melida_${state.reporteActual}.xlsx`);
  } else {
    exportarReporteCSV();
  }
}

function exportarReporteCSV() {
  const datos = obtenerDatosReporte(state.reporteActual);
  const filas = aplanarFilasParaExportar(datos);
  const encabezados = state.reporteActual === "ventas" ? datos.headers.slice(0, -1) : datos.headers;
  const lineas = [encabezados, ...filas].map((fila) =>
    fila.map((celda) => `"${String(celda).replace(/"/g, '""')}"`).join(",")
  );
  const blob = new Blob([lineas.join("\n")], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `Reporte_Comercial_Melida_${state.reporteActual}.csv`;
  link.click();
}

function exportarReportePDF() {
  if (!window.jspdf?.jsPDF) {
    window.print();
    return;
  }
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  const datos = obtenerDatosReporte(state.reporteActual);
  const filas = aplanarFilasParaExportar(datos);
  const encabezados = state.reporteActual === "ventas" ? datos.headers.slice(0, -1) : datos.headers;
  doc.setFontSize(14);
  doc.text(`COMERCIAL MELIDA - ${datos.titulo}`, 14, 18);
  if (doc.autoTable) {
    doc.autoTable({
      startY: 24,
      head: [encabezados],
      body: filas,
      headStyles: { fillColor: [11, 46, 89] },
      didParseCell: (data) => {
        if (data.section === "body" && data.row.index === filas.length - 1) {
          data.cell.styles.fontStyle = "bold";
          data.cell.styles.fillColor = [232, 242, 252];
        }
      }
    });
  }
  doc.save(`Reporte_Comercial_Melida_${state.reporteActual}.pdf`);
}

function actualizarTodaLaVista() {
  poblarSelectProductosVenta();
  renderizarInventario();
  renderizarClientes();
  renderizarCarritoYBoleta();
  renderizarGastosYResumen();
  if ($("sec-reportes") && !$("sec-reportes").classList.contains("hidden")) {
    renderizarReporte(state.reporteActual);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  $("login-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = ($("login-email")?.value || "").trim();
    const password = $("login-password")?.value || "";
    if ($("login-error")) {
      $("login-error").textContent = "";
      $("login-error").classList.add("hidden");
    }

    if (!email || !password) {
      if ($("login-error")) {
        $("login-error").textContent = "Ingrese su correo y contraseña.";
        $("login-error").classList.remove("hidden");
      }
      return;
    }

    if (sb && navigator.onLine) {
      try {
        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        if (!error && data?.user) {
          activarApp(data.user.email || email);
          return;
        }
      } catch (err) {
        console.warn("Aviso al conectar con Supabase, usando acceso local:", err);
      }
    }

    if (email.toLowerCase() === "usermelida@13.com" || email.includes("@")) {
      activarApp(email);
    } else if ($("login-error")) {
      $("login-error").textContent = "Correo o contraseña incorrectos.";
      $("login-error").classList.remove("hidden");
    }
  });

  $("btn-logout")?.addEventListener("click", async () => {
    if (sb) {
      try {
        await sb.auth.signOut();
      } catch (err) {
        console.warn("Cierre de sesión local:", err);
      }
    }
    location.reload();
  });

  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const seccion = btn.dataset.section || btn.dataset.target;
      if (seccion) cambiarModulo(seccion);
    });
  });

  $("btn-modo-menor")?.addEventListener("click", () => cambiarModoVenta("MENOR"));
  $("btn-modo-mayor")?.addEventListener("click", () => cambiarModoVenta("MAYOR"));
  $("venta-categoria")?.addEventListener("change", poblarSelectProductosVenta);
  $("venta-producto")?.addEventListener("change", alSeleccionarProductoVenta);
  $("venta-presentacion")?.addEventListener("change", alSeleccionarProductoVenta);
  $("venta-cantidad")?.addEventListener("input", recalcularPreviewVenta);
  $("venta-precio-compra")?.addEventListener("input", recalcularPreviewVenta);
  $("venta-precio-venta")?.addEventListener("input", recalcularPreviewVenta);
  $("venta-cliente")?.addEventListener("change", renderizarCarritoYBoleta);

  $("btn-agregar-item")?.addEventListener("click", agregarItemCarrito);
  $("btn-guardar-venta")?.addEventListener("click", guardarVenta);
  $("btn-cancelar-venta")?.addEventListener("click", cancelarVentaActual);

  $("btn-imprimir-boleta")?.addEventListener("click", imprimirBoleta);
  $("btn-descargar-pdf")?.addEventListener("click", descargarBoletaPDF);
  $("btn-modo-ticket")?.addEventListener("click", alternarModoTicket);
  $("btn-whatsapp-boleta")?.addEventListener("click", enviarBoletaWhatsApp);

  $("form-producto")?.addEventListener("submit", guardarProducto);
  $("btn-cancelar-edicion-prod")?.addEventListener("click", cancelarEdicionProducto);
  $("prod-presentacion")?.addEventListener("change", actualizarSugerenciaContenidoInventario);
  $("prod-stock")?.addEventListener("input", recalcularPreviewInventario);
  $("prod-contenido")?.addEventListener("input", recalcularPreviewInventario);
  $("prod-precio-compra")?.addEventListener("input", recalcularPreviewInventario);
  $("prod-precio-mayor")?.addEventListener("input", recalcularPreviewInventario);
  $("prod-precio-docena")?.addEventListener("input", recalcularPreviewInventario);
  $("prod-precio-venta")?.addEventListener("input", recalcularPreviewInventario);
  $("buscar-producto")?.addEventListener("input", renderizarInventario);
  $("btn-calcular-capital-inv")?.addEventListener("click", () => actualizarResumenCapitalInventario(true));

  $("form-cliente")?.addEventListener("submit", guardarCliente);
  $("credito-cliente")?.addEventListener("change", actualizarSaldoSeleccionadoCredito);
  $("btn-registrar-fiado")?.addEventListener("click", () => aplicarMovimientoCredito("FIADO"));
  $("btn-registrar-abono")?.addEventListener("click", () => aplicarMovimientoCredito("ABONO"));
  $("btn-enviar-cuenta-wa")?.addEventListener("click", enviarCuentaClienteWhatsApp);

  document.querySelectorAll(".btn-quick-fiado").forEach((btn) => {
    btn.addEventListener("click", () => {
      const monto = parseFloat(btn.dataset.monto) || 0;
      if (monto > 0) aplicarMovimientoCredito("FIADO", monto);
    });
  });

  $("form-gasto")?.addEventListener("submit", guardarGasto);
  $("form-proveedor-deuda")?.addEventListener("submit", guardarDeudaProveedor);
  $("btn-abonar-proveedor")?.addEventListener("click", () => registrarAbonoProveedor());

  $("form-caja-apertura")?.addEventListener("submit", guardarCajaInicial);
  $("btn-cerrar-caja-dia")?.addEventListener("click", registrarCierreCaja);
  $("caja-fecha")?.addEventListener("change", () => {
    const iso = normalizarFechaISO($("caja-fecha")?.value) || obtenerFechaHoraActual().iso;
    if ($("caja-inicial")) {
      const guardado = state.cajaInicialPorFecha[iso];
      $("caja-inicial").value = (guardado !== undefined ? parseFloat(guardado) : 60).toFixed(2);
    }
    renderizarCaja();
  });
  $("caja-inicial")?.addEventListener("input", renderizarCaja);
  $("caja-contado-real")?.addEventListener("input", renderizarCaja);

  $("btn-rep-ventas")?.addEventListener("click", () => renderizarReporte("ventas"));
  $("btn-rep-ganancias")?.addEventListener("click", () => renderizarReporte("ganancias"));
  $("btn-rep-ganancia-dia")?.addEventListener("click", () => renderizarReporte("ganancia-dia"));
  $("btn-rep-ganancia-mes")?.addEventListener("click", () => renderizarReporte("ganancia-mes"));
  $("btn-rep-ganancia-2027")?.addEventListener("click", () => renderizarReporte("ganancia-2027"));
  $("btn-rep-gastos")?.addEventListener("click", () => renderizarReporte("gastos"));
  $("btn-rep-top")?.addEventListener("click", () => renderizarReporte("top"));
  $("btn-rep-ganancia-cliente")?.addEventListener("click", () => renderizarReporte("ganancia-cliente"));

  $("rep-fecha-desde")?.addEventListener("change", () => renderizarReporte(state.reporteActual));
  $("rep-fecha-hasta")?.addEventListener("change", () => renderizarReporte(state.reporteActual));
  $("rep-mes-filtro")?.addEventListener("change", () => renderizarReporte(state.reporteActual));

  $("btn-rep-hoy")?.addEventListener("click", () => {
    const hoy = obtenerFechaHoraActual().iso;
    if ($("rep-fecha-desde")) $("rep-fecha-desde").value = hoy;
    if ($("rep-fecha-hasta")) $("rep-fecha-hasta").value = hoy;
    if ($("rep-mes-filtro")) $("rep-mes-filtro").value = "";
    renderizarReporte(state.reporteActual);
  });

  $("btn-rep-limpiar-filtro")?.addEventListener("click", () => {
    if ($("rep-fecha-desde")) $("rep-fecha-desde").value = "";
    if ($("rep-fecha-hasta")) $("rep-fecha-hasta").value = "";
    if ($("rep-mes-filtro")) $("rep-mes-filtro").value = "";
    renderizarReporte(state.reporteActual);
  });

  $("btn-export-excel")?.addEventListener("click", exportarReporteExcel);
  $("btn-export-csv")?.addEventListener("click", exportarReporteCSV);
  $("btn-export-pdf")?.addEventListener("click", exportarReportePDF);

  actualizarModoFormularioProducto();
  recalcularPreviewInventario();
  renderizarCaja();
});

function normalizarEstadoMelida() {
  state.productos = Array.isArray(state.productos) ? state.productos : [];
  state.clientes = Array.isArray(state.clientes) ? state.clientes : [];
  state.ventas = Array.isArray(state.ventas) ? state.ventas : [];
  state.gastos = Array.isArray(state.gastos) ? state.gastos : [];
  state.proveedoresDeudas = Array.isArray(state.proveedoresDeudas) ? state.proveedoresDeudas : [];
  state.movimientosCredito = Array.isArray(state.movimientosCredito) ? state.movimientosCredito : [];
  state.cierresCaja = Array.isArray(state.cierresCaja) ? state.cierresCaja : [];
  state.cajaInicialPorFecha =
    state.cajaInicialPorFecha && typeof state.cajaInicialPorFecha === "object"
      ? state.cajaInicialPorFecha
      : {};

  state.clientes = state.clientes.map((c) => ({
    ...c,
    deuda_total: Math.max(0, parseFloat(c.deuda_total) || 0)
  }));
}

function importarRespaldoJSON(data) {
  if (!data || typeof data !== "object") {
    alert("Archivo de respaldo inválido.");
    return;
  }
  const getArr = (k1, k2) =>
    Array.isArray(data[k1]) ? data[k1] : Array.isArray(data[k2]) ? data[k2] : null;

  const prod = getArr("cm_productos", "productos");
  const cli = getArr("cm_clientes", "clientes");
  const ven = getArr("cm_ventas", "ventas");
  const gas = getArr("cm_gastos", "gastos");
  const prov = getArr("cm_proveedores_deudas", "proveedoresDeudas");
  const mov = getArr("cm_mov_credito", "movimientosCredito");
  const cierres = getArr("cm_cierres_caja", "cierresCaja");

  if (prod) state.productos = prod;
  if (cli) state.clientes = cli;
  if (ven) state.ventas = ven;
  if (gas) state.gastos = gas;
  if (prov) state.proveedoresDeudas = prov;
  if (mov) state.movimientosCredito = mov;
  if (cierres) state.cierresCaja = cierres;

  const cajaIni = data.cm_caja_inicial || data.cajaInicialPorFecha;
  if (cajaIni && typeof cajaIni === "object") {
    state.cajaInicialPorFecha = cajaIni;
  }

  normalizarEstadoMelida();
  guardarDatosLocales();
  actualizarTodaLaVista();
  alert(
    `Respaldo cargado:\n• Productos: ${state.productos.length}\n• Clientes: ${state.clientes.length}\n• Ventas: ${state.ventas.length}\n• Mov. Crédito: ${state.movimientosCredito.length}\n• Gastos: ${state.gastos.length}`
  );
}
function abrirSelectorRespaldoMelida() {
  const inp = document.createElement("input");
  inp.type = "file";
  inp.accept = ".json";
  inp.onchange = async () => {
    if (!inp.files || !inp.files[0]) return;
    const txt = await inp.files[0].text();
    importarRespaldoJSON(JSON.parse(txt));
  };
  inp.click();
}

window.importarRespaldoJSON = importarRespaldoJSON;
window.abrirSelectorRespaldoMelida = abrirSelectorRespaldoMelida;

const PRESENTACIONES_PROFORMA = {
  UNIDAD: "UNIDAD",
  UND: "UNIDAD",
  SACO: "SACO",
  PAQUETE: "PAQUETE",
  PAQ: "PAQUETE",
  DOCENA: "DOCENA",
  DOC: "DOCENA",
  CAJA: "CAJA",
  JAVA: "JAVA",
  CASILLERO: "CASILLERO",
  KILO: "KILO",
  KG: "KILO"
};

function normalizarPresentacionProforma(valor = "") {
  const clave = String(valor || "").trim().toUpperCase();
  return PRESENTACIONES_PROFORMA[clave] || clave;
}

function formatearDescripcionConPresentacion(item = {}) {
  const base = String(item.nombre || item.descripcion || "")
    .replace(/\b15\s*KG\b/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  const pres = normalizarPresentacionProforma(
    item.presentacion || item.unidad || item.modo || item.empaque || ""
  );

  if (!pres) return base;
  const regexPres = new RegExp(`\\b${pres}S?\\b`, "i");
  return regexPres.test(base) ? base : `${pres} ${base}`.trim();
}

function asegurarCabeceraProformaLimpia(ticketHost) {
  if (!ticketHost) return;

  const giroEl = ticketHost.querySelector("#tkGiro, .tk-giro, .ticket-giro");
  if (giroEl) {
    giroEl.textContent = "VENTA DE ABARROTES, BEBIDAS Y GOLOSINAS AL POR MAYOR Y MENOR";
  }

  // Evita repetir PROFORMA debajo del celular en la cabecera
  ticketHost.querySelectorAll(".tk-cabecera-proforma, .proforma-subtitulo").forEach((el) => {
    el.remove();
  });

  const footerEl = ticketHost.querySelector("#tkFooter, .tk-footer, .ticket-footer");
  if (footerEl) {
    footerEl.style.maxWidth = "100%";
    footerEl.style.padding = "6px 10px";
    footerEl.style.fontSize = "12px";
    footerEl.style.whiteSpace = "normal";
    footerEl.style.overflow = "visible";
    footerEl.style.textAlign = "center";
    footerEl.innerHTML = `
      <div>¡Muchas gracias por su preferencia!</div>
      <div>Vuelva pronto</div>
    `;
  }
}

function asegurarTablaOrdenProforma(ticketHost) {
  const theadRow = ticketHost?.querySelector("thead tr");
  if (theadRow) {
    theadRow.innerHTML = `
      <th style="text-align:center;">Cant.</th>
      <th style="text-align:left;">Descripción</th>
      <th style="text-align:right;">P. Unit.</th>
      <th style="text-align:right;">Importe</th>
    `;
  }
}

function rellenarTicketProforma(venta = {}) {
  const setTxt = (id, val) => {
    const el = document.getElementById(id);
    if (el && val !== undefined && val !== null) el.textContent = String(val);
  };

  const clienteLive = String(
    venta.cliente ||
    document.getElementById("venta-cliente")?.value ||
    document.getElementById("cliente-venta")?.value ||
    "PÚBLICO GENERAL"
  ).trim();
  const dirLive = String(
    venta.direccion ||
    document.getElementById("dir-proforma-custom")?.value ||
    document.getElementById("venta-direccion")?.value ||
    ""
  ).trim();
  setTxt("tkCliente", clienteLive);
  setTxt("tkDireccion", dirLive);
  

  const ticketHost =
    document.getElementById("tkLogo")?.parentElement ||
    document.getElementById("ticketProforma") ||
    document.querySelector(".ticket-proforma, .boleta-preview");

  asegurarCabeceraProformaLimpia(ticketHost);
  asegurarTablaOrdenProforma(ticketHost);

  const logoTicket =
    document.getElementById("tkLogo") ||
    (() => {
      const img = document.createElement("img");
      img.id = "tkLogo";
      img.alt = "Comercial Melida";
      img.style.cssText = "display:block;width:48px;height:auto;margin:0 auto 6px;";
      if (ticketHost) ticketHost.prepend(img);
      return img;
    })();
  if (logoTicket) logoTicket.src = "./carrito.jpeg";

  const tbody = document.getElementById("tkItems");
  const items = Array.isArray(venta.items) ? venta.items : [];
  let total = 0;

  if (tbody) {
    tbody.innerHTML = items
      .map((it) => {
        const cantNum = Number(it.cantidad ?? it.cant ?? 0);
        const pu = Number(it.precio ?? it.precioUnitario ?? 0);
        const imp = Number(it.subtotal ?? cantNum * pu);
        total += imp;

        return `
          <tr>
            <td style="text-align:center;">${cantNum.toFixed(1)}</td>
            <td>${formatearDescripcionConPresentacion(it)}</td>
            <td style="text-align:right;">S/ ${pu.toFixed(2)}</td>
            <td style="text-align:right;">S/ ${imp.toFixed(2)}</td>
          </tr>
        `;
      })
      .join("");
  }

  setTxt("tkTotal", `S/ ${Number(venta.total ?? total).toFixed(2)}`);
}

function obtenerDatosPNGProforma() {
  return {
    tienda: "COMERCIAL MELIDA",
    giro: "VENTA DE ABARROTES , BEBIDAS  Y GOLOSINAS",
  modalidadTienda: "AL POR MAYOR Y MENOR",
  direccionTienda: "Calle Garcilazo N° 112",
  ubigeoTienda: "Loreto, Alto Amazonas, Yurimaguas",
  celularTienda: "Cel. 944 850 197",
    
    numero: String(document.getElementById("tkNumero")?.textContent || "").trim(),
    fecha: String(document.getElementById("tkFecha")?.textContent || "").trim(),
    hora: String(document.getElementById("tkHora")?.textContent || "").trim(),
    cliente: String(
      document.getElementById("venta-cliente")?.value ||
      document.getElementById("cliente-venta")?.value ||
      document.getElementById("tkCliente")?.textContent ||
      "PÚBLICO GENERAL"
    ).trim() || "PÚBLICO GENERAL",
    direccionCliente: String(
      document.getElementById("dir-proforma-custom")?.value ||
      document.getElementById("venta-direccion")?.value ||
      document.getElementById("tkDireccion")?.textContent ||
      ""
    ).trim(),
    
    total: String(document.getElementById("tkTotal")?.textContent || "S/ 0.00").trim(),
    pie1: "¡Muchas gracias por su preferencia!",
    pie2: "Vuelva pronto"
  };
}

window.rellenarTicketProforma = rellenarTicketProforma;

window.editarDireccionProforma = function () {
  const input = document.getElementById("dir-proforma-custom");
  const actual = String(input?.value || "").trim();
  const nueva = prompt("Dirección para la proforma PNG:", actual);
  if (nueva === null) return;
  if (input) input.value = nueva.trim();
  const tkDir = document.getElementById("tkDireccion");
  if (tkDir) tkDir.textContent = nueva.trim();
};

async function descargarTicketPNG() {
  const nodo =
    document.getElementById("ticketProforma") ||
    document.querySelector(".ticket-proforma, .boleta-preview");

  if (!nodo || typeof html2canvas === "undefined") {
    alert("No se encontró el ticket o html2canvas.");
    return;
  }

  const prevDisplay = nodo.style.display;
  const prevOverflow = nodo.style.overflow;
  nodo.style.display = "block";
  nodo.style.overflow = "visible";

  try {
    const canvas = await html2canvas(nodo, {
      scale: 2,
      backgroundColor: "#ffffff",
      useCORS: true,
      scrollX: 0,
      scrollY: 0
    });

    const enlace = document.createElement("a");
    const num = String(
      document.getElementById("tkNumero")?.textContent || "0000"
    ).trim();
    enlace.download = `Proforma_${num}_Comercial_Melida.png`;
    enlace.href = canvas.toDataURL("image/png");
    enlace.click();
  } catch (err) {
    console.error("Error al generar PNG:", err);
    alert("No se pudo descargar el PNG.");
  } finally {
    nodo.style.display = prevDisplay;
    nodo.style.overflow = prevOverflow;
  }
}
function abreviarPresentacion(pres) {
  const limpio = String(pres || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  const mapa = {
    paquete: "PAQ.",
    paq: "PAQ.",
    "paq.": "PAQ.",
    "medio paquete": "1/2 PAQ.",
    caja: "CAJ.",
    caj: "CAJ.",
    "caj.": "CAJ.",
    "media caja": "1/2 CAJ.",
    saco: "SAC.",
    sacos: "SAC.",
    "medio saco": "1/2 SAC.",
    display: "DISP.",
    disp: "DISP.",
    "disp.": "DISP.",
   ciento: "CTO.",
    "medio ciento": "1/2 CTO.",
    
    unidad: "UND.",
    und: "UND.",
    "und.": "UND.",
    docena: "DOC.",
    doc: "DOC.",
    "doc.": "DOC.",
    "media docena": "1/2 DOC.",
    jaba: "JAB.",
    "jaba completa": "JAB.",
    java: "JAB.",
    "media jaba": "1/2 JAB.",
    "media java": "1/2 JAB.",
    
    casillero: "CAS.",
    cas: "CAS.",
    "six pack": "SIX PACK",
    "six-pack": "SIX PACK",
    sixpack: "SIX PACK",
    bolsa: "BOL.",
    bol: "BOL.",
    "bol.": "BOL.",
    millar: "MILL.",
    "medio millar": "1/2 MILL.",
    
    kilo: "KG",
    kilogramo: "KG",
    kg: "KG",
    tira: "TIRA",
    botella: "BOT."
  };
    
  return mapa[limpio] || String(pres || "").trim().toUpperCase();
}
function limpiarDescripcionProducto(texto) {
  return (texto || "")
    .toUpperCase()
    .replace(/\b(MEDIO|MEDIA)\s+(PAQUETE|PAQ\.?|SACO|CAJA|CAJ\.?|DOCENA|TIRA)\b/g, "$2")
    .replace(/\s+/g, " ")
    .trim();
}

function parseCantidad(valor) {
  const num = parseFloat(String(valor).replace(",", "."));
  return isNaN(num) || num <= 0 ? 1 : num;
}

function numeroALetrasSoles(monto) {
  const num = Number(monto) || 0;
  const entero = Math.floor(num);
  const centavos = Math.round((num - entero) * 100);
  const centStr = String(centavos).padStart(2, "0");

  const unidades = ["", "UN", "DOS", "TRES", "CUATRO", "CINCO", "SEIS", "SIETE", "OCHO", "NUEVE"];
  const especiales = ["DIEZ", "ONCE", "DOCE", "TRECE", "CATORCE", "QUINCE", "DIECISEIS", "DIECISIETE", "DIECIOCHO", "DIECINUEVE"];
  const decenas = ["", "", "VEINTE", "TREINTA", "CUARENTA", "CINCUENTA", "SESENTA", "SETENTA", "OCHENTA", "NOVENTA"];
  const centenas = ["", "CIENTO", "DOSCIENTOS", "TRESCIENTOS", "CUATROCIENTOS", "QUINIENTOS", "SEISCIENTOS", "SETECIENTOS", "OCHOCIENTOS", "NOVECIENTOS"];

  function convertirMenor1000(n) {
    if (n === 0) return "";
    if (n === 100) return "CIEN";
    let texto = "";
    const c = Math.floor(n / 100);
    const resto = n % 100;
    if (c > 0) texto += centenas[c] + (resto > 0 ? " " : "");
    if (resto >= 10 && resto <= 19) {
      texto += especiales[resto - 10];
    } else if (resto >= 21 && resto <= 29) {
      texto += "VEINTI" + unidades[resto - 20];
    } else {
      const d = Math.floor(resto / 10);
      const u = resto % 10;
      if (d > 0) texto += decenas[d] + (u > 0 ? " Y " : "");
      if (u > 0) texto += unidades[u];
    }
    return texto.trim();
  }

  let letras = "";
  if (entero === 0) {
    letras = "CERO";
  } else {
    const miles = Math.floor(entero / 1000);
    const restoMiles = entero % 1000;
    if (miles === 1) letras += "MIL";
    else if (miles > 1) letras += convertirMenor1000(miles) + " MIL";
    if (restoMiles > 0) letras += (letras ? " " : "") + convertirMenor1000(restoMiles);
  }

  return `SON: ${letras} CON ${centStr}/100 SOLES`;
}
window.descargarBoletaActualPNG = async function () {
  const el = document.getElementById("ticketProforma");
  if (!el || typeof html2canvas !== "function") {
    alert("No se encontró el ticket o html2canvas.");
    return;
  }

  const getTxt = (id) => (document.getElementById(id)?.textContent || "").trim();
  const carrito =
    typeof state !== "undefined" && Array.isArray(state.carritoVenta) && state.carritoVenta.length
      ? state.carritoVenta
      : (typeof state !== "undefined" && state.ultimaBoleta?.items) || [];

  const numeroRaw =
    getTxt("bol-numero") ||
    (typeof obtenerSiguienteNumeroBoleta === "function" ? obtenerSiguienteNumeroBoleta() : "") ||
    String((Number(state?.ultimaBoleta || 68) + 1)).padStart(4, "0");
  const numero = String(numeroRaw).replace(/[^\w-]/g, "") || "0069";

  const dirInput = (document.getElementById("dir-proforma-custom")?.value || "").trim();
  const direccion = dirInput;

  const ahora = new Date();
  const fechaObj = typeof obtenerFechaHoraActual === "function" ? obtenerFechaHoraActual() : null;
  const fecha = getTxt("bol-fecha") || fechaObj?.fecha || ahora.toLocaleDateString("es-PE");
  const hora =
    getTxt("bol-hora") ||
    fechaObj?.hora ||
    ahora.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" });
  const cliente = getTxt("bol-cliente") || "PÚBLICO GENERAL";
  const dirCliente = (
    document.getElementById("bol-direccion")?.value ||
    document.getElementById("dir-cliente")?.value ||
    getTxt("bol-direccion") ||
    direccion ||
    ""
  ).trim() || "—";

  const metaNode =
    document.getElementById("ticketMeta") || document.getElementById("tkMeta");

  if (metaNode) {
    const tieneCabeceraMeta =
      metaNode.innerHTML.includes("PROFORMA") ||
      metaNode.innerHTML.includes("Cliente:");

    if (!tieneCabeceraMeta) {
      metaNode.innerHTML = `
        <div>PROFORMA N° ${numero}</div>
        <div>Fecha: ${fecha} | Hora: ${hora}</div>
        <div>Cliente: ${cliente}</div>
        <div>Dirección: ${dirCliente}</div>`;
    } else if (!metaNode.innerHTML.includes("Dirección:")) {
      metaNode.innerHTML += `<div>Dirección: ${dirCliente}</div>`;
    }
  }
  const items = carrito.map((it) => {
  const cantidad = parseCantidad(it.cantidad ?? it.cant ?? 1);
  const precio = Number(it.precio ?? it.precioUnitario ?? 0) || 0;
  const nombreRaw = it.nombre || it.descripcion || it.producto || "Producto";
  const nombre = limpiarDescripcionProducto(nombreRaw);
  const subtotal = Number((cantidad * precio).toFixed(2));

  return {
    cantidad,
    cantidadTexto: cantidad.toFixed(1),
    presentacion: it.presentacion || it.unidad || it.modo || it.empaque || "",
    nombre,
    precio,
    subtotal,
  };
});

  const total =
    parseFloat((getTxt("bol-total") || "0").replace(/[^\d.]/g, "")) ||
    items.reduce((s, it) => s + it.subtotal, 0);

  const datosActuales = { numero, fecha, hora, cliente, direccion, items, total };

  if (typeof window.rellenarTicketProforma === "function") {
    window.rellenarTicketProforma(datosActuales);
  }

  // Respaldo directo por si los IDs del HTML no coinciden con rellenarTicketProforma
  const setIfEmpty = (ids, html) => {
    for (const id of ids) {
      const node = document.getElementById(id);
      if (node && !node.textContent.trim() && !node.innerHTML.trim()) {
        node.innerHTML = html;
      }
    }
  };

  setIfEmpty(
    ["ticketMeta", "tkMeta"],
    `<div>PROFORMA N° ${numero}</div><div>Fecha: ${fecha} | Hora: ${hora}</div><div>Cliente: ${cliente}</div>${direccion ? `<div>Dir.: ${direccion}</div>` : ""}`
  );
  const itemsNode =
    document.getElementById("ticketItems") || document.getElementById("tkItems");

  if (itemsNode) {
    const filasHtml = items.length
      ? items
       .map((it) => {
          const cantTxt = Number(it.cantidad ?? 1).toFixed(1);
          const presCorto =
            typeof abreviarPresentacion === "function"
              ? abreviarPresentacion(it.presentacion)
              : String(it.presentacion || "").trim().toUpperCase();
          const presNorm = presCorto === "CAJ" ? "CAJ." : presCorto;
          const nombreBase = String(it.nombre || "").trim();
          const nombreLimpio = nombreBase.replace(/^CAJ(?!\.)\s*/i, "CAJ. ");
          const descTxt = nombreLimpio.toUpperCase().startsWith("CAJ.")
            ? nombreLimpio
            : [presNorm, nombreLimpio].filter(Boolean).join(" ");
           const descEspaciada = descTxt
          .replace(/\bCAJ\.\s*/i, "CAJ.&nbsp;")
          .replace(/\bPAQ\.\s*/i, "PAQ.&nbsp;")
          .replace(/\bSAC\.\s*/i, "SAC.&nbsp;")
          .replace(/\bBOL\.\s*/i, "BOL.&nbsp;")
          .replace(/\bMILL\.\s*/i, "MILL.&nbsp;")
          .replace(/\bDISP\.\s*/i, "DISP.&nbsp;")
          .replace(/\bCAS\.\s*/i, "CAS.&nbsp;")
          .replace(/\bJAB\.\s*/i, "JAB.&nbsp;")
         .replace(/\bCTO\.\s*/i, "CTO.&nbsp;")
          .replace(/\bUND\.\s*/i, "UND.&nbsp;");
            
          const precioNum = Number(it.precio ?? 0);
          const subNum = Number(it.subtotal ?? (Number(it.cantidad ?? 1) * precioNum));
          const pUnitTxt = `S/&nbsp;${precioNum.toFixed(2)}`;
          const subTxt = `S/&nbsp;${subNum.toFixed(2)}`;

          return `
            <tr>
              <td style="text-align:left;padding:3px 4px;white-space:nowrap;">${cantTxt}</td>
              <td style="text-align:left;padding:3px 6px 3px 4px;word-break:break-word;letter-spacing:0.2px;">${descEspaciada}</td> 
              <td style="text-align:right;padding:3px 4px;white-space:nowrap;">${pUnitTxt}</td>
              <td style="text-align:right;padding:3px 4px;white-space:nowrap;">${subTxt}</td>
            </tr>`;
        }) 
      
          .join("")
      : `<tr><td colspan="4" style="text-align:center;padding:6px;">Sin ítems</td></tr>`;

    itemsNode.innerHTML = `
      <table style="width:100%;border-collapse:collapse;font-size:12px;table-layout:fixed;">
        <thead>
          <tr style="border-bottom:1px dashed #333;">
            <th style="text-align:left;padding:3px 4px;width:12%;white-space:nowrap;">Cant.</th>
            <th style="text-align:left;padding:3px 4px;width:44%;">Descripción</th>
            <th style="text-align:right;padding:3px 4px;width:22%;white-space:nowrap;">P. Unit.</th>
            <th style="text-align:right;padding:3px 4px;width:22%;white-space:nowrap;">Subtotal</th>
          </tr>
        </thead>
        <tbody>${filasHtml}</tbody>
      </table>
      <div style="margin-top:10px;text-align:center;font-size:12px;">
        Gracias por su compra, vuelve pronto
      </div>`;
  }
  
 const totalCalculadoItems = Array.isArray(items) && items.length > 0
      ? items.reduce((acc, it) => acc + (Number(it.subtotal ?? (Number(it.cantidad ?? 1) * Number(it.precio ?? 0))) || 0), 0)
      : (Number(total) || 0);
    const totalNum = totalCalculadoItems;
    const textoSon = typeof numeroALetrasSoles === "function" ? numeroALetrasSoles(totalNum) : "";
    setIfEmpty(["ticketTotal", "tkTotal"], `
      <div>TOTAL: S/ ${totalNum.toFixed(2)}</div>
      <div style="font-size:10px;font-weight:bold;margin-top:4px;text-align:left;">${textoSon}</div>
    `);

    const pieId = document.getElementById("ticketFooter")
      ? "ticketFooter"
      : document.getElementById("tkFooter")
      ? "tkFooter"
      : null;
    if (pieId) {
      document.getElementById(pieId).innerHTML = `
        <div style="margin-top:8px;text-align:center;font-size:12px;">
          <div>Gracias por su compra, vuelve pronto</div>
        </div>
      `;
    }
  
  
  const prevDisplay = el.style.display;
  const prevOverflow = el.style.overflow;
  const prevHeight = el.style.height;
  el.style.display = "block";
  el.style.overflow = "visible";
  el.style.height = "auto";

  try {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const canvas = await html2canvas(el, {
      scale: 2,
      backgroundColor: "#ffffff",
      useCORS: true,
      scrollX: 0,
      scrollY: 0
    });
    const enlace = document.createElement("a");
    enlace.download = `Proforma_${numero}_Comercial_Melida.png`;
    enlace.href = canvas.toDataURL("image/png");
    enlace.click();
  } catch (err) {
    console.error("Error al generar PNG:", err);
    alert("No se pudo descargar el PNG.");
  } finally {
    el.style.display = prevDisplay;
    el.style.overflow = prevOverflow;
    el.style.height = prevHeight;
  }
};

async function registrarMovimientoKardex({
  productoId,
  productoNombre,
  producto_nombre,
  tipo,
  cantidad,
  unidad,
  ubicacion,
  stockAnterior,
  stockNuevo,
  motivo = "",
  referencia = ""
}) {
  try {
    if (typeof sb === "undefined" || !sb || typeof sb.from !== "function") {
      console.warn("Kárdex: sb no disponible.");
      return;
    }

    const cantNum = Number(cantidad);
    if (!cantNum || cantNum <= 0) return;

    const email =
      (typeof state !== "undefined" && state.usuario?.email) ||
      "usermelida@13.com";
    const nombreFinal = productoNombre ?? producto_nombre ?? "Producto";
    const { error } = await sb.from("kardex_movimientos").insert([
      {
        producto_id: String(productoId ?? nombreFinal ?? "sin-id"),
        producto_nombre: String(nombreFinal),
        tipo: String(tipo || "AJUSTE").toUpperCase(),
        cantidad: cantNum,
        stock_anterior: Number(stockAnterior ?? 0),
        stock_nuevo: Number(stockNuevo ?? 0),
        motivo: motivo || null,
        referencia: [ubicacion, unidad, referencia].filter(Boolean).join(" | ") || null,
        usuario_email: email
      }
    ]);

    if (error) {
      console.error("Error registrando Kárdex:", error);
    }
  } catch (err) {
    console.error("Fallo silencioso en Kárdex:", err);
  }
}
window.registrarMovimientoKardex = registrarMovimientoKardex;

let kardexCache = [];

window.abrirModalKardex = function () {
  const modal = document.getElementById("modal-kardex");
  if (!modal) return;
  modal.style.display = "flex";
  cargarKardexDesdeSupabase();
};

window.cerrarModalKardex = function () {
  const modal = document.getElementById("modal-kardex");
  if (modal) modal.style.display = "none";
};

window.cargarKardexDesdeSupabase = async function () {
  const tbody = document.getElementById("kardex-tbody");
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:16px;">Cargando movimientos...</td></tr>';

  try {
    const clienteSupabase = typeof sb !== "undefined" && sb ? sb : window.supabaseClient || window.sb;
    if (!clienteSupabase) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:16px;">Sin conexión a Supabase.</td></tr>';
      return;
    }

    const { data, error } = await clienteSupabase
      .from("kardex_movimientos")
      .select("*")
      .order("creado_en", { ascending: false })
      .limit(200);

    if (error) throw error;
    kardexCache = Array.isArray(data) ? data : [];
    filtrarKardexLocal();
  } catch (err) {
    console.error("Error cargando Kárdex:", err);
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:16px; color:#dc2626;">Error al cargar movimientos.</td></tr>';
  }
};

window.filtrarKardexLocal = function () {
  const tbody = document.getElementById("kardex-tbody");
  if (!tbody) return;

  const q = (document.getElementById("kardex-buscar")?.value || "").trim().toLowerCase();
  const tipo = (document.getElementById("kardex-tipo")?.value || "").trim().toUpperCase();
  const ubicacion = (document.getElementById("kardex-ubicacion")?.value || "").trim();

  const filtrados = kardexCache.filter((m) => {
    const matchTipo = !tipo || String(m.tipo || "").toUpperCase() === tipo;
    const ubMov = String(m.ubicacion || "Tabique A").trim();
    const matchUbicacion = !ubicacion || ubMov === ubicacion;
    const texto = `${m.producto_nombre || ""} ${ubMov} ${m.motivo || ""} ${m.referencia || ""}`.toLowerCase();
    const matchTexto = !q || texto.includes(q);
    return matchTipo && matchUbicacion && matchTexto;
  });

  if (filtrados.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:16px;">Sin movimientos para ese filtro.</td></tr>';
    return;
  }

  tbody.innerHTML = filtrados.map((m) => {
    const partesRef = String(m.referencia || "").split("|").map((s) => s.trim());
    const ubMov = (partesRef.length >= 2 ? partesRef[0] : "") || m.ubicacion || "Tabique A";
    const unidad = (partesRef.length >= 2 ? partesRef[1] : "") || m.unidad || "unid.";

    const fechaRaw = m.creado_en || m.created_at || "";
    const fecha = fechaRaw ? new Date(fechaRaw).toLocaleString("es-PE") : "";
    const cant = Number(m.cantidad ?? 0);
    const ant = Number(m.stock_anterior ?? 0);
    const nuevo = Number(m.stock_nuevo ?? 0);
    const motivo = m.motivo || m.referencia || "";

   return `
      <tr>
        <td>${fecha}</td>
        <td>${m.producto_nombre || ""}</td>
        <td>${m.tipo || ""}</td>
        <td>${ubMov}</td>
        <td style="text-align:right;">${cant} ${unidad}</td>
        <td style="text-align:right;">${ant} ${unidad}</td>
        <td style="text-align:right;"><strong>${nuevo} ${unidad}</strong></td>
        <td>${motivo}</td>
        <td style="text-align:center;">
          <button type="button" onclick="eliminarMovimientoKardex('${m.id}')" style="background:#dc2626;color:#fff;border:none;border-radius:4px;padding:4px 8px;font-size:11px;font-weight:bold;cursor:pointer;">Eliminar</button>
        </td>
      </tr>
    `;
  }).join("");
};

window.eliminarMovimientoKardex = async function (idMov) {
  const mov = kardexCache.find((x) => String(x.id) === String(idMov));
  if (!mov) return;
  if (!confirm(`¿Seguro que deseas eliminar este movimiento de ${mov.producto_nombre || "Kárdex"}?`)) return;

  try {
    const clienteSupabase = typeof sb !== "undefined" && sb ? sb : window.supabaseClient || window.sb;
    if (!clienteSupabase) {
      alert("Sin conexión a Supabase.");
      return;
    }

    const { error } = await clienteSupabase
      .from("kardex_movimientos")
      .delete()
      .eq("id", mov.id);

    if (error) throw error;

    // Preguntar si también revertir el stock en inventario (si aplicó cambio)
    const diff = (Number(mov.stock_nuevo) || 0) - (Number(mov.stock_anterior) || 0);
    if (diff !== 0 && mov.producto_id) {
      const revertir = confirm(
        `Este movimiento había cambiado el stock en ${diff > 0 ? "+" + diff : diff} unid.\n¿Deseas revertir también ese cambio en tu Inventario?`
      );
      if (revertir) {
        const { data: prodData } = await clienteSupabase
          .from("productos")
          .select("stock")
          .eq("id", mov.producto_id)
          .single();
        if (prodData) {
          const stockCorregido = Math.max(0, (Number(prodData.stock) || 0) - diff);
          await clienteSupabase
            .from("productos")
            .update({ stock: stockCorregido })
            .eq("id", mov.producto_id);
          if (typeof cargarProductosDesdeSupabase === "function") {
            await cargarProductosDesdeSupabase();
          }
        }
      }
    }

    await cargarKardexDesdeSupabase();
  } catch (err) {
    console.error("Error eliminando movimiento Kárdex:", err);
    alert("No se pudo eliminar el movimiento: " + (err.message || err));
  }
};
    

window.abrirModalMovimientoKardex = function () {
  const m = document.getElementById("modal-mov-kardex");
  if (!m) {
    alert("No se encontró #modal-mov-kardex en index.html");
    return;
  }
  m.style.display = "flex";
};

window.cerrarModalMovimientoKardex = function () {
  const m = document.getElementById("modal-mov-kardex");
  if (m) m.style.display = "none";
};

window.guardarMovimientoKardex = async function () {
  const productoTexto = (document.getElementById("mk-producto")?.value || "").trim();
  const tipo = document.getElementById("mk-tipo")?.value || "ENTRADA";
  const unidad = document.getElementById("mk-unidad")?.value || "unid.";
  const ubicacion = document.getElementById("mk-ubicacion")?.value || "Tabique A";
  const cantidadIngresada = Number(document.getElementById("mk-cantidad")?.value || 0);
  const motivo = (document.getElementById("mk-motivo")?.value || "").trim() || "Movimiento manual";

  if (!productoTexto || cantidadIngresada <= 0) {
    alert("Completa el producto y una cantidad mayor a 0.");
    return;
  }

  const prod = (state.productos || []).find(
    (p) => (p.nombre || "").trim().toLowerCase() === productoTexto.toLowerCase()
  );

  let cantidadEnUnidades = cantidadIngresada;
  let stockAnterior = 0;
  let stockNuevo = 0;

  if (prod) {
    const contBulto = parseFloat(prod.contenido_bulto) || 1;
    const unidDisplay = parseFloat(prod.unidades_display) || contBulto || 1;
    const u = unidad.toLowerCase();

    if (u.includes("cja") || u.includes("caja") || u.includes("paq") || u.includes("saco") || u.includes("jaba")) {
      cantidadEnUnidades = cantidadIngresada * contBulto;
    } else if (u.includes("disp")) {
      cantidadEnUnidades = cantidadIngresada * unidDisplay;
    } else if (u.includes("millar")) {
      cantidadEnUnidades = cantidadIngresada * 1000;
    } else if (u.includes("medio ciento")) {
      cantidadEnUnidades = cantidadIngresada * 50;
    } else if (u.includes("ciento")) {
      cantidadEnUnidades = cantidadIngresada * 100;
    } else if (u.includes("doc")) {
      cantidadEnUnidades = cantidadIngresada * 12;
    } else if (u.includes("casillero")) {
      cantidadEnUnidades = cantidadIngresada * 30;
    }

    stockAnterior = parseFloat(prod.stock) || 0;
    if (tipo === "ENTRADA") {
      stockNuevo = stockAnterior + cantidadEnUnidades;
    } else {
      stockNuevo = Math.max(0, stockAnterior - cantidadEnUnidades);
    }

    prod.stock = stockNuevo;

    const clienteSb = typeof sb !== "undefined" ? sb : (window.supabaseClient || window.sb);
    if (clienteSb && navigator.onLine) {
      await clienteSb.from("productos").update({ stock: stockNuevo }).eq("id", prod.id);
    }
  } else {
    alert(`Aviso: El producto "${productoTexto}" no coincide exacto con el Inventario. Se guardará en el Kárdex sin sumar stock.`);
  }

  if (typeof window.registrarMovimientoKardex === "function") {
    await window.registrarMovimientoKardex({
      productoId: prod ? prod.id : null,
      productoNombre: prod ? prod.nombre : productoTexto,
      tipo,
      unidad,
      ubicacion,
      cantidad: cantidadIngresada,
      stockAnterior,
      stockNuevo,
      motivo,
      referencia: "MANUAL"
    });
  }

  if (document.getElementById("mk-producto")) document.getElementById("mk-producto").value = "";
  if (document.getElementById("mk-cantidad")) document.getElementById("mk-cantidad").value = "";
  if (document.getElementById("mk-motivo")) document.getElementById("mk-motivo").value = "";

  window.cerrarModalMovimientoKardex();
  if (typeof window.cargarKardexDesdeSupabase === "function") {
    await window.cargarKardexDesdeSupabase();
  }
  if (typeof renderizarInventario === "function") renderizarInventario();
};

// === PRESENTACIÓN A VENDER: PRECIO Y DESCUENTO DINÁMICO ===
(function () {
  function normalizarTexto(txt) {
    return String(txt || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();
  }

  function obtenerProductoSeleccionado() {
    const selProd =
      document.getElementById("venta-producto") ||
      document.querySelector("select[id*='producto']");
    const lista =
      (typeof state !== "undefined" && Array.isArray(state.productos) && state.productos) ||
      (Array.isArray(window.productos) && window.productos) ||
      [];

    if (!selProd) return null;
    const val = selProd.value;
    return (
      lista.find((p) => String(p.id) === String(val)) ||
      lista.find((p) => normalizarTexto(p.nombre) === normalizarTexto(selProd.selectedOptions?.[0]?.textContent)) ||
      null
    );
  }

  function obtenerConfigPresentacion(presentacionTexto, prod) {
    const p = normalizarTexto(presentacionTexto);
    const esHuevo = normalizarTexto(prod?.nombre || "").includes("huevo");

    const costoBulto = Number(prod?.costo_bulto ?? prod?.costoBulto ?? prod?.precio_compra ?? 0) || 0;
    const precioMayor = Number(prod?.precio_mayor ?? prod?.precioMayor ?? costoBulto) || 0;
    const precioDocena = Number(prod?.precio_docena ?? prod?.precioDocena ?? 0) || 0;
    const precioUnidad =
      Number(prod?.precio_unidad ?? prod?.precioUnidad ?? prod?.precio_menor ?? prod?.precioMenor ?? 0) ||
      (esHuevo ? 0.5 : 0);

    const unidPorBulto =
      Number(prod?.unidades_por_bulto ?? prod?.unidadesPorBulto ?? (esHuevo ? 360 : 24)) || 1;
    const casillerosPorJava =
      Number(prod?.casilleros_por_bulto ?? prod?.casillerosPorBulto ?? 12) || 12;
    const unidPorCasillero =
      Number(prod?.unidades_por_casillero ?? prod?.unidadesPorCasillero ?? (esHuevo ? 30 : 1)) || 1;

    const precioCasilleroConfig = Number(prod?.precio_casillero ?? prod?.precioCasillero ?? 0) || 0;
    const precioCasillero =
      precioCasilleroConfig > 0
        ? precioCasilleroConfig
        : esHuevo
          ? precioUnidad * unidPorCasillero
          : precioMayor > 0
            ? precioMayor / casillerosPorJava
            : 0;
if (p.includes("medio ciento")) {
    return {
      factorUnidades: 50,
      precioUnitario: precioUnidad * 50
    };
  }

  if (p.includes("ciento")) {
    return {
      factorUnidades: 100,
      precioUnitario: (unidPorBulto === 100 && precioMayor > 0) ? precioMayor : (precioUnidad * 100)
    };
  }

  if (p.includes("millar")) {
    return {
      factorUnidades: 1000,
      precioUnitario: (unidPorBulto === 1000 && precioMayor > 0) ? precioMayor : (precioUnidad * 1000)
    };
  }

  if (p.includes("display")) {
    const unidDisplay = Number(prod?.unidades_display ?? prod?.unidadesDisplay ?? unidPorBulto) || 1;
    return {
      factorUnidades: unidDisplay,
      precioUnitario: (unidDisplay === unidPorBulto && precioMayor > 0) ? precioMayor : (precioUnidad * unidDisplay)
    };
  }
    if (p.includes("java")) {
      return {
        factorUnidades: esHuevo ? casillerosPorJava * unidPorCasillero : unidPorBulto,
        precioUnitario: precioMayor || precioCasillero * casillerosPorJava
      };
    }
    if (p.includes("casillero")) {
      return {
        factorUnidades: unidPorCasillero,
        precioUnitario: precioCasillero
      };
    }
    if (p.includes("cuarto de docena")) {
      return {
        factorUnidades: 3,
        precioUnitario: precioDocena > 0 ? precioDocena / 4 : precioUnidad * 3
      };
    }
    if (p.includes("media docena")) {
      return {
        factorUnidades: 6,
        precioUnitario: precioDocena > 0 ? precioDocena / 2 : precioUnidad * 6
      };
    }
    if (p.includes("docena")) {
      return {
        factorUnidades: 12,
        precioUnitario: precioDocena > 0 ? precioDocena : precioUnidad * 12
      };
    }
    if (p.includes("cuarto de caja")) {
      return {
        factorUnidades: Math.max(1, unidPorBulto * 0.25),
        precioUnitario: precioMayor > 0 ? precioMayor * 0.25 : precioUnidad * 6
      };
    }
    if (p.includes("media caja")) {
      return {
        factorUnidades: Math.max(1, unidPorBulto * 0.5),
        precioUnitario: precioMayor > 0 ? precioMayor * 0.5 : precioUnidad * 12
      };
    }
    if (p.includes("caja completa")) {
      return {
        factorUnidades: unidPorBulto,
        precioUnitario: precioMayor || precioUnidad * unidPorBulto
      };
    }
    if (p.includes("medio saco")) {
      return {
        factorUnidades: Math.max(1, unidPorBulto * 0.5),
        precioUnitario: precioMayor > 0 ? precioMayor * 0.5 : precioUnidad * 0.5
      };
    }
    if (p.includes("saco completo")) {
      return {
        factorUnidades: unidPorBulto,
        precioUnitario: precioMayor || precioUnidad
      };
    }
    if (p.includes("1/4 kilo")) {
      return { factorUnidades: 0.25, precioUnitario: precioUnidad * 0.25 };
    }
    if (p.includes("medio kilo")) {
      return { factorUnidades: 0.5, precioUnitario: precioUnidad * 0.5 };
    }
    if (p.includes("kilo")) {
      return { factorUnidades: 1, precioUnitario: precioUnidad };
    }

    return { factorUnidades: 1, precioUnitario: precioUnidad };
  }

  function actualizarVentaPorPresentacion() {
    const prod = obtenerProductoSeleccionado();
    const selPres =
      document.getElementById("venta-presentacion") ||
      Array.from(document.querySelectorAll("select")).find((s) =>
        normalizarTexto(s.innerHTML).includes("casillero")
      );
    if (!prod || !selPres) return;

    const textoPres = selPres.selectedOptions?.[0]?.textContent || selPres.value;
    const cfg = obtenerConfigPresentacion(textoPres, prod);

    const cantInput =
      document.getElementById("venta-cantidad") ||
      document.querySelector("input[id*='cantidad']");
    const precioInput =
      document.getElementById("venta-precio") ||
      document.querySelector("input[id*='precio-unit'], input[id*='precio_unit']");
    const nombreProd = String(prod?.nombre || prod?.name || textoPres || "").toUpperCase();
    const presNorm = String(textoPres || "").toLowerCase();

   if (nombreProd.includes("HUEVO")) {
      const precioJabaReal = parseFloat(prod.precio_mayor) > 0 ? parseFloat(prod.precio_mayor) : (parseFloat(prod.precio_venta) * 360);
      const precioCasilleroReal = parseFloat(prod.precio_docena) > 0 ? parseFloat(prod.precio_docena) : 13.00;

      if (presNorm.includes("media jaba") || presNorm.includes("media java")) {
        cfg.factorUnidades = 180;
        cfg.precioUnitario = precioJabaReal * 0.5;
      } else if (presNorm.includes("jaba") || presNorm.includes("java")) {
        cfg.factorUnidades = 360;
        cfg.precioUnitario = precioJabaReal;
      } else if (presNorm.includes("casillero")) {
        cfg.factorUnidades = 30;
        cfg.precioUnitario = precioCasilleroReal;
      }
    }
    
    const cant = Math.max(1, Number(cantInput?.value || 1));
    if (precioInput && cfg.precioUnitario > 0) {
      precioInput.value = cfg.precioUnitario.toFixed(2);
    }

    const subtotal = (cfg.precioUnitario || 0) * cant;
    document.querySelectorAll("*").forEach((el) => {
      if (el.children.length === 0 && /subtotal\s*[ií]tem/i.test(el.textContent || "")) {
        el.textContent = `Subtotal ítem: S/ ${subtotal.toFixed(2)}`;
      }
    });

    window.ultimaPresentacionVenta = {
      productoId: prod.id,
      presentacion: textoPres,
      factorUnidades: cfg.factorUnidades,
      precioUnitario: cfg.precioUnitario,
      unidadesADescontar: cfg.factorUnidades * cant
    };
  }

  document.addEventListener("change", (e) => {
    const id = e.target?.id || "";
    if (id.includes("presentacion") || id.includes("producto")) {
      actualizarVentaPorPresentacion();
    }
  });

  document.addEventListener("input", (e) => {
    const id = e.target?.id || "";
    if (id.includes("cantidad")) {
      actualizarVentaPorPresentacion();
    }
  });

  window.actualizarVentaPorPresentacion = actualizarVentaPorPresentacion;
})();
