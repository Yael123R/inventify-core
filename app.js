// ============================
// ESTADO GLOBAL
// ============================
const PIN_ADMIN = "1234";
let rolActual = null;
let roleSeleccionado = "trabajador";
let productoSeleccionadoMovimiento = null;
let paginaActual = 1;
let totalPaginas = 1;
const PRODUCTOS_POR_PAGINA = 15;
const STOCK_BAJO_MIN = 3;
const EAN13_MAX_INTENTOS = 100;
const ORDEN_TIPO = { pantalla: 1, carcasa: 2, protector: 3, accesorio: 4 };
let filtroActivo = { tipo: "", marca: "", stockBajo: false };

// ============================
// CÓDIGO DE BARRAS
// ============================
function generarEAN13() {
  let codigo = "20";
  for (let i = 0; i < 10; i++) codigo += Math.floor(Math.random() * 10);
  let suma = 0;
  for (let i = 0; i < 12; i++)
    suma += parseInt(codigo[i]) * (i % 2 === 0 ? 1 : 3);
  const verificador = (10 - (suma % 10)) % 10;
  return codigo + verificador;
}

function codigosEAN13Existentes(productos) {
  return new Set(productos.map((p) => p.ean13).filter(Boolean));
}

function generarEAN13Unico(productos) {
  const usados = codigosEAN13Existentes(productos);
  for (let i = 0; i < EAN13_MAX_INTENTOS; i++) {
    const codigo = generarEAN13();
    if (!usados.has(codigo)) return codigo;
  }
  return null;
}

function migrarProductosSinEAN() {
  const productos = getProductos();
  const usados = codigosEAN13Existentes(productos);
  let cambio = false;
  for (const p of productos) {
    if (p.ean13) continue;
    for (let i = 0; i < EAN13_MAX_INTENTOS; i++) {
      const codigo = generarEAN13();
      if (!usados.has(codigo)) {
        p.ean13 = codigo;
        usados.add(codigo);
        cambio = true;
        break;
      }
    }
  }
  if (cambio) setProductos(productos);
}

const SUBTIPOS = {
  protector: ["Mica", "Vidrio", "Vidrio Curvo", "Hydrogel"],
  accesorio: [
    "Cable",
    "Cargador",
    "Audífonos",
    "Power Bank",
    "Soporte",
    "Popsocket",
    "Otro",
  ],
};

// ============================
// CSS BASE COMPARTIDO PARA ETIQUETAS
// ============================
function etiquetaCSS() {
  return `
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: Arial, sans-serif; background: #fff; }
    .contenedor {
      display: flex;
      flex-wrap: wrap;
      gap: 3mm;
      padding: 5mm;
    }
    .etiqueta {
      width: 50mm;
      height: 30mm;
      border: 0.3mm solid #ccc;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 1.5mm 2mm;
      overflow: hidden;
      page-break-inside: avoid;
      gap: 0.3mm;
      text-align: center;
    }
    .linea {
      width: auto;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .empresa {
      font-size: 7pt;
      font-weight: bold;
      letter-spacing: 0.5px;
    }
    .tipo {
      font-size: 6pt;
      font-weight: bold;
      color: #333;
    }
    .qty {
      font-size: 5.5pt;
      color: #555;
    }
    .producto {
      font-size: 6pt;
      font-weight: bold;
      color: #111;
      margin-top: 0.5mm;
    }
    .barcode-wrap {
      width: 100%;
      margin-top: 0.5mm;
      display: flex;
      justify-content: center;
    }
    .barcode {
      width: 46mm;
      height: 8mm;
      display: block;
    }
    .codigo {
      font-size: 5pt;
      color: #444;
      font-family: monospace;
      letter-spacing: 0.5px;
      margin-top: 0.2mm;
    }
    @media print {
      body { margin: 0; }
      .contenedor { gap: 1mm; padding: 2mm; }
    }
  `;
}

// ============================
// IMPRESIÓN DE ETIQUETAS
// ============================
function abrirModalImpresion(id) {
  const producto = getProductos().find((p) => p.id === id);
  if (!producto) return;

  const cantidad = parseInt(prompt("¿Cuántas etiquetas deseas imprimir?", "1"));
  if (!cantidad || cantidad < 1) return;

  if (producto.tipo === "pantalla") {
    imprimirEtiquetaPantalla(producto, cantidad);
  } else if (producto.tipo === "carcasa") {
    imprimirEtiquetaCarcasa(producto, cantidad);
  } else if (producto.tipo === "protector") {
    imprimirEtiquetaProtector(producto, cantidad);
  } else if (producto.tipo === "accesorio") {
    imprimirEtiquetaAccesorio(producto, cantidad);
  }
}

function imprimirEtiquetaPantalla(producto, cantidad) {
  const codigo = producto.ean13 || "";
  const partes = [
    (producto.marca || "").toUpperCase(),
    (producto.modelo || "").toUpperCase(),
    producto.panel ? producto.panel.toUpperCase() : "",
    producto.marco ? "C/M" : "",
  ].filter(Boolean);
  const lineaProducto = partes.join(" ");

  const etiquetas = generarBloqueEtiquetas(
    cantidad,
    "PANTALLA COMPLETA",
    lineaProducto,
    codigo,
  );
  abrirVentanaImpresion(etiquetas, codigo, cantidad);
}

