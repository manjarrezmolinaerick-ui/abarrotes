/* =========================================================
   Abarrotes La Esquina — Control de stock y punto de venta
   JavaScript puro + Supabase (base de datos PostgreSQL en la nube).
   Tablas: productos, ventas, venta_detalle  (ver base-de-datos.sql)
   ========================================================= */


/* ---------------------------------------------------------
   1. CONFIGURACIÓN
   --------------------------------------------------------- */
const NOMBRE_TIENDA = "Abarrotes La Esquina";
const DIAS_ALERTA_CADUCIDAD = 14;   // avisa si caduca en 14 días o menos

// Conexión a Supabase (proyecto "abarrotes-stock").
// La clave publicable está hecha para usarse en páginas web; la seguridad
// la ponen las reglas (RLS) de la base de datos.
const SUPABASE_URL = "https://ejsfsvjzxqahqcitzoxe.supabase.co";
const SUPABASE_KEY = "sb_publishable_WP1RSmD2iFy2F-sxKtaXvw_pOtKilw9";
const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// Categorías: ícono por defecto y color del fondo del ícono
const CATEGORIAS = {
  "Abarrotes":        { icono: "🌾", color: "#FDF1DC" },
  "Enlatados":        { icono: "🥫", color: "#FBE7E4" },
  "Bebidas":          { icono: "🥤", color: "#E5EDF8" },
  "Lácteos y huevo":  { icono: "🥛", color: "#E6F3F8" },
  "Botanas y dulces": { icono: "🍪", color: "#F6EADF" },
  "Panadería":        { icono: "🍞", color: "#F8EEDD" },
  "Limpieza":         { icono: "🧴", color: "#E3EFE8" },
  "Higiene personal": { icono: "🧼", color: "#EFE8F8" },
};

const UNIDADES = ["Pieza", "Paquete", "Bolsa", "Botella", "Lata", "Caja", "Frasco", "Barra", "Tableta", "Kilo", "Litro"];

const EMOJIS = ["🍚","🌰","🍬","🛢️","🌽","🧂","🍝","🐟","🌶️","🥫","🥤","💧","🍊","☕","⚡","🧃",
                "🥛","🍓","🧀","🧈","🥚","🍟","🍪","🍫","🍞","🧺","🍽️","🧴","🧻","🦷","🧼","🍅",
                "🥑","🍌","🍎","🥩","🍗","🍺"];

/* 30 productos de ejemplo
   [ícono, nombre, marca, categoría, contenido, unidad, precio compra, precio venta,
    stock, stock mínimo, unidades vendidas, proveedor, caducidad] */
const PRODUCTOS_EJEMPLO = [
  ["🍚","Arroz blanco","Verde Valle","Abarrotes","1 kg","Paquete",24,32,40,10,85,"Distribuidora La Central","2027-08-15"],
  ["🌰","Frijol negro","Verde Valle","Abarrotes","1 kg","Paquete",30,42,6,10,70,"Distribuidora La Central","2027-06-30"],
  ["🍬","Azúcar estándar","Zulka","Abarrotes","1 kg","Paquete",26,34,35,12,92,"Distribuidora La Central","2028-01-10"],
  ["🛢️","Aceite vegetal","Nutrioli","Abarrotes","850 ml","Botella",38,49,18,8,55,"Abarrotera del Valle","2027-11-20"],
  ["🌽","Harina de maíz","Maseca","Abarrotes","1 kg","Paquete",19,26,0,10,110,"Abarrotera del Valle","2027-04-05"],
  ["🧂","Sal de mesa","La Fina","Abarrotes","1 kg","Paquete",9,14,25,5,12,"Abarrotera del Valle","2029-12-31"],
  ["🍝","Sopa de fideo","La Moderna","Abarrotes","200 g","Paquete",7,11,60,15,130,"Distribuidora La Central","2027-09-18"],
  ["🐟","Atún en agua","Dolores","Enlatados","140 g","Lata",18,25,22,10,64,"Abarrotera del Valle","2028-03-01"],
  ["🌶️","Chiles jalapeños","La Costeña","Enlatados","220 g","Lata",13,19,14,6,28,"Abarrotera del Valle","2028-05-12"],
  ["🥫","Frijoles refritos","La Sierra","Enlatados","430 g","Lata",16,23,3,6,31,"Abarrotera del Valle","2027-10-22"],
  ["🥤","Refresco de cola","Coca-Cola","Bebidas","600 ml","Botella",13,18,48,24,210,"Embotelladora Regional","2027-03-15"],
  ["💧","Agua natural","Bonafont","Bebidas","1.5 L","Botella",10,15,30,12,95,"Embotelladora Regional","2027-12-01"],
  ["🍊","Jugo de naranja","Jumex","Bebidas","1 L","Caja",20,28,9,8,22,"Embotelladora Regional","2027-02-20"],
  ["☕","Café soluble","Nescafé Clásico","Bebidas","120 g","Frasco",62,79,7,5,18,"Abarrotera del Valle","2028-02-14"],
  ["⚡","Bebida energética","Vive 100","Bebidas","500 ml","Botella",13,20,12,6,9,"Embotelladora Regional","2027-07-07"],
  ["🥛","Leche entera","Lala","Lácteos y huevo","1 L","Caja",22,28,0,15,180,"Lácteos San Pedro","2026-12-20"],
  ["🍓","Yogur bebible fresa","Yoplait","Lácteos y huevo","250 g","Botella",9,14,20,10,46,"Lácteos San Pedro","2026-12-18"],
  ["🧀","Queso panela","Nochebuena","Lácteos y huevo","400 g","Pieza",55,72,5,4,15,"Lácteos San Pedro","2026-12-15"],
  ["🧈","Mantequilla","Gloria","Lácteos y huevo","90 g","Barra",18,25,16,5,7,"Lácteos San Pedro","2027-01-30"],
  ["🥚","Huevo blanco","San Juan","Lácteos y huevo","12 pzas","Paquete",36,48,8,10,120,"Granja El Gallo","2026-12-22"],
  ["🍟","Papas fritas sal","Sabritas","Botanas y dulces","45 g","Bolsa",14,19,26,12,140,"Botanas del Centro","2027-02-28"],
  ["🍪","Galletas Marías","Gamesa","Botanas y dulces","170 g","Paquete",10,15,30,10,58,"Botanas del Centro","2027-05-10"],
  ["🍫","Chocolate de mesa","Abuelita","Botanas y dulces","90 g","Tableta",15,22,18,5,6,"Abarrotera del Valle","2027-09-01"],
  ["🍞","Pan de caja blanco","Bimbo","Panadería","640 g","Bolsa",42,52,4,8,98,"Panificadora del Sur","2026-12-08"],
  ["🧺","Detergente en polvo","Ariel","Limpieza","900 g","Bolsa",38,52,15,6,33,"Higiene y Hogar MX",""],
  ["🍽️","Lavatrastes en pasta","Axion","Limpieza","425 g","Pieza",22,30,20,6,27,"Higiene y Hogar MX",""],
  ["🧴","Cloro","Cloralex","Limpieza","1 L","Botella",14,20,0,6,41,"Higiene y Hogar MX","2027-06-01"],
  ["🧻","Papel higiénico","Pétalo","Limpieza","4 rollos","Paquete",30,40,22,8,61,"Higiene y Hogar MX",""],
  ["🦷","Pasta dental","Colgate","Higiene personal","100 ml","Caja",24,33,13,5,19,"Higiene y Hogar MX","2028-08-01"],
  ["🧼","Jabón de tocador","Zest","Higiene personal","150 g","Pieza",12,18,28,8,4,"Higiene y Hogar MX",""],
];


