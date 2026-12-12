/* =========================================================
   COMERCIAL MELIDA - LÓGICA COMPLETA DEL SISTEMA
   Calle Garcilaso N° 112 - Yurimaguas | Cel. 944 850 197
   ========================================================= */
const SUPABASE_URL = "https://ftcvkwknkotkinyjinob.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ0Y3Zrd2tua290a2lueWppbm9iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzM2MjU3MjIsImV4cCI6MjA0OTIwMTcyMn0.S2H6jN_k-vE-2xO9U4wX4m-yA3c8-v9d3B7e0w1Q2z8";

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
  movimientosCredito: [],
  carritoVenta: [],
  ultimaBoleta: null,
  reporteActual: "ventas"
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

// Convierte fechas tipo "2026-12-05" o "11/12/2026" a "YYYY-MM-DD" para ordenar y filtrar sin errores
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
    state.movimientosCredito = JSON.parse(localStorage.getItem("cm_mov_credito") || "[]");
  } catch (e) {
    console.warn("Error leyendo almacenamiento local:", e);
  }
}

function guardarDatosLocales() {
  localStorage.setItem("cm_productos", JSON.stringify(state.productos));
  localStorage.setItem("cm_clientes", JSON.stringify(state.clientes));
  localStorage.setItem("cm_ventas", JSON.stringify(state.ventas));
  localStorage.setItem("cm_gastos", JSON.stringify(state.gastos));
  localStorage.setItem("cm_mov_credito", JSON.stringify(state.movimientosCredito));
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

    if (!resProd.error && Array.isArray(resProd.data) && resProd.data.length > 0) {
      state.productos = resProd.data;
    }
    if (!resCli.error && Array.isArray(resCli.data) && resCli.data.length > 0) {
      state.clientes = resCli.data;
    }
    if (!resVen.error && Array.isArray(resVen.data) && resVen.data.length > 0) {
      state.ventas = resVen.data;
    }
    if (!resGas.error && Array.isArray(resGas.data) && resGas.data.length > 0) {
      state.gastos = resGas.data;
    }
    guardarDatosLocales();
  } catch (err) {
    console.warn("Trabajando con respaldo local:", err);
  }
}

/* =========================================================
   INICIO DE SESIÓN Y NAVEGACIÓN
   ========================================================= */
function activarApp(email) {
  state.usuario = email;
  if ($("login-screen")) $("login-screen").classList.add("hidden");
  if ($("app-shell")) $("app-shell").classList.remove("hidden");
  if ($("current-user-label")) $("current-user-label").textContent = email;
  if ($("fecha-actual-label")) {
    const { fecha, hora } = obtenerFechaHoraActual();
    $("fecha-actual-label").textContent = `${fecha} • ${hora}`;
  }
  if ($("gasto-fecha") && !$("gasto-fecha").value) {
    $("gasto-fecha").value = obtenerFechaHoraActual().iso;
  }

  cargarDatosLocales();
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

  if (targetId === "sec-reportes") {
    renderizarReporte(state.reporteActual);
  }
}

/* =========================================================
   INVENTARIO Y CÁLCULO AUTOMÁTICO POR BULTO / DOCENA / KILO / UNIDAD
   ========================================================= */
function actualizarSugerenciaContenidoInventario() {
  const pres = $("prod-presentacion")?.value || "Unidad";
  const inpCont = $("prod-contenido");
  if (!inpCont) return;

  if (pres === "Saco") inpCont.value = 50;
  else if (pres === "Docena") inpCont.value = 12;
  else if (pres === "Ciento") inpCont.value = 100;
  else if (pres === "Caja" || pres === "Paquete") inpCont.value = 24;
  else if (pres === "Kilo" || pres === "Unidad") inpCont.value = 1;

  recalcularPreviewInventario();
}