function imprimirEtiquetaCarcasa(producto, cantidad) {
  const codigo = producto.ean13 || "";
  const partes = [
    (producto.marca || "").toUpperCase(),
    (producto.modelo || "").toUpperCase(),
    producto.color ? `— ${producto.color.toUpperCase()}` : "",
  ].filter(Boolean);
  const lineaProducto = partes.join(" ");

  const etiquetas = generarBloqueEtiquetas(
    cantidad,
    "CARCASA",
    lineaProducto,
    codigo,
  );
  abrirVentanaImpresion(etiquetas, codigo, cantidad);
}

function imprimirEtiquetaProtector(producto, cantidad) {
  const codigo = producto.ean13 || "";
  const partes = [
    (producto.marca || "").toUpperCase(),
    (producto.modelo || "").toUpperCase(),
    producto.subtipo ? `— ${producto.subtipo.toUpperCase()}` : "",
  ].filter(Boolean);
  const lineaProducto = partes.join(" ");

  const etiquetas = generarBloqueEtiquetas(
    cantidad,
    "PROTECTOR",
    lineaProducto,
    codigo,
  );
  abrirVentanaImpresion(etiquetas, codigo, cantidad);
}

function imprimirEtiquetaAccesorio(producto, cantidad) {
  const codigo = producto.ean13 || "";
  const lineaProducto = (producto.nombre || "").toUpperCase();

  const etiquetas = generarBloqueEtiquetas(
    cantidad,
    "ACCESORIO",
    lineaProducto,
    codigo,
  );
  abrirVentanaImpresion(etiquetas, codigo, cantidad);
}

function generarBloqueEtiquetas(cantidad, tipoLabel, lineaProducto, codigo) {
  let etiquetas = "";
  for (let i = 0; i < cantidad; i++) {
    etiquetas += `
      <div class="etiqueta">
        <div class="linea empresa">DOSAYA.YOCELL</div>
        <div class="linea tipo">${tipoLabel}</div>
        <div class="linea qty">QTY: 1 PCS</div>
        <div class="linea producto">${lineaProducto}</div>
        <div class="barcode-wrap">
          <svg class="barcode" id="barcode-${i}"></svg>
        </div>
        <div class="linea codigo">${codigo}</div>
      </div>
    `;
  }
  return etiquetas;
}