/* ---------------------------------------------------------
   2. ESTADO DE LA APLICACIÓN
   --------------------------------------------------------- */
let productos = [];          // inventario
let ventas = [];             // historial de ventas
let carrito = [];            // cuenta actual: [{ id, cantidad }]
let editandoId = null;       // id del producto que se está editando
let iconoManual = false;     // true si el usuario eligió un ícono a mano
let accionConfirmada = null; // función a ejecutar al confirmar un modal
let surtiendoId = null;      // id del producto que se va a surtir
let filtroPOS = { texto: "", categoria: "Todas", verAgotados: true };


/* ---------------------------------------------------------
   3. UTILIDADES
   --------------------------------------------------------- */
const $ = (selector) => document.querySelector(selector);
const dinero = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const fmt = (n) => dinero.format(n || 0);
const num = (n) => new Intl.NumberFormat("es-MX").format(n || 0);

// Evita que el texto escrito por el usuario se interprete como HTML
function esc(texto) {
  return String(texto ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function buscarProducto(id) { return productos.find((p) => p.id === id); }

function siguienteCodigo() {
  const mayor = productos.reduce((m, p) => Math.max(m, parseInt((p.codigo || "").split("-")[1]) || 0), 0);
  return "ABR-" + String(mayor + 1).padStart(3, "0");
}

// ok = disponible · bajo = en o por debajo del mínimo · agotado = 0 piezas
function estadoDe(p) {
  if (p.stock <= 0) return "agotado";
  if (p.stock <= p.stockMinimo) return "bajo";
  return "ok";
}
const ESTADOS = {
  ok:      { texto: "Disponible", icono: "fa-circle-check" },
  bajo:    { texto: "Stock bajo", icono: "fa-triangle-exclamation" },
  agotado: { texto: "Agotado",    icono: "fa-circle-xmark" },
};
function chipEstado(p) {
  const e = estadoDe(p);
  return `<span class="estado ${e}"><i class="fa-solid ${ESTADOS[e].icono}"></i>${ESTADOS[e].texto}</span>`;
}

// Rotación: qué porcentaje de la mercancía ya salió (vendidos / (vendidos + stock))
function rotacion(p) {
  const total = p.vendidos + p.stock;
  return total ? p.vendidos / total : 0;
}

function diasParaCaducar(p) {
  if (!p.caducidad) return null;
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  const cad = new Date(p.caducidad + "T00:00:00");
  return Math.round((cad - hoy) / 86400000);
}

function iconoProducto(p, clase = "prod-icono") {
  const color = CATEGORIAS[p.categoria]?.color || "#F6F3EC";
  return `<div class="${clase}" style="background:${color}">${p.icono}</div>`;
}

// Sugerencia de cuántas piezas pedir: llegar al doble del mínimo
function sugerenciaPedido(p) { return Math.max(p.stockMinimo * 2 - p.stock, 1); }


/* ---------------------------------------------------------
   4. BASE DE DATOS (Supabase)
   En la base las columnas usan guion_bajo (precio_venta) y en
   JavaScript usamos camelCase (precioVenta); estas funciones traducen.
   --------------------------------------------------------- */
function productoDesdeBD(f) {
  return {
    id: f.id, codigo: f.codigo, icono: f.icono, nombre: f.nombre, marca: f.marca,
    categoria: f.categoria, contenido: f.contenido, unidad: f.unidad,
    precioCompra: Number(f.precio_compra), precioVenta: Number(f.precio_venta),
    stock: f.stock, stockMinimo: f.stock_minimo, vendidos: f.vendidos,
    proveedor: f.proveedor, caducidad: f.caducidad || "",
  };
}

function productoHaciaBD(p) {
  return {
    icono: p.icono, nombre: p.nombre, marca: p.marca, categoria: p.categoria,
    contenido: p.contenido, unidad: p.unidad,
    precio_compra: p.precioCompra, precio_venta: p.precioVenta,
    stock: p.stock, stock_minimo: p.stockMinimo,
    proveedor: p.proveedor, caducidad: p.caducidad || null,
  };
}

function ventaDesdeBD(v) {
  return {
    folio: v.folio, fecha: v.fecha,
    total: Number(v.total), pago: Number(v.pago), cambio: Number(v.cambio),
    items: (v.venta_detalle || []).map((d) => ({
      id: d.producto_id, icono: d.icono, nombre: d.nombre, contenido: d.contenido,
      precio: Number(d.precio), cantidad: d.cantidad,
    })),
  };
}

// Los 30 productos de ejemplo en el formato de la base de datos
function ejemplosParaBD() {
  return PRODUCTOS_EJEMPLO.map((f, i) => ({
    codigo: "ABR-" + String(i + 1).padStart(3, "0"),
    icono: f[0], nombre: f[1], marca: f[2], categoria: f[3], contenido: f[4], unidad: f[5],
    precio_compra: f[6], precio_venta: f[7], stock: f[8], stock_minimo: f[9], vendidos: f[10],
    proveedor: f[11], caducidad: f[12],
  }));
}

// Trae productos y las ventas recientes desde Supabase
async function cargarDatos() {
  const [rp, rv] = await Promise.all([
    db.from("productos").select("*").order("creado_en", { ascending: false }).order("codigo"),
    db.from("ventas").select("*, venta_detalle(*)").order("fecha", { ascending: false }).limit(100),
  ]);
  if (rp.error) throw rp.error;
  if (rv.error) throw rv.error;
  productos = rp.data.map(productoDesdeBD);
  ventas = rv.data.map(ventaDesdeBD);
}

// Vuelve a leer la base y redibuja la página
async function recargar() {
  try {
    await cargarDatos();
    renderTodo();
    marcarConexion(true);
  } catch (e) {
    errorBD(e);
  }
}

function errorBD(e) {
  console.error(e);
  marcarConexion(false);
  toast(e?.message || "No se pudo conectar con la base de datos", "error");
}

function marcarConexion(ok) {
  const el = $("#estadoConexion");
  el.className = "conexion " + (ok ? "ok" : "mal");
  el.innerHTML = ok
    ? `<i class="fa-solid fa-database"></i><span>Conectado</span>`
    : `<i class="fa-solid fa-plug-circle-xmark"></i><span>Sin conexión</span>`;
}

// Deshabilita un botón mientras se espera a la base de datos
async function conBoton(boton, tarea, texto = "Guardando…") {
  if (boton.disabled) return;
  const html = boton.innerHTML;
  boton.disabled = true;
  boton.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> ${texto}`;
  try { await tarea(); }
  finally {
    boton.disabled = false;
    // si nadie cambió el texto del botón mientras tanto, regresa el original
    if (boton.innerHTML.includes("fa-spinner")) boton.innerHTML = html;
  }
}

// Tiempo real: si otra caja o computadora cambia algo, esta página se actualiza sola
let temporizadorRealtime = null;
function escucharCambios() {
  const refrescar = () => {
    clearTimeout(temporizadorRealtime);
    temporizadorRealtime = setTimeout(recargar, 400);
  };
  db.channel("cambios-tienda")
    .on("postgres_changes", { event: "*", schema: "public", table: "productos" }, refrescar)
    .on("postgres_changes", { event: "*", schema: "public", table: "ventas" }, refrescar)
    .subscribe();
}


/* ---------------------------------------------------------
   5. AVISOS (toasts) Y MODALES
   --------------------------------------------------------- */
function toast(mensaje, tipo = "exito") {
  const iconos = { exito: "fa-circle-check", error: "fa-circle-exclamation", aviso: "fa-triangle-exclamation" };
  const div = document.createElement("div");
  div.className = `toast ${tipo}`;
  div.innerHTML = `<i class="fa-solid ${iconos[tipo]}"></i><span>${esc(mensaje)}</span>`;
  $("#toasts").appendChild(div);
  setTimeout(() => { div.classList.add("saliendo"); setTimeout(() => div.remove(), 300); }, 2800);
}

function abrirModal(id) { document.getElementById(id).classList.add("abierto"); }
function cerrarModal(id) { document.getElementById(id).classList.remove("abierto"); }

function confirmar(titulo, texto, textoBoton, accion) {
  $("#confirmarTitulo").textContent = titulo;
  $("#confirmarTexto").textContent = texto;
  $("#btnConfirmar").textContent = textoBoton;
  accionConfirmada = accion;
  abrirModal("modalConfirmar");
}


/* ---------------------------------------------------------
   6. PANEL DE ADMINISTRACIÓN
   --------------------------------------------------------- */

// 6.1 Indicadores (KPIs)
function renderKPIs() {
  const enStock   = productos.reduce((s, p) => s + p.stock, 0);
  const vendidos  = productos.reduce((s, p) => s + p.vendidos, 0);
  const bajos     = productos.filter((p) => estadoDe(p) === "bajo").length;
  const agotados  = productos.filter((p) => estadoDe(p) === "agotado").length;
  const valor     = productos.reduce((s, p) => s + p.stock * p.precioCompra, 0);

  const kpis = [
    { icono: "fa-boxes-stacked",      tono: "t-verde",   valor: num(productos.length), etiqueta: "Productos registrados" },
    { icono: "fa-arrow-right-from-bracket", tono: "t-azul", valor: num(vendidos),     etiqueta: "Unidades que salieron" },
    { icono: "fa-warehouse",          tono: "t-mostaza", valor: num(enStock),          etiqueta: "Unidades que se quedan" },
    { icono: "fa-truck-ramp-box",     tono: "t-naranja", valor: num(bajos),            etiqueta: "Por surtir (stock bajo)" },
    { icono: "fa-ban",                tono: "t-rojo",    valor: num(agotados),         etiqueta: "Productos agotados" },
    { icono: "fa-sack-dollar",        tono: "t-verde",   valor: fmt(valor),            etiqueta: "Valor del inventario" },
  ];

  $("#kpis").innerHTML = kpis.map((k) => `
    <div class="kpi">
      <div class="kpi-icono ${k.tono}"><i class="fa-solid ${k.icono}"></i></div>
      <div class="kpi-valor">${k.valor}</div>
      <div class="kpi-etiqueta">${k.etiqueta}</div>
    </div>`).join("");
}

// 6.2 Balance: lo que sale vs lo que se queda
function renderBalance() {
  const sale  = productos.reduce((s, p) => s + p.vendidos, 0);
  const queda = productos.reduce((s, p) => s + p.stock, 0);
  const total = sale + queda || 1;
  const pSale = Math.round((sale / total) * 100);

  const filas = Object.keys(CATEGORIAS).map((cat) => {
    const lista = productos.filter((p) => p.categoria === cat);
    if (!lista.length) return "";
    const s = lista.reduce((a, p) => a + p.vendidos, 0);
    const q = lista.reduce((a, p) => a + p.stock, 0);
    const t = s + q || 1;
    return `
      <div class="balance-fila" title="Salieron ${s} · Se quedan ${q}">
        <span class="nombre">${CATEGORIAS[cat].icono} ${cat}</span>
        <div class="barra-doble">
          <div class="sale" style="width:${(s / t) * 100}%"></div>
          <div class="queda" style="width:${(q / t) * 100}%"></div>
        </div>
        <span class="pct">${Math.round((s / t) * 100)}% sale</span>
      </div>`;
  }).join("");

  $("#balance").innerHTML = `
    <div class="balance-cifras">
      <div class="balance-cifra sale"><b>${num(sale)}</b><span><i class="fa-solid fa-arrow-up-right-from-square"></i> unidades salieron</span></div>
      <div class="balance-cifra queda"><b>${num(queda)}</b><span><i class="fa-solid fa-box"></i> unidades se quedan</span></div>
    </div>
    <div class="barra-doble grande">
      <div class="sale" style="width:${pSale}%"></div>
      <div class="queda" style="width:${100 - pSale}%"></div>
    </div>
    <div class="barra-leyenda"><span>● Sale ${pSale}%</span><span>Se queda ${100 - pSale}% ●</span></div>
    <div class="balance-categorias">${filas}</div>`;
}

// 6.3 Tabla de inventario
function renderTabla() {
  const texto = $("#buscarInventario").value.trim().toLowerCase();
  const cat = $("#filtroCategoria").value;
  const est = $("#filtroEstado").value;

  const lista = productos.filter((p) => {
    const coincide = `${p.nombre} ${p.marca} ${p.codigo}`.toLowerCase().includes(texto);
    const enCat = cat === "Todas" || p.categoria === cat;
    const enEst = est === "todos" || estadoDe(p) === est;
    return coincide && enCat && enEst;
  });

  $("#conteoInventario").textContent = `${lista.length} de ${productos.length} productos`;

  if (!lista.length) {
    $("#tablaInventario").innerHTML = `<tr><td colspan="10"><div class="vacio"><i class="fa-solid fa-box-open"></i>No hay productos con esos filtros.</div></td></tr>`;
    return;
  }

  $("#tablaInventario").innerHTML = lista.map((p) => {
    const r = rotacion(p);
    const dias = diasParaCaducar(p);
    const alertaCad = dias !== null && dias <= DIAS_ALERTA_CADUCIDAD
      ? `<span class="cad-alerta"><i class="fa-regular fa-clock"></i>${dias < 0 ? "Caducado" : `Caduca en ${dias} d`}</span>`
      : "";
    return `
      <tr>
        <td>
          <div class="prod">
            ${iconoProducto(p)}
            <div>
              <div class="prod-nombre">${esc(p.nombre)}</div>
              <div class="prod-sub">${esc(p.codigo)} · ${esc(p.marca)} · ${esc(p.contenido)} ${alertaCad}</div>
            </div>
          </div>
        </td>
        <td>${esc(p.categoria)}</td>
        <td class="num">${fmt(p.precioCompra)}</td>
        <td class="num"><b>${fmt(p.precioVenta)}</b></td>
        <td class="num"><b>${p.stock}</b></td>
        <td class="num">${p.stockMinimo}</td>
        <td class="num">${p.vendidos}</td>
        <td>
          <div class="rotacion" title="${p.vendidos} salieron · ${p.stock} se quedan">
            <div class="barra-doble">
              <div class="sale" style="width:${r * 100}%"></div>
              <div class="queda" style="width:${(1 - r) * 100}%"></div>
            </div>
            <small>${Math.round(r * 100)}%</small>
          </div>
        </td>
        <td>${chipEstado(p)}</td>
        <td class="acciones-col">
          <button class="btn-icono surtir" title="Surtir" onclick="abrirSurtir('${p.id}')"><i class="fa-solid fa-plus"></i></button>
          <button class="btn-icono" title="Editar" onclick="editarProducto('${p.id}')"><i class="fa-solid fa-pen"></i></button>
          <button class="btn-icono eliminar" title="Eliminar" onclick="eliminarProducto('${p.id}')"><i class="fa-solid fa-trash-can"></i></button>
        </td>
      </tr>`;
  }).join("");
}

// 6.4 Productos que han salido (de más a menos vendidos)
function renderSalidas() {
  const lista = productos.filter((p) => p.vendidos > 0).sort((a, b) => b.vendidos - a.vendidos);
  const max = lista[0]?.vendidos || 1;

  if (!lista.length) {
    $("#listaSalidas").innerHTML = `<li class="vacio">Aún no ha salido mercancía.</li>`;
    return;
  }
  $("#listaSalidas").innerHTML = lista.map((p, i) => `
    <li>
      <span class="posicion">${i + 1}</span>
      ${iconoProducto(p)}
      <div class="info">
        <b>${esc(p.nombre)}</b>
        <small>${esc(p.marca)} · ${esc(p.contenido)}</small>
        <div class="mini-barra"><span style="width:${(p.vendidos / max) * 100}%"></span></div>
      </div>
      <div class="dato">${p.vendidos} uds<small>${fmt(p.vendidos * p.precioVenta)}</small></div>
    </li>`).join("");
}

// 6.5 Productos que hay que volver a surtir / sustituir
function renderReabastecer() {
  const lista = productos.filter((p) => estadoDe(p) !== "ok")
    .sort((a, b) => (a.stock - a.stockMinimo) - (b.stock - b.stockMinimo));

  if (!lista.length) {
    $("#listaReabastecer").innerHTML = `<li class="vacio"><i class="fa-solid fa-circle-check"></i>Todo el stock está en orden.</li>`;
    return;
  }
  $("#listaReabastecer").innerHTML = lista.map((p) => `
    <li>
      ${iconoProducto(p)}
      <div class="info">
        <b>${esc(p.nombre)}</b>
        <small>${p.stock === 0 ? "Sin piezas" : `Quedan ${p.stock} de mín. ${p.stockMinimo}`} · pedir ${sugerenciaPedido(p)}</small>
        <div style="margin-top:4px">${chipEstado(p)}</div>
      </div>
      <button class="btn-mini" onclick="abrirSurtir('${p.id}')"><i class="fa-solid fa-plus"></i>Surtir</button>
    </li>`).join("");
}

// 6.6 Los que menos se venden
function renderMenosVendidos() {
  const lista = [...productos].sort((a, b) => a.vendidos - b.vendidos).slice(0, 8);
  const max = Math.max(...productos.map((p) => p.vendidos), 1);

  $("#listaMenosVendidos").innerHTML = lista.map((p, i) => `
    <li>
      <span class="posicion">${i + 1}</span>
      ${iconoProducto(p)}
      <div class="info">
        <b>${esc(p.nombre)}</b>
        <small>${p.stock} en anaquel · ${Math.round(rotacion(p) * 100)}% de rotación</small>
        <div class="mini-barra baja"><span style="width:${Math.max((p.vendidos / max) * 100, 2)}%"></span></div>
      </div>
      <div class="dato">${p.vendidos} uds<small>vendidas</small></div>
    </li>`).join("");
}

// 6.7 Historial de ventas
function renderHistorial() {
  const totalDinero = ventas.reduce((s, v) => s + v.total, 0);
  $("#resumenHistorial").textContent = ventas.length
    ? `Últimas ${ventas.length} ventas · ${fmt(totalDinero)} cobrados`
    : "";

  if (!ventas.length) {
    $("#historialVentas").innerHTML = `<div class="vacio"><i class="fa-solid fa-receipt"></i>Todavía no hay ventas registradas. Cobra una cuenta en el Punto de venta.</div>`;
    return;
  }

  $("#historialVentas").innerHTML = `<div class="historial">` + ventas.slice(0, 20).map((v) => {
    const piezas = v.items.reduce((s, it) => s + it.cantidad, 0);
    const fecha = new Date(v.fecha).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" });
    return `
      <div class="venta-fila">
        <span class="folio">${v.folio}</span>
        <span class="fecha-venta">${fecha}</span>
        <span>${piezas} artículo${piezas === 1 ? "" : "s"}</span>
        <span class="total">${fmt(v.total)}</span>
        <button class="btn-icono" title="Ver ticket" onclick="verTicket('${v.folio}')"><i class="fa-solid fa-receipt"></i></button>
      </div>`;
  }).join("") + `</div>`;
}


/* ---------------------------------------------------------
   7. FORMULARIO: AGREGAR / EDITAR / ELIMINAR / SURTIR
   --------------------------------------------------------- */
function llenarSelects() {
  const opcionesCat = Object.keys(CATEGORIAS).map((c) => `<option value="${c}">${CATEGORIAS[c].icono} ${c}</option>`).join("");
  $("#categoriaProducto").innerHTML = opcionesCat;
  $("#filtroCategoria").innerHTML = `<option value="Todas">Todas las categorías</option>` + opcionesCat;
  $("#unidadProducto").innerHTML = UNIDADES.map((u) => `<option>${u}</option>`).join("");
}

function renderSelectorIcono() {
  const actual = $("#iconoProducto").value;
  $("#selectorIcono").innerHTML = EMOJIS.map((e) =>
    `<button type="button" class="${e === actual ? "activo" : ""}" data-emoji="${e}">${e}</button>`).join("");
}

function elegirIcono(emoji, manual) {
  $("#iconoProducto").value = emoji;
  if (manual) iconoManual = true;
  renderSelectorIcono();
}

function actualizarMargen() {
  const compra = parseFloat($("#compraProducto").value);
  const venta = parseFloat($("#ventaProducto").value);
  const caja = $("#margenPreview");
  caja.className = "margen-preview";

  if (isNaN(compra) || isNaN(venta)) {
    caja.innerHTML = `<i class="fa-solid fa-calculator"></i> Escribe los precios para calcular la ganancia.`;
  } else if (venta <= compra) {
    caja.classList.add("mal");
    caja.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> El precio de venta debe ser mayor al de compra.`;
  } else {
    const ganancia = venta - compra;
    caja.classList.add("bien");
    caja.innerHTML = `<i class="fa-solid fa-coins"></i> Ganancia de ${fmt(ganancia)} por unidad (${Math.round((ganancia / compra) * 100)}% sobre el costo).`;
  }
}

function limpiarFormulario() {
  $("#formProducto").reset();
  document.querySelectorAll("#formProducto .error").forEach((el) => el.classList.remove("error"));
  editandoId = null;
  iconoManual = false;
  $("#categoriaProducto").value = Object.keys(CATEGORIAS)[0];
  elegirIcono(CATEGORIAS[$("#categoriaProducto").value].icono, false);
  $("#unidadProducto").value = "Pieza";
  $("#codigoPreview").textContent = siguienteCodigo();
  $("#tituloForm").textContent = "Agregar producto";
  $("#btnGuardar").innerHTML = `<i class="fa-solid fa-floppy-disk"></i> Guardar producto`;
  $("#btnCancelarEdicion").hidden = true;
  $("#cardFormulario").classList.remove("editando");
  actualizarMargen();
}

async function guardarProducto(evento) {
  evento.preventDefault();

  const datos = {
    icono: $("#iconoProducto").value || "📦",
    nombre: $("#nombreProducto").value.trim(),
    marca: $("#marcaProducto").value.trim() || "Sin marca",
    categoria: $("#categoriaProducto").value,
    contenido: $("#contenidoProducto").value.trim() || "—",
    unidad: $("#unidadProducto").value,
    precioCompra: parseFloat($("#compraProducto").value),
    precioVenta: parseFloat($("#ventaProducto").value),
    stock: parseInt($("#stockProducto").value),
    stockMinimo: parseInt($("#minimoProducto").value),
    proveedor: $("#proveedorProducto").value.trim(),
    caducidad: $("#caducidadProducto").value,
  };

  // Validaciones
  const errores = [];
  const marcar = (id, malo) => { $(id).classList.toggle("error", malo); if (malo) errores.push(id); };
  marcar("#nombreProducto", !datos.nombre);
  marcar("#compraProducto", isNaN(datos.precioCompra) || datos.precioCompra <= 0);
  marcar("#ventaProducto", isNaN(datos.precioVenta) || datos.precioVenta <= 0);
  marcar("#stockProducto", isNaN(datos.stock) || datos.stock < 0);
  marcar("#minimoProducto", isNaN(datos.stockMinimo) || datos.stockMinimo < 0);

  if (errores.length) { toast("Revisa los campos marcados en rojo", "error"); $(errores[0]).focus(); return; }
  if (datos.precioVenta <= datos.precioCompra) { marcar("#ventaProducto", true); toast("El precio de venta debe ser mayor al de compra", "error"); return; }

  const duplicado = productos.find((p) => p.id !== editandoId &&
    p.nombre.toLowerCase() === datos.nombre.toLowerCase() &&
    p.marca.toLowerCase() === datos.marca.toLowerCase() &&
    p.contenido.toLowerCase() === datos.contenido.toLowerCase());
  if (duplicado) { toast(`Ya existe ese producto (${duplicado.codigo})`, "aviso"); return; }

  await conBoton($("#btnGuardar"), async () => {
    const respuesta = editandoId
      ? await db.from("productos").update(productoHaciaBD(datos)).eq("id", editandoId)
      : await db.from("productos").insert({ codigo: siguienteCodigo(), vendidos: 0, ...productoHaciaBD(datos) });

    if (respuesta.error) { errorBD(respuesta.error); return; }
    toast(editandoId ? `"${datos.nombre}" se actualizó` : `"${datos.nombre}" se agregó al inventario`);
    limpiarFormulario();
    await recargar();
  });
}

function editarProducto(id) {
  const p = buscarProducto(id);
  if (!p) return;
  editandoId = id;
  iconoManual = true;
  elegirIcono(p.icono, true);
  $("#nombreProducto").value = p.nombre;
  $("#marcaProducto").value = p.marca;
  $("#categoriaProducto").value = p.categoria;
  $("#contenidoProducto").value = p.contenido;
  $("#unidadProducto").value = p.unidad;
  $("#compraProducto").value = p.precioCompra;
  $("#ventaProducto").value = p.precioVenta;
  $("#stockProducto").value = p.stock;
  $("#minimoProducto").value = p.stockMinimo;
  $("#proveedorProducto").value = p.proveedor;
  $("#caducidadProducto").value = p.caducidad;

  $("#codigoPreview").textContent = p.codigo;
  $("#tituloForm").textContent = "Editar producto";
  $("#btnGuardar").innerHTML = `<i class="fa-solid fa-floppy-disk"></i> Guardar cambios`;
  $("#btnCancelarEdicion").hidden = false;
  $("#cardFormulario").classList.add("editando");
  actualizarMargen();
  $("#cardFormulario").scrollIntoView({ behavior: "smooth", block: "start" });
}

function eliminarProducto(id) {
  const p = buscarProducto(id);
  if (!p) return;
  confirmar("¿Eliminar producto?",
    `Se quitará "${p.nombre} ${p.contenido}" del inventario. Esta acción no se puede deshacer.`,
    "Sí, eliminar",
    async () => {
      const { error } = await db.from("productos").delete().eq("id", id);
      if (error) { errorBD(error); return; }
      carrito = carrito.filter((x) => x.id !== id);
      if (editandoId === id) limpiarFormulario();
      toast(`"${p.nombre}" se eliminó`);
      await recargar();
    });
}

function abrirSurtir(id) {
  const p = buscarProducto(id);
  if (!p) return;
  surtiendoId = id;
  $("#surtirTexto").innerHTML = `${p.icono} <b>${esc(p.nombre)}</b> ${esc(p.contenido)}<br>Hay ${p.stock} piezas · mínimo ${p.stockMinimo}`;
  $("#surtirCantidad").value = sugerenciaPedido(p);
  abrirModal("modalSurtir");
  setTimeout(() => $("#surtirCantidad").select(), 50);
}

async function confirmarSurtir() {
  const p = buscarProducto(surtiendoId);
  const cantidad = parseInt($("#surtirCantidad").value);
  if (!p || isNaN(cantidad) || cantidad <= 0) { toast("Escribe una cantidad válida", "error"); return; }

  await conBoton($("#btnSurtir"), async () => {
    const { data: nuevoStock, error } = await db.rpc("surtir_producto", { p_id: p.id, p_cantidad: cantidad });
    if (error) { errorBD(error); return; }
    cerrarModal("modalSurtir");
    toast(`+${cantidad} piezas de "${p.nombre}" (ahora hay ${nuevoStock})`);
    await recargar();
  });
}


/* ---------------------------------------------------------
   8. PUNTO DE VENTA
   --------------------------------------------------------- */
function cantidadEnCarrito(id) { return carrito.find((x) => x.id === id)?.cantidad || 0; }

function renderChips() {
  const cats = ["Todas", ...Object.keys(CATEGORIAS)];
  $("#chipsCategorias").innerHTML = cats.map((c) => `
    <button class="chip ${filtroPOS.categoria === c ? "activo" : ""}" data-categoria="${c}">
      ${c === "Todas" ? '<i class="fa-solid fa-border-all"></i>' : CATEGORIAS[c].icono} ${c}
    </button>`).join("");
}

function renderPOS() {
  const disponibles = productos.filter((p) => p.stock > 0).length;
  const agotados = productos.length - disponibles;
  $("#posResumen").innerHTML = `
    <span class="pill t-verde"><i class="fa-solid fa-circle-check"></i>${disponibles} disponibles</span>
    <span class="pill t-rojo"><i class="fa-solid fa-circle-xmark"></i>${agotados} agotados</span>`;

  const texto = filtroPOS.texto.toLowerCase();
  const lista = productos
    .filter((p) => filtroPOS.categoria === "Todas" || p.categoria === filtroPOS.categoria)
    .filter((p) => `${p.nombre} ${p.marca} ${p.codigo}`.toLowerCase().includes(texto))
    .filter((p) => filtroPOS.verAgotados || p.stock > 0)
    // los disponibles primero, los agotados al final
    .sort((a, b) => (a.stock === 0) - (b.stock === 0) || a.nombre.localeCompare(b.nombre));

  if (!lista.length) {
    $("#gridProductos").innerHTML = `<div class="vacio" style="grid-column:1/-1"><i class="fa-solid fa-magnifying-glass"></i>No se encontraron productos.</div>`;
    return;
  }

  $("#gridProductos").innerHTML = lista.map((p) => {
    const agotado = p.stock === 0;
    const enCuenta = cantidadEnCarrito(p.id);
    const restantes = p.stock - enCuenta;
    const estado = agotado
      ? `<span class="estado agotado"><i class="fa-solid fa-circle-xmark"></i>Agotado</span>`
      : `<span class="estado ${estadoDe(p)}">${restantes} disp.</span>`;
    return `
      <button class="producto ${agotado ? "agotado" : ""}" data-id="${p.id}" ${agotado ? 'aria-disabled="true"' : ""}>
        ${enCuenta ? `<span class="en-cuenta">${enCuenta}</span>` : ""}
        ${iconoProducto(p)}
        <div>
          <div class="nombre">${esc(p.nombre)}</div>
          <div class="sub">${esc(p.marca)} · ${esc(p.contenido)}</div>
        </div>
        <div class="pie">
          <span class="precio">${fmt(p.precioVenta)}</span>
          ${estado}
        </div>
      </button>`;
  }).join("");
}

function agregarAlCarrito(id) {
  const p = buscarProducto(id);
  if (!p) return;
  if (p.stock === 0) { toast(`"${p.nombre}" está agotado`, "error"); return; }
  const item = carrito.find((x) => x.id === id);
  if ((item?.cantidad || 0) >= p.stock) { toast(`Solo hay ${p.stock} piezas de "${p.nombre}"`, "aviso"); return; }
  if (item) item.cantidad++;
  else carrito.push({ id, cantidad: 1 });
  renderPOS();
  renderCuenta();
}

function cambiarCantidad(id, delta) {
  const item = carrito.find((x) => x.id === id);
  const p = buscarProducto(id);
  if (!item || !p) return;
  const nueva = item.cantidad + delta;
  if (nueva > p.stock) { toast(`Solo hay ${p.stock} piezas de "${p.nombre}"`, "aviso"); return; }
  if (nueva <= 0) carrito = carrito.filter((x) => x.id !== id);
  else item.cantidad = nueva;
  renderPOS();
  renderCuenta();
}

function totalCuenta() {
  return carrito.reduce((s, it) => s + (buscarProducto(it.id)?.precioVenta || 0) * it.cantidad, 0);
}

function renderCuenta() {
  // quita del carrito productos que ya no existan
  carrito = carrito.filter((it) => buscarProducto(it.id));
  const piezas = carrito.reduce((s, it) => s + it.cantidad, 0);
  const total = totalCuenta();

  $("#folioActual").textContent = "Siguiente: " + siguienteFolio();
  $("#cuentaArticulos").textContent = piezas;
  $("#cuentaTotal").textContent = fmt(total);
  $("#badgeCarrito").hidden = piezas === 0;
  $("#badgeCarrito").textContent = piezas;

  if (!carrito.length) {
    $("#cuentaItems").innerHTML = `<div class="vacio"><i class="fa-solid fa-basket-shopping"></i>La cuenta está vacía.<br>Toca un producto para agregarlo.</div>`;
  } else {
    $("#cuentaItems").innerHTML = carrito.map((it) => {
      const p = buscarProducto(it.id);
      return `
        <div class="item-cuenta">
          ${iconoProducto(p)}
          <div>
            <div class="nombre">${esc(p.nombre)}</div>
            <div class="sub">${esc(p.contenido)} · ${fmt(p.precioVenta)} c/u</div>
          </div>
          <div class="derecha">
            <span class="importe">${fmt(p.precioVenta * it.cantidad)}</span>
            <div class="cantidad">
              <button onclick="cambiarCantidad('${p.id}', -1)" title="Quitar uno"><i class="fa-solid ${it.cantidad === 1 ? "fa-trash-can" : "fa-minus"}"></i></button>
              <span>${it.cantidad}</span>
              <button onclick="cambiarCantidad('${p.id}', 1)" title="Agregar uno"><i class="fa-solid fa-plus"></i></button>
            </div>
          </div>
        </div>`;
    }).join("");
  }
  actualizarCambio();
}

function actualizarCambio() {
  const total = totalCuenta();
  const pago = parseFloat($("#pagoCon").value);
  const fila = $("#filaCambio");
  if (isNaN(pago) || pago === 0) {
    fila.classList.remove("falta");
    fila.innerHTML = `<span>Cambio</span><span>${fmt(0)}</span>`;
  } else if (pago < total) {
    fila.classList.add("falta");
    fila.innerHTML = `<span>Faltan</span><span>${fmt(total - pago)}</span>`;
  } else {
    fila.classList.remove("falta");
    fila.innerHTML = `<span>Cambio</span><span>${fmt(pago - total)}</span>`;
  }
}

// Folio aproximado de la próxima venta (el definitivo lo asigna la base de datos)
function siguienteFolio() {
  const ultimo = parseInt((ventas[0]?.folio || "V-0").split("-")[1]) || 0;
  return "V-" + String(ultimo + 1).padStart(4, "0");
}

async function cobrar() {
  if (!carrito.length) { toast("Agrega productos a la cuenta", "aviso"); return; }
  const total = totalCuenta();
  const pagoEscrito = parseFloat($("#pagoCon").value);
  const pago = isNaN(pagoEscrito) || pagoEscrito === 0 ? total : pagoEscrito; // vacío = pago exacto
  if (pago < total) { toast(`Faltan ${fmt(total - pago)} para completar el pago`, "error"); return; }

  await conBoton($("#btnCobrar"), async () => {
    // La función registrar_venta (en Supabase) revisa el stock, lo descuenta,
    // suma a "vendidos" y guarda el ticket, todo en un solo paso.
    const { data, error } = await db.rpc("registrar_venta", {
      p_items: carrito.map((it) => ({ id: it.id, cantidad: it.cantidad })),
      p_pago: pago,
    });
    if (error) { errorBD(error); await recargar(); return; }

    const idsVendidos = carrito.map((it) => it.id);
    carrito = [];
    $("#pagoCon").value = "";
    await recargar();

    const venta = ventas.find((v) => v.folio === data.folio);
    if (venta) mostrarTicket(venta);

    // Avisa si algún producto se agotó o quedó bajo con esta venta
    const alertas = idsVendidos.map(buscarProducto).filter((p) => p && estadoDe(p) !== "ok");
    if (alertas.length) {
      setTimeout(() => toast(`${alertas.length} producto(s) quedaron por surtir`, "aviso"), 600);
    }
  }, "Cobrando…");
}

function vaciarCuenta() {
  if (!carrito.length) return;
  confirmar("¿Vaciar la cuenta?", "Se quitarán todos los productos de la cuenta del cliente.", "Sí, vaciar", () => {
    carrito = [];
    $("#pagoCon").value = "";
    renderPOS();
    renderCuenta();
  });
}

function mostrarTicket(v) {
  const fecha = new Date(v.fecha).toLocaleString("es-MX", { dateStyle: "long", timeStyle: "short" });
  const piezas = v.items.reduce((s, it) => s + it.cantidad, 0);
  $("#ticket").innerHTML = `
    <div class="t-centro">
      <div class="t-ok no-imprimir"><i class="fa-solid fa-check"></i></div>
      <div class="t-titulo">${NOMBRE_TIENDA}</div>
      <div>Ticket ${v.folio}</div>
      <div>${fecha}</div>
    </div>
    <hr>
    ${v.items.map((it) => `
      <div class="t-fila"><span>${it.cantidad} x ${esc(it.nombre)} ${esc(it.contenido)}</span><span>${fmt(it.precio * it.cantidad)}</span></div>
    `).join("")}
    <hr>
    <div class="t-fila"><span>Artículos</span><span>${piezas}</span></div>
    <div class="t-fila grande"><span>TOTAL</span><span>${fmt(v.total)}</span></div>
    <div class="t-fila"><span>Pagó con</span><span>${fmt(v.pago)}</span></div>
    <div class="t-fila"><span>Cambio</span><span>${fmt(v.cambio)}</span></div>
    <hr>
    <div class="t-centro">¡Gracias por su compra!</div>`;
  abrirModal("modalTicket");
}

function verTicket(folio) {
  const v = ventas.find((x) => x.folio === folio);
  if (v) mostrarTicket(v);
}


/* ---------------------------------------------------------
   9. DIBUJAR TODO
   --------------------------------------------------------- */
function renderTodo() {
  renderKPIs();
  renderBalance();
  renderTabla();
  renderSalidas();
  renderReabastecer();
  renderMenosVendidos();
  renderHistorial();
  renderChips();
  renderPOS();
  renderCuenta();
  if (!editandoId) $("#codigoPreview").textContent = siguienteCodigo();
}


/* ---------------------------------------------------------
   10. EVENTOS
   --------------------------------------------------------- */
function conectarEventos() {
  // Pestañas
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("activa", t === tab));
      document.querySelectorAll(".vista").forEach((v) => v.classList.toggle("activa", v.id === "vista-" + tab.dataset.vista));
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });

  // Formulario
  $("#formProducto").addEventListener("submit", guardarProducto);
  $("#btnCancelarEdicion").addEventListener("click", limpiarFormulario);
  $("#compraProducto").addEventListener("input", actualizarMargen);
  $("#ventaProducto").addEventListener("input", actualizarMargen);
  $("#selectorIcono").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-emoji]");
    if (b) elegirIcono(b.dataset.emoji, true);
  });
  $("#categoriaProducto").addEventListener("change", () => {
    if (!iconoManual) elegirIcono(CATEGORIAS[$("#categoriaProducto").value].icono, false);
  });
  document.querySelectorAll("#formProducto input").forEach((inp) =>
    inp.addEventListener("input", () => inp.classList.remove("error")));

  // Filtros del inventario
  $("#buscarInventario").addEventListener("input", renderTabla);
  $("#filtroCategoria").addEventListener("change", renderTabla);
  $("#filtroEstado").addEventListener("change", renderTabla);

  // Restaurar datos de ejemplo
  $("#btnRestaurar").addEventListener("click", () => {
    confirmar("¿Restaurar los 30 productos de ejemplo?",
      "Se borrará el inventario actual y el historial de ventas.",
      "Sí, restaurar",
      async () => {
        const { error } = await db.rpc("restaurar_ejemplos", { p_productos: ejemplosParaBD() });
        if (error) { errorBD(error); return; }
        carrito = [];
        limpiarFormulario();
        toast("Se restauraron los productos de ejemplo");
        await recargar();
      });
  });

  // Punto de venta
  $("#buscarPOS").addEventListener("input", (e) => { filtroPOS.texto = e.target.value; renderPOS(); });
  $("#verAgotados").addEventListener("change", (e) => { filtroPOS.verAgotados = e.target.checked; renderPOS(); });
  $("#chipsCategorias").addEventListener("click", (e) => {
    const chip = e.target.closest("[data-categoria]");
    if (!chip) return;
    filtroPOS.categoria = chip.dataset.categoria;
    renderChips();
    renderPOS();
  });
  $("#gridProductos").addEventListener("click", (e) => {
    const card = e.target.closest(".producto");
    if (card) agregarAlCarrito(card.dataset.id);
  });
  $("#pagoCon").addEventListener("input", actualizarCambio);
  document.querySelectorAll("[data-pago]").forEach((b) => b.addEventListener("click", () => {
    $("#pagoCon").value = b.dataset.pago === "exacto" ? totalCuenta().toFixed(2) : b.dataset.pago;
    actualizarCambio();
  }));
  $("#btnCobrar").addEventListener("click", cobrar);
  $("#btnVaciar").addEventListener("click", vaciarCuenta);

  // Modales
  document.querySelectorAll("[data-cerrar]").forEach((b) =>
    b.addEventListener("click", () => cerrarModal(b.dataset.cerrar)));
  document.querySelectorAll(".modal").forEach((m) =>
    m.addEventListener("click", (e) => { if (e.target === m) cerrarModal(m.id); }));
  $("#btnConfirmar").addEventListener("click", () => {
    cerrarModal("modalConfirmar");
    if (accionConfirmada) accionConfirmada();
    accionConfirmada = null;
  });
  $("#btnSurtir").addEventListener("click", confirmarSurtir);
  $("#surtirCantidad").addEventListener("keydown", (e) => { if (e.key === "Enter") confirmarSurtir(); });
  $("#btnImprimir").addEventListener("click", () => window.print());
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") document.querySelectorAll(".modal.abierto").forEach((m) => cerrarModal(m.id));
  });
}


/* ---------------------------------------------------------
   11. INICIO
   --------------------------------------------------------- */
async function iniciar() {
  const pantalla = $("#pantallaCarga");
  pantalla.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i><p>Conectando con la base de datos…</p>`;
  pantalla.hidden = false;
  try {
    await cargarDatos();
    limpiarFormulario();
    renderTodo();
    marcarConexion(true);
    pantalla.hidden = true;
  } catch (e) {
    console.error(e);
    marcarConexion(false);
    pantalla.innerHTML = `
      <i class="fa-solid fa-plug-circle-xmark"></i>
      <p><b>No se pudo conectar con Supabase.</b><br>${esc(e?.message || "Revisa tu conexión a internet.")}</p>
      <button class="btn btn-primario" onclick="iniciar()"><i class="fa-solid fa-rotate-right"></i> Reintentar</button>`;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  document.title = `${NOMBRE_TIENDA} · Control de Stock`;
  $("#nombreTienda").textContent = NOMBRE_TIENDA;
  const hoy = new Date().toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  $("#fechaHoy").textContent = hoy.charAt(0).toUpperCase() + hoy.slice(1);

  llenarSelects();
  conectarEventos();
  iniciar();
  escucharCambios();
});