function recalcularPreviewInventario() {
  const pres = $("prod-presentacion")?.value || "Unidad";
  const bultos = parseFloat($("prod-stock")?.value) || 0;
  const contenido = Math.max(1, parseFloat($("prod-contenido")?.value) || 1);
  const costoBulto = parseFloat($("prod-precio-compra")?.value) || 0;
  const precioMayor = parseFloat($("prod-precio-mayor")?.value) || 0;
  const precioDocena = parseFloat($("prod-precio-docena")?.value) || 0;
  const precioMenor = parseFloat($("prod-precio-venta")?.value) || 0;

  const stockTotal = bultos * contenido;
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

async function guardarProducto(e) {
  e.preventDefault();
  const nombre = ($("prod-nombre")?.value || "").trim();
  const categoria = $("prod-categoria")?.value || "Abarrotes";
  const presentacion = $("prod-presentacion")?.value || "Unidad";
  const bultos = parseFloat($("prod-stock")?.value) || 0;
  const contenido = Math.max(1, parseFloat($("prod-contenido")?.value) || 1);
  const costoBulto = parseFloat($("prod-precio-compra")?.value) || 0;
  const precioMayor = parseFloat($("prod-precio-mayor")?.value) || 0;
  const precioDocena = parseFloat($("prod-precio-docena")?.value) || 0;
  const precioMenor = parseFloat($("prod-precio-venta")?.value) || 0;
  const vencimiento = $("prod-vencimiento")?.value || null;

  if (!nombre) return;

  const stockTotal = bultos * contenido;

  const nuevo = {
    id: Date.now(),
    nombre,
    categoria,
    presentacion,
    contenido_bulto: contenido,
    stock: stockTotal,
    precio_compra: costoBulto,
    precio_mayor: precioMayor > 0 ? precioMayor : precioMenor * contenido,
    precio_docena: precioDocena > 0 ? precioDocena : precioMenor * 12,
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
            <td><button type="button" class="btn btn-danger" onclick="eliminarProducto(${p.id})">Eliminar</button></td>
          </tr>
        `;
      }).join("")
    : `<tr><td colspan="10">No hay productos registrados.</td></tr>`;
}

async function eliminarProducto(id) {
  if (!confirm("¿Eliminar este producto del inventario?")) return;
  state.productos = state.productos.filter((p) => p.id !== id);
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

/* =========================================================
   VENTAS POR MENOR / POR MAYOR / DOCENA / UNIDAD / KILO
   ========================================================= */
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
    case "Ciento":
      factorStock = 100;
      precioSugerido = precioMenorUnit * 100;
      costoSugerido = costoUnit * 100;
      break;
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
  const prod = state.productos.find((p) => p.id === id);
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
  const prod = state.productos.find((p) => p.id === id);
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
  const prod = state.productos.find((p) => p.id === id);
  const cant = parseFloat($("venta-cantidad")?.value) || 0;
  const pres = $("venta-presentacion")?.value || "Unidad";
  const costo = parseFloat($("venta-precio-compra")?.value) || 0;
  const precio = parseFloat($("venta-precio-venta")?.value) || 0;

  let factor = 1;
  let unidadEtiqueta = "Unid./Kg";
  if (prod) {
    factor = calcularEquivalenciaVenta(prod, pres, state.modoVenta).factorStock;
    unidadEtiqueta = prod.presentacion === "Saco" || prod.presentacion === "Kilo" ? "Kilos" : "Unidades";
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
  const prod = state.productos.find((p) => p.id === id);
  if (!prod) {
    alert("Seleccione un producto primero.");
    return;
  }

  const cant = parseFloat($("venta-cantidad")?.value) || 0;
  const pres = $("venta-presentacion")?.value || "Unidad";
  const factor = calcularEquivalenciaVenta(prod, pres, state.modoVenta).factorStock;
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
    presentacion: pres,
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
    const prod = state.productos.find((p) => p.id === item.productoId);
    if (prod) {
      prod.stock = Math.max(0, (parseFloat(prod.stock) || 0) - item.descuentoStock);
      if (sb && navigator.onLine) {
        try {
          await sb.from("productos").update({ stock: prod.stock }).eq("id", prod.id);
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
    `*COMERCIAL MELIDA*\nCalle Garcilaso N° 112 - Yurimaguas\nBoleta N° ${boletaRef.numero}\nCliente: ${boletaRef.cliente}\n\n${detalle}\n\n*TOTAL: ${formatoMoneda(boletaRef.total)}*\n¡Gracias por su compra!`
  );
  window.open(`https://wa.me/?text=${texto}`, "_blank");
}

/* =========================================================
   CLIENTES Y CRÉDITOS DIARIOS
   ========================================================= */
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
  const cli = state.clientes.find((c) => c.id === id);
  if ($("credito-saldo-actual")) {
    $("credito-saldo-actual").textContent = formatoMoneda(cli ? cli.deuda_total : 0);
  }
}

async function aplicarMovimientoCredito(tipo, montoManual = null) {
  const id = Number($("credito-cliente")?.value);
  const cli = state.clientes.find((c) => c.id === id);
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
    const prod = state.productos.find((p) => p.id === prodId);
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
  const cli = state.clientes.find((c) => c.id === id);
  if (!cli) {
    alert("Seleccione un cliente primero.");
    return;
  }
  const tel = (cli.telefono || "").replace(/\D/g, "");
  const msg = encodeURIComponent(
    `*COMERCIAL MELIDA*\nCalle Garcilaso N° 112 - Yurimaguas\nCliente: ${cli.nombre}\nSaldo pendiente actual: *${formatoMoneda(cli.deuda_total)}*\nÚltimo movimiento: ${cli.ultimo_movimiento || "-"}`
  );
  const url = tel ? `https://wa.me/51${tel}?text=${msg}` : `https://wa.me/?text=${msg}`;
  window.open(url, "_blank");
}

function renderizarClientes() {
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

/* =========================================================
   GASTOS Y RESUMEN GENERAL
   ========================================================= */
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

/* =========================================================
   REPORTES ORDENADOS: DIARIO, MENSUAL, AÑO 2027, CLIENTE Y TOTALES
   ========================================================= */
const NOMBRES_MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
];

function filtrarPorRangoYMes(lista) {
  const desde = ($("rep-fecha-desde")?.value || "").trim();
  const hasta = ($("rep-fecha-hasta")?.value || "").trim();
  const mesSel = ($("rep-mes-filtro")?.value || "").trim(); // "YYYY-MM"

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
    return [
      v.numero || "-",
      formatoFechaMostrar(v),
      v.cliente || "Público General",
      v.condicion || "Contado",
      formatoMoneda(vt)
    ];
  });
  rows.push(["TOTAL", "", "", "", formatoMoneda(sumVentas)]);

  return {
    titulo: `Reporte de Ventas${subEtiqueta}`,
    headers: ["Boleta", "Fecha", "Cliente", "Condición", "Total"],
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
    tbody.innerHTML = datos.rows.length
      ? datos.rows.map((r, idx) => {
          const esTotal = idx === datos.rows.length - 1 && String(r[0] || "").startsWith("TOTAL");
          const estilo = esTotal ? ` style="background:#e8f2fc; font-weight:800;"` : "";
          return `<tr${estilo}>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`;
        }).join("")
      : `<tr><td colspan="${datos.headers.length}">Sin registros para mostrar.</td></tr>`;
  }
}