function abrirVentanaImpresion(etiquetas, codigo, cantidad) {
  const win = window.open("", "_blank");
  win.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.5/dist/JsBarcode.all.min.js"><\/script>
  <style>${etiquetaCSS()}</style>
</head>
<body>
  <div class="contenedor">${etiquetas}</div>
  <script>
    window.onload = function () {
      for (let i = 0; i < ${cantidad}; i++) {
        JsBarcode("#barcode-" + i, "${codigo}", {
          format: "EAN13",
          width: 1.5,
          height: 30,
          displayValue: false,
          margin: 0,
        });
      }
      setTimeout(() => window.print(), 600);
    };
  <\/script>
</body>
</html>`);
  win.document.close();
}

// ============================
// STORAGE HELPERS
// ============================
function getProductos() {
  try {
    return JSON.parse(localStorage.getItem("sm_productos") || "[]");
  } catch {
    return [];
  }
}
function setProductos(data) {
  localStorage.setItem("sm_productos", JSON.stringify(data));
}
function getMovimientos() {
  try {
    return JSON.parse(localStorage.getItem("sm_movimientos") || "[]");
  } catch {
    return [];
  }
}
function setMovimientos(data) {
  localStorage.setItem("sm_movimientos", JSON.stringify(data));
}
function generarId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}

// ============================
// PRECIO CENTRALIZADO
// ============================
function precioVenta(p) {
  return Number(p.costo) + Number(p.nac || 0) + Number(p.ganancia);
}

// ============================
// NOMBRE DISPLAY DEL PRODUCTO
// ============================
function nombreProducto(p) {
  if (p.tipo === "accesorio") return p.nombre || "";
  if (p.tipo === "carcasa") return `${p.marca} ${p.modelo}`;
  if (p.tipo === "protector") return `${p.marca} ${p.modelo}`;
  if (p.panel) return `${p.marca} ${p.modelo} (${p.panel})`;
  return `${p.marca} ${p.modelo}`;
}

function marcaDisplay(p) {
  if (p.tipo === "accesorio") return p.marca || "Universal";
  return p.marca || "—";
}

function modeloDisplay(p) {
  if (p.tipo === "accesorio") return p.nombre || "—";
  return p.modelo || "—";
}

// ============================
// LOGIN
// ============================
function selectRole(role) {
  roleSeleccionado = role;
  document
    .querySelectorAll(".role-btn")
    .forEach((b) => b.classList.remove("active"));
  document.querySelector(`[data-role="${role}"]`).classList.add("active");
  const pinSection = document.getElementById("pin-section");
  if (role === "admin") {
    pinSection.classList.remove("hidden");
    setTimeout(() => document.querySelector(".pin-input")?.focus(), 100);
  } else {
    pinSection.classList.add("hidden");
  }
}

document.addEventListener("DOMContentLoaded", () => {
  migrarProductosSinEAN();
  actualizarDropdownMarca();
  const pinInputs = document.querySelectorAll(".pin-input");
  pinInputs.forEach((input, i) => {
    input.addEventListener("input", () => {
      if (input.value.length === 1 && i < pinInputs.length - 1)
        pinInputs[i + 1].focus();
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Backspace" && input.value === "" && i > 0)
        pinInputs[i - 1].focus();
      if (e.key === "Enter") handleLogin();
    });
  });
});

function handleLogin() {
  const error = document.getElementById("pin-error");
  error.classList.add("hidden");
  if (roleSeleccionado === "trabajador") {
    iniciarSesion("trabajador");
    return;
  }
  const pinInputs = document.querySelectorAll(".pin-input");
  const pin = Array.from(pinInputs)
    .map((i) => i.value)
    .join("");
  if (pin === PIN_ADMIN) {
    iniciarSesion("admin");
  } else {
    error.classList.remove("hidden");
    pinInputs.forEach((i) => (i.value = ""));
    pinInputs[0].focus();
  }
}

function iniciarSesion(rol) {
  rolActual = rol;
  document.getElementById("screen-login").classList.remove("active");
  document.getElementById("screen-app").classList.add("active");
  const badge = document.getElementById("role-badge");
  badge.textContent = rol === "admin" ? "👑 Administradora" : "👤 Trabajador";
  document.querySelectorAll(".admin-only").forEach((el) => {
    if (rol === "admin") el.classList.remove("hidden");
    else el.classList.add("hidden");
  });
  actualizarDropdownMarca();
  renderInventario();
  renderMovimientos();
  if (rol === "admin") renderReportes();
}

function logout() {
  rolActual = null;
  roleSeleccionado = "trabajador";
  filtroActivo = { tipo: "", marca: "", stockBajo: false };
  document.getElementById("btn-filtro-stock")?.classList.remove("active");
  selectRole("trabajador");
  document.getElementById("screen-app").classList.remove("active");
  document.getElementById("screen-login").classList.add("active");
  document.querySelectorAll(".pin-input").forEach((i) => (i.value = ""));
}

// ============================
// TABS
// ============================
function switchTab(tab) {
  document
    .querySelectorAll(".nav-tab")
    .forEach((t) => t.classList.remove("active"));
  document
    .querySelectorAll(".tab-content")
    .forEach((c) => c.classList.remove("active"));
  document.querySelector(`[data-tab="${tab}"]`).classList.add("active");
  document.getElementById(`tab-${tab}`).classList.add("active");
  if (tab === "reportes") renderReportes();
  if (tab === "movimientos") renderMovimientos();
}

// ============================
// SISTEMA DE FILTROS
// ============================
function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function actualizarDropdownMarca() {
  const productos = getProductos();
  const select = document.getElementById("filter-marca");
  const base = filtroActivo.tipo
    ? productos.filter((p) => p.tipo === filtroActivo.tipo)
    : productos;
  const marcas = [
    ...new Set(base.map((p) => marcaDisplay(p)).filter((m) => m && m !== "—")),
  ].sort();
  select.innerHTML = '<option value="">Marca</option>';
  marcas.forEach((m) => {
    const opt = document.createElement("option");
    opt.value = m;
    opt.textContent = m;
    select.appendChild(opt);
  });
}

function renderChips() {
  const container = document.getElementById("filtros-activos");
  if (!filtroActivo.tipo && !filtroActivo.marca && !filtroActivo.stockBajo) {
    container.classList.add("hidden");
    container.innerHTML = "";
    return;
  }
  container.classList.remove("hidden");
  container.innerHTML = "";
  if (filtroActivo.stockBajo) {
    const chip = document.createElement("span");
    chip.className = "filtro-chip";
    chip.innerHTML = `⚠️ Bajo stock (≤ ${STOCK_BAJO_MIN}) <button onclick="quitarFiltro('stockBajo')" class="chip-x">✕</button>`;
    container.appendChild(chip);
  }
  if (filtroActivo.tipo) {
    const chip = document.createElement("span");
    chip.className = "filtro-chip";
    chip.innerHTML = `📋 ${capitalize(filtroActivo.tipo)} <button onclick="quitarFiltro('tipo')" class="chip-x">✕</button>`;
    container.appendChild(chip);
  }
  if (filtroActivo.marca) {
    const chip = document.createElement("span");
    chip.className = "filtro-chip";
    chip.innerHTML = `🏷️ ${filtroActivo.marca} <button onclick="quitarFiltro('marca')" class="chip-x">✕</button>`;
    container.appendChild(chip);
  }
}

function toggleFiltroStockBajo() {
  filtroActivo.stockBajo = !filtroActivo.stockBajo;
  document
    .getElementById("btn-filtro-stock")
    ?.classList.toggle("active", filtroActivo.stockBajo);
  renderChips();
  paginaActual = 1;
  renderInventario();
}

function activarFiltroStockBajo() {
  switchTab("inventario");
  if (!filtroActivo.stockBajo) {
    filtroActivo.stockBajo = true;
    document.getElementById("btn-filtro-stock")?.classList.add("active");
    renderChips();
  }
  paginaActual = 1;
  renderInventario();
}

function onFiltroTipoChange() {
  filtroActivo.tipo = document.getElementById("filter-tipo").value;
  filtroActivo.marca = "";
  document.getElementById("filter-marca").value = "";
  actualizarDropdownMarca();
  renderChips();
  paginaActual = 1;
  renderInventario();
  document.getElementById("filter-tipo").value = "";
}

function onFiltroMarcaChange() {
  filtroActivo.marca = document.getElementById("filter-marca").value;
  renderChips();
  paginaActual = 1;
  renderInventario();
  document.getElementById("filter-marca").value = "";
}

function quitarFiltro(campo) {
  if (campo === "stockBajo") {
    filtroActivo.stockBajo = false;
    document.getElementById("btn-filtro-stock")?.classList.remove("active");
  } else {
    filtroActivo[campo] = "";
    if (campo === "tipo") {
      actualizarDropdownMarca();
      const marcas = [...new Set(getProductos().map((p) => marcaDisplay(p)))];
      if (!marcas.includes(filtroActivo.marca)) filtroActivo.marca = "";
    }
  }
  renderChips();
  paginaActual = 1;
  renderInventario();
}

// ============================
// INVENTARIO
// ============================
function renderInventario() {
  const productos = getProductos();
  const query = document.getElementById("search-input").value.toLowerCase();

  let filtrados = productos.filter((p) => {
    const nombre = nombreProducto(p).toLowerCase();
    const matchQuery =
      !query ||
      nombre.includes(query) ||
      p.marca?.toLowerCase().includes(query) ||
      p.modelo?.toLowerCase().includes(query) ||
      p.nombre?.toLowerCase().includes(query) ||
      p.color?.toLowerCase().includes(query) ||
      p.subtipo?.toLowerCase().includes(query) ||
      p.panel?.toLowerCase().includes(query);
    const matchTipo = !filtroActivo.tipo || p.tipo === filtroActivo.tipo;
    const matchMarca =
      !filtroActivo.marca || marcaDisplay(p) === filtroActivo.marca;
    const matchStockBajo = !filtroActivo.stockBajo || p.stock <= STOCK_BAJO_MIN;
    return matchQuery && matchTipo && matchMarca && matchStockBajo;
  });

  filtrados.sort((a, b) => {
    const ordenA = ORDEN_TIPO[a.tipo] || 99;
    const ordenB = ORDEN_TIPO[b.tipo] || 99;
    if (ordenA !== ordenB) return ordenA - ordenB;
    const marcaA = (a.marca || a.nombre || "").toLowerCase();
    const marcaB = (b.marca || b.nombre || "").toLowerCase();
    if (marcaA !== marcaB) return marcaA.localeCompare(marcaB);
    return (a.modelo || "")
      .toLowerCase()
      .localeCompare((b.modelo || "").toLowerCase());
  });

  totalPaginas = Math.max(
    1,
    Math.ceil(filtrados.length / PRODUCTOS_POR_PAGINA),
  );
  if (paginaActual > totalPaginas) paginaActual = 1;
  const inicio = (paginaActual - 1) * PRODUCTOS_POR_PAGINA;
  const paginados = filtrados.slice(inicio, inicio + PRODUCTOS_POR_PAGINA);

  const tbody = document.getElementById("tabla-body");
  const emptyState = document.getElementById("empty-state");
  tbody.innerHTML = "";

  if (filtrados.length === 0) {
    emptyState.classList.remove("hidden");
    document.getElementById("paginacion").classList.add("hidden");
  } else {
    emptyState.classList.add("hidden");
    paginados.forEach((p) => {
      const stockClass = p.stock <= STOCK_BAJO_MIN ? "stock-low" : "stock-ok";
      const pv = precioVenta(p).toFixed(2);
      const badgeClass = `badge-${p.tipo}`;

      const badgeImportacion = p.importado
        ? '<span class="badge-importado">🌏 Importado</span>'
        : '<span class="badge-local">🏪 Local</span>';

      let detalle = "—";
      if (p.tipo === "pantalla") {
        const panelInfo = p.panel || "Estándar";
        const marcoInfo = p.marco ? " · C/M" : "";
        detalle = panelInfo + marcoInfo;
      }
      if (p.tipo === "carcasa") detalle = p.color || "—";
      if (p.tipo === "protector") detalle = p.subtipo || "—";
      if (p.tipo === "accesorio") detalle = p.subtipo || "—";

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td class="col-codigo"><code class="ean-code">${p.ean13 || "—"}</code></td>
        <td class="col-importacion">${badgeImportacion}</td>
        <td class="col-marca">${marcaDisplay(p)}</td>
        <td class="col-modelo">${modeloDisplay(p)}</td>
        <td class="col-tipo"><span class="badge-tipo ${badgeClass}">${p.tipo}</span></td>
        <td class="col-detalle">${detalle}</td>
        <td class="col-stock"><span class="stock-num ${stockClass}">${p.stock}</span></td>
        ${rolActual === "admin" ? `<td class="col-costo">S/ ${Number(p.costo).toFixed(2)}</td>` : ""}
        ${rolActual === "admin" ? `<td class="col-ganancia">S/ ${Number(p.ganancia).toFixed(2)}</td>` : ""}
        <td class="col-venta"><strong>S/ ${pv}</strong></td>
        <td class="col-acciones">
        ${
          rolActual === "admin"
            ? `
          <button class="btn-icon" onclick="abrirModalImpresion('${p.id}')" title="Imprimir etiqueta">🖨️</button>
          <button class="btn-icon" onclick="editarProducto('${p.id}')" title="Editar">✏️</button>
          <button class="btn-icon danger" onclick="eliminarProducto('${p.id}')" title="Eliminar">🗑️</button>
        `
            : "—"
        }
        </td>
      `;
      tbody.appendChild(tr);
    });

    renderPaginacion(filtrados.length);
  }

  const bajos = productos.filter((p) => p.stock <= STOCK_BAJO_MIN);
  const alertas = document.getElementById("alertas-stock");
  if (bajos.length > 0) {
    alertas.classList.remove("hidden");
    alertas.innerHTML = `⚠️ <strong>${bajos.length} producto(s) con stock bajo (≤ ${STOCK_BAJO_MIN}):</strong> ${bajos.map((p) => `${marcaDisplay(p)} ${modeloDisplay(p)} (${p.stock} ud.)`).join(", ")} <span class="alertas-hint">— Clic para filtrar</span>`;
  } else {
    alertas.classList.add("hidden");
  }
}

// ============================
// PAGINACIÓN
// ============================
function renderPaginacion(total) {
  const paginacion = document.getElementById("paginacion");
  if (total <= PRODUCTOS_POR_PAGINA) {
    paginacion.classList.add("hidden");
    return;
  }
  paginacion.classList.remove("hidden");

  document.getElementById("pag-primera").disabled = paginaActual === 1;
  document.getElementById("pag-anterior").disabled = paginaActual === 1;
  document.getElementById("pag-siguiente").disabled =
    paginaActual === totalPaginas;
  document.getElementById("pag-ultima").disabled =
    paginaActual === totalPaginas;

  const numeros = document.getElementById("pag-numeros");
  numeros.innerHTML = "";

  let inicio = Math.max(1, paginaActual - 2);
  let fin = Math.min(totalPaginas, inicio + 4);
  if (fin - inicio < 4) inicio = Math.max(1, fin - 4);

  if (inicio > 1) {
    numeros.innerHTML += `<span class="pag-ellipsis">...</span>`;
  }
  for (let i = inicio; i <= fin; i++) {
    numeros.innerHTML += `<button class="pag-num ${i === paginaActual ? "active" : ""}" onclick="irPagina(${i})">${i}</button>`;
  }
  if (fin < totalPaginas) {
    numeros.innerHTML += `<span class="pag-ellipsis">...</span>`;
  }
}