function exportarReporteExcel() {
  const datos = obtenerDatosReporte(state.reporteActual);
  if (window.XLSX) {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([datos.headers, ...datos.rows]);
    XLSX.utils.book_append_sheet(wb, ws, "Reporte");
    XLSX.writeFile(wb, `Reporte_Comercial_Melida_${state.reporteActual}.xlsx`);
  } else {
    exportarReporteCSV();
  }
}

function exportarReporteCSV() {
  const datos = obtenerDatosReporte(state.reporteActual);
  const lineas = [datos.headers, ...datos.rows].map((fila) =>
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
  doc.setFontSize(14);
  doc.text(`COMERCIAL MELIDA - ${datos.titulo}`, 14, 18);
  if (doc.autoTable) {
    doc.autoTable({
      startY: 24,
      head: [datos.headers],
      body: datos.rows,
      headStyles: { fillColor: [11, 46, 89] },
      didParseCell: (data) => {
        if (data.section === "body" && data.row.index === datos.rows.length - 1) {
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

/* =========================================================
   EVENTOS INICIALES
   ========================================================= */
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
  $("btn-imprimir-boleta")?.addEventListener("click", () => window.print());
  $("btn-descargar-pdf")?.addEventListener("click", descargarBoletaPDF);
  $("btn-whatsapp-boleta")?.addEventListener("click", enviarBoletaWhatsApp);
  $("btn-modo-ticket")?.addEventListener("click", () => {
    $("boleta-imprimible")?.classList.toggle("modo-ticket");
    document.body.classList.toggle("ticket-mode-activo");
  });

  $("prod-presentacion")?.addEventListener("change", actualizarSugerenciaContenidoInventario);
  $("prod-stock")?.addEventListener("input", recalcularPreviewInventario);
  $("prod-contenido")?.addEventListener("input", recalcularPreviewInventario);
  $("prod-precio-compra")?.addEventListener("input", recalcularPreviewInventario);
  $("prod-precio-mayor")?.addEventListener("input", recalcularPreviewInventario);
  $("prod-precio-docena")?.addEventListener("input", recalcularPreviewInventario);
  $("prod-precio-venta")?.addEventListener("input", recalcularPreviewInventario);

  $("form-producto")?.addEventListener("submit", guardarProducto);
  $("buscar-producto")?.addEventListener("input", renderizarInventario);
  $("form-cliente")?.addEventListener("submit", guardarCliente);
  $("credito-cliente")?.addEventListener("change", actualizarSaldoSeleccionadoCredito);
  $("btn-registrar-fiado")?.addEventListener("click", () => aplicarMovimientoCredito("FIADO"));
  $("btn-registrar-abono")?.addEventListener("click", () => aplicarMovimientoCredito("ABONO"));
  $("btn-enviar-cuenta-wa")?.addEventListener("click", enviarCuentaClienteWhatsApp);

  document.querySelectorAll(".btn-quick-fiado").forEach((btn) => {
    btn.addEventListener("click", () => {
      const monto = parseFloat(btn.dataset.monto) || 0;
      aplicarMovimientoCredito("FIADO", monto);
    });
  });

  $("form-gasto")?.addEventListener("submit", guardarGasto);

  // Eventos de Reportes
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
});