function irPagina(num) {
  if (num < 1 || num > totalPaginas) return;
  paginaActual = num;
  renderInventario();
}

// ============================
// CAMBIO DINÁMICO DE TIPO
// ============================
function onTipoChange() {
  const tipo = document.getElementById("prod-tipo").value;
  const grupoPanel = document.getElementById("grupo-panel");
  const grupoMarco = document.getElementById("grupo-marco");
  const grupoSubtipo = document.getElementById("grupo-subtipo");
  const grupoMarca = document.getElementById("grupo-marca");
  const grupoModelo = document.getElementById("grupo-modelo");
  const grupoNombre = document.getElementById("grupo-nombre");
  const grupoColor = document.getElementById("grupo-color");
  const subtipoLabel = document.getElementById("subtipo-label");
  const subtipoSelect = document.getElementById("prod-subtipo");
  const marcaInput = document.getElementById("prod-marca");

  grupoPanel.style.display = "none";
  grupoMarco.style.display = "none";
  grupoSubtipo.style.display = "none";
  grupoMarca.style.display = "none";
  grupoModelo.style.display = "none";
  grupoNombre.style.display = "none";
  grupoColor.style.display = "none";
  grupoMarca.classList.remove("form-group-full");

  if (tipo === "pantalla") {
    grupoPanel.style.display = "block";
    grupoMarco.style.display = "block";
    grupoMarca.style.display = "block";
    grupoModelo.style.display = "block";
    marcaInput.placeholder = "Samsung, iPhone...";
  } else if (tipo === "carcasa") {
    grupoMarca.style.display = "block";
    grupoModelo.style.display = "block";
    grupoColor.style.display = "block";
    marcaInput.placeholder = "Samsung, iPhone...";
  } else if (tipo === "protector") {
    subtipoLabel.textContent = "Subtipo de protector";
    subtipoSelect.innerHTML = SUBTIPOS.protector
      .map((s) => `<option value="${s}">${s}</option>`)
      .join("");
    grupoSubtipo.style.display = "block";
    grupoMarca.style.display = "block";
    grupoModelo.style.display = "block";
    marcaInput.placeholder = "Samsung, iPhone...";
  } else if (tipo === "accesorio") {
    subtipoLabel.textContent = "Subtipo de accesorio";
    subtipoSelect.innerHTML = SUBTIPOS.accesorio
      .map((s) => `<option value="${s}">${s}</option>`)
      .join("");
    grupoSubtipo.style.display = "block";
    grupoMarca.style.display = "block";
    grupoMarca.classList.add("form-group-full");
    grupoNombre.style.display = "block";
    marcaInput.placeholder =
      "Ej: Anker, JBL, etc... (dejar vacío si es Universal)";
  }
}

function onSubtipoChange() {}

function onImportadoChange() {
  const importado = document.getElementById("prod-importado").checked;
  const grupoNac = document.getElementById("grupo-nac");
  grupoNac.style.display = importado ? "block" : "none";
  if (!importado) {
    document.getElementById("prod-nac").value = "";
    calcularPrecio();
  }
}

// ============================
// MODAL PRODUCTO
// ============================
function abrirModalProducto(id = null) {
  const modal = document.getElementById("modal-producto");
  const title = document.getElementById("modal-prod-title");

  [
    "prod-id",
    "prod-marca",
    "prod-modelo",
    "prod-color",
    "prod-nombre",
    "prod-panel",
  ].forEach((f) => (document.getElementById(f).value = ""));
  ["prod-costo", "prod-nac", "prod-ganancia", "prod-stock"].forEach(
    (f) => (document.getElementById(f).value = ""),
  );
  document.getElementById("prod-tipo").value = "pantalla";
  document.getElementById("prod-importado").checked = false;
  document.getElementById("prod-marco").checked = false;
  document.getElementById("grupo-nac").style.display = "none";
  document.getElementById("precio-venta-display").textContent = "S/ 0.00";
  onTipoChange();

  if (id) {
    const producto = getProductos().find((p) => p.id === id);
    if (!producto) return;
    title.textContent = "Editar Producto";

    document.getElementById("prod-id").value = producto.id;
    document.getElementById("prod-tipo").value = producto.tipo;
    onTipoChange();

    document.getElementById("prod-stock").value = producto.stock;
    document.getElementById("prod-costo").value = producto.costo;
    document.getElementById("prod-ganancia").value = producto.ganancia;
    document.getElementById("prod-importado").checked =
      producto.importado || false;

    if (producto.importado) {
      document.getElementById("grupo-nac").style.display = "block";
      document.getElementById("prod-nac").value = producto.nac || "";
    }

    if (producto.tipo === "pantalla") {
      document.getElementById("prod-marca").value = producto.marca || "";
      document.getElementById("prod-modelo").value = producto.modelo || "";
      document.getElementById("prod-panel").value = producto.panel || "";
      document.getElementById("prod-marco").checked = producto.marco || false;
    } else if (producto.tipo === "carcasa") {
      document.getElementById("prod-marca").value = producto.marca || "";
      document.getElementById("prod-modelo").value = producto.modelo || "";
      document.getElementById("prod-color").value = producto.color || "";
    } else if (producto.tipo === "protector") {
      document.getElementById("prod-marca").value = producto.marca || "";
      document.getElementById("prod-modelo").value = producto.modelo || "";
      document.getElementById("prod-subtipo").value =
        producto.subtipo || SUBTIPOS.protector[0];
    } else if (producto.tipo === "accesorio") {
      document.getElementById("prod-marca").value = producto.marca || "";
      document.getElementById("prod-subtipo").value =
        producto.subtipo || SUBTIPOS.accesorio[0];
      document.getElementById("prod-nombre").value = producto.nombre || "";
    }

    calcularPrecio();
  } else {
    title.textContent = "Nuevo Producto";
  }

  modal.classList.remove("hidden");
}

function calcularPrecio() {
  const costo = Number(document.getElementById("prod-costo").value) || 0;
  const nac = Number(document.getElementById("prod-nac").value) || 0;
  const ganancia = Number(document.getElementById("prod-ganancia").value) || 0;
  document.getElementById("precio-venta-display").textContent =
    `S/ ${(costo + nac + ganancia).toFixed(2)}`;
}

function guardarProducto() {
  const id = document.getElementById("prod-id").value;
  const tipo = document.getElementById("prod-tipo").value;
  const stock = Number(document.getElementById("prod-stock").value) || 0;
  const costo = Number(document.getElementById("prod-costo").value) || 0;
  const ganancia = Number(document.getElementById("prod-ganancia").value) || 0;
  const importado = document.getElementById("prod-importado").checked;
  const nac = importado
    ? Number(document.getElementById("prod-nac").value) || 0
    : 0;

  let marca = "",
    modelo = "",
    color = "",
    subtipo = "",
    nombre = "",
    panel = "",
    marco = false;

  if (tipo === "pantalla") {
    marca = document.getElementById("prod-marca").value.trim();
    modelo = document.getElementById("prod-modelo").value.trim();
    panel = document.getElementById("prod-panel").value.trim();
    marco = document.getElementById("prod-marco").checked;
    if (!marca || !modelo) {
      showToast("Marca y modelo son obligatorios", "error");
      return;
    }
  } else if (tipo === "carcasa") {
    marca = document.getElementById("prod-marca").value.trim();
    modelo = document.getElementById("prod-modelo").value.trim();
    color = document.getElementById("prod-color").value.trim();
    if (!marca || !modelo) {
      showToast("Marca y modelo son obligatorios", "error");
      return;
    }
  } else if (tipo === "protector") {
    marca = document.getElementById("prod-marca").value.trim();
    modelo = document.getElementById("prod-modelo").value.trim();
    subtipo = document.getElementById("prod-subtipo").value;
    if (!marca || !modelo) {
      showToast("Marca y modelo son obligatorios", "error");
      return;
    }
  } else if (tipo === "accesorio") {
    marca = document.getElementById("prod-marca").value.trim() || "Universal";
    subtipo = document.getElementById("prod-subtipo").value;
    nombre = document.getElementById("prod-nombre").value.trim();
    if (!nombre) {
      showToast("El nombre del accesorio es obligatorio", "error");
      return;
    }
  }

  const productos = getProductos();
  const productoData = {
    tipo,
    marca,
    modelo,
    color,
    subtipo,
    nombre,
    panel,
    marco,
    stock,
    costo,
    nac,
    ganancia,
    importado,
  };

  if (id) {
    const idx = productos.findIndex((p) => p.id === id);
    if (idx !== -1) productos[idx] = { ...productos[idx], ...productoData };
    showToast("Producto actualizado ✓", "success");
  } else {
    const ean13 = generarEAN13Unico(productos);
    if (!ean13) {
      showToast(
        "No se pudo generar un código único. Intenta de nuevo.",
        "error",
      );
      return;
    }
    productos.push({ id: generarId(), ean13, ...productoData });
    showToast("Producto agregado ✓", "success");
  }

  setProductos(productos);
  cerrarModal("modal-producto");
  paginaActual = 1;
  renderInventario();
  if (rolActual === "admin") renderReportes();
}

function editarProducto(id) {
  abrirModalProducto(id);
}

function eliminarProducto(id) {
  if (!confirm("¿Eliminar este producto?")) return;
  const productos = getProductos().filter((p) => p.id !== id);
  setProductos(productos);
  paginaActual = 1;
  renderInventario();
  renderReportes();
  showToast("Producto eliminado", "");
}

// ============================
// MOVIMIENTOS
// ============================
function abrirModalMovimiento(tipo) {
  const modal = document.getElementById("modal-movimiento");
  const title = document.getElementById("modal-mov-title");
  document.getElementById("mov-tipo").value = tipo;
  document.getElementById("mov-search").value = "";
  document.getElementById("mov-cantidad").value = "";
  document.getElementById("mov-nota").value = "";
  document.getElementById("mov-dropdown").classList.add("hidden");
  document.getElementById("mov-producto-seleccionado").classList.add("hidden");
  productoSeleccionadoMovimiento = null;
  title.textContent =
    tipo === "entrada" ? "📥 Registrar Entrada" : "📤 Registrar Venta";
  modal.classList.remove("hidden");
}

function filtrarProductosMovimiento() {
  const query = document.getElementById("mov-search").value.toLowerCase();
  const dropdown = document.getElementById("mov-dropdown");
  if (!query) {
    dropdown.classList.add("hidden");
    return;
  }

  const productos = getProductos().filter((p) => {
    const nombre = nombreProducto(p).toLowerCase();
    return (
      nombre.includes(query) ||
      p.marca?.toLowerCase().includes(query) ||
      p.modelo?.toLowerCase().includes(query) ||
      p.nombre?.toLowerCase().includes(query) ||
      p.subtipo?.toLowerCase().includes(query) ||
      p.panel?.toLowerCase().includes(query)
    );
  });

  if (productos.length === 0) {
    dropdown.classList.add("hidden");
    return;
  }

  dropdown.innerHTML = "";
  productos.slice(0, 8).forEach((p) => {
    const div = document.createElement("div");
    div.className = "mov-dropdown-item";
    div.textContent = `${marcaDisplay(p)} ${modeloDisplay(p)} (Stock: ${p.stock})`;
    div.onclick = () => seleccionarProductoMovimiento(p);
    dropdown.appendChild(div);
  });
  dropdown.classList.remove("hidden");
}

function seleccionarProductoMovimiento(p) {
  productoSeleccionadoMovimiento = p;
  document.getElementById("mov-search").value = "";
  document.getElementById("mov-dropdown").classList.add("hidden");
  const sel = document.getElementById("mov-producto-seleccionado");
  sel.classList.remove("hidden");
  document.getElementById("mov-prod-nombre").textContent =
    `${marcaDisplay(p)} ${modeloDisplay(p)} (Stock actual: ${p.stock})`;
}

function limpiarSeleccionMovimiento() {
  productoSeleccionadoMovimiento = null;
  document.getElementById("mov-producto-seleccionado").classList.add("hidden");
}

function guardarMovimiento() {
  if (!productoSeleccionadoMovimiento) {
    showToast("Selecciona un producto", "error");
    return;
  }
  const cantidad = Number(document.getElementById("mov-cantidad").value);
  if (!cantidad || cantidad < 1) {
    showToast("Ingresa una cantidad válida", "error");
    return;
  }

  const tipo = document.getElementById("mov-tipo").value;
  const nota = document.getElementById("mov-nota").value.trim();
  const productos = getProductos();
  const idx = productos.findIndex(
    (p) => p.id === productoSeleccionadoMovimiento.id,
  );
  if (idx === -1) return;

  if (tipo === "salida" && productos[idx].stock < cantidad) {
    showToast("Stock insuficiente", "error");
    return;
  }

  if (tipo === "entrada") productos[idx].stock += cantidad;
  else productos[idx].stock -= cantidad;
  setProductos(productos);

  const movimientos = getMovimientos();
  const pv = precioVenta(productos[idx]);
  movimientos.unshift({
    id: generarId(),
    tipo,
    productoId: productoSeleccionadoMovimiento.id,
    productoNombre: `${marcaDisplay(productos[idx])} ${modeloDisplay(productos[idx])}`,
    cantidad,
    precio: pv,
    nota,
    rol: rolActual,
    fecha: new Date().toISOString(),
  });
  setMovimientos(movimientos);

  cerrarModal("modal-movimiento");
  renderInventario();
  renderMovimientos();
  if (rolActual === "admin") renderReportes();
  showToast(
    `${tipo === "entrada" ? "Entrada" : "Venta"} registrada ✓`,
    "success",
  );
}

function renderMovimientos() {
  const hoy = new Date().toDateString();
  const movimientos = getMovimientos().filter(
    (m) => new Date(m.fecha).toDateString() === hoy,
  );
  const tbody = document.getElementById("mov-body");
  const empty = document.getElementById("mov-empty");
  tbody.innerHTML = "";

  if (movimientos.length === 0) {
    empty.classList.remove("hidden");
  } else {
    empty.classList.add("hidden");
    movimientos.forEach((m) => {
      const hora = new Date(m.fecha).toLocaleTimeString("es-PE", {
        hour: "2-digit",
        minute: "2-digit",
      });
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${hora}</td>
        <td><span class="badge-mov badge-${m.tipo}">${m.tipo === "entrada" ? "📥 Entrada" : "📤 Venta"}</span></td>
        <td>${m.productoNombre}${m.nota ? ` <small style="color:var(--text3)">· ${m.nota}</small>` : ""}</td>
        <td><strong>${m.cantidad}</strong></td>
        ${rolActual === "admin" && m.tipo === "salida" ? `<td>S/ ${(m.precio * m.cantidad).toFixed(2)}</td>` : rolActual === "admin" ? "<td>—</td>" : ""}
        <td>${m.rol === "admin" ? "👑" : "👤"}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  if (rolActual === "admin") {
    const entradas = movimientos
      .filter((m) => m.tipo === "entrada")
      .reduce((a, m) => a + m.cantidad, 0);
    const salidas = movimientos
      .filter((m) => m.tipo === "salida")
      .reduce((a, m) => a + m.cantidad, 0);
    const ingresos = movimientos
      .filter((m) => m.tipo === "salida")
      .reduce((a, m) => a + m.precio * m.cantidad, 0);
    document.getElementById("resumen-entradas").textContent = entradas;
    document.getElementById("resumen-salidas").textContent = salidas;
    document.getElementById("resumen-ingresos").textContent =
      `S/ ${ingresos.toFixed(2)}`;
  }
}

// ============================
// REPORTES
// ============================
function renderReportes() {
  const productos = getProductos();
  const total = productos.length;
  const bajos = productos.filter((p) => p.stock <= STOCK_BAJO_MIN).length;
  const valorInventario = productos.reduce(
    (a, p) => a + (Number(p.costo) + Number(p.nac || 0)) * p.stock,
    0,
  );
  const gananciaPotencial = productos.reduce(
    (a, p) => a + Number(p.ganancia) * p.stock,
    0,
  );

  document.getElementById("rep-total").textContent = total;
  document.getElementById("rep-bajo").textContent = bajos;
  document.getElementById("rep-valor").textContent =
    `S/ ${valorInventario.toFixed(2)}`;
  document.getElementById("rep-ganancia").textContent =
    `S/ ${gananciaPotencial.toFixed(2)}`;

  const tbody = document.getElementById("rep-bajo-body");
  tbody.innerHTML = "";
  productos
    .filter((p) => p.stock <= STOCK_BAJO_MIN)
    .forEach((p) => {
      const pv = precioVenta(p).toFixed(2);
      const tr = document.createElement("tr");
      tr.innerHTML = `
      <td>${marcaDisplay(p)}</td>
      <td>${modeloDisplay(p)}</td>
      <td><span class="badge-tipo badge-${p.tipo}">${p.tipo}</span></td>
      <td><span class="stock-num stock-low">${p.stock}</span></td>
      <td>S/ ${pv}</td>
    `;
      tbody.appendChild(tr);
    });
}

// ============================
// EXPORTAR EXCEL (CSV)
// ============================
function exportarExcel() {
  const productos = getProductos();
  const headers = [
    "Importación",
    "Marca",
    "Modelo",
    "Tipo",
    "Tipo de Panel",
    "Con Marco",
    "Subtipo",
    "Color",
    "Stock",
    "Costo",
    "Nacionalización",
    "Ganancia",
    "Precio Venta",
  ];
  const rows = productos.map((p) => {
    const pv = precioVenta(p).toFixed(2);
    return [
      p.importado ? "Importado" : "Local",
      marcaDisplay(p),
      modeloDisplay(p),
      p.tipo,
      p.panel || "",
      p.tipo === "pantalla" ? (p.marco ? "C/M" : "S/M") : "",
      p.subtipo || "",
      p.color || "",
      p.stock,
      p.costo,
      p.nac || 0,
      p.ganancia,
      pv,
    ];
  });

  const csv = [headers, ...rows].map((r) => r.join(",")).join("\n");
  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `inventario_${new Date().toLocaleDateString("es-PE").replace(/\//g, "-")}.csv`;
  a.click();
  showToast("Exportado a Excel ✓", "success");
}

// ============================
// MODAL HELPERS
// ============================
function cerrarModal(id) {
  document.getElementById(id).classList.add("hidden");
}
function cerrarModalSiOverlay(event, id) {
  if (event.target === document.getElementById(id)) cerrarModal(id);
}

// ============================
// TOAST
// ============================
let toastTimer = null;
function showToast(msg, tipo = "") {
  const toast = document.getElementById("toast");
  toast.textContent = msg;
  toast.className = `toast ${tipo}`;
  toast.classList.remove("hidden");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add("hidden"), 2500);
}

document.addEventListener("click", (e) => {
  if (!e.target.closest("#mov-search") && !e.target.closest("#mov-dropdown")) {
    document.getElementById("mov-dropdown")?.classList.add("hidden");
  }
});