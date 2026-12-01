-- =========================================================
-- Abarrotes La Esquina — Base de datos en Supabase (PostgreSQL)
-- Tablas: productos, ventas, venta_detalle
-- Funciones: registrar_venta, surtir_producto, restaurar_ejemplos
-- =========================================================


-- ---------- 1. TABLAS ----------

-- Inventario de la tienda
create table public.productos (
  id             uuid primary key default gen_random_uuid(),
  codigo         text not null unique,                 -- ABR-001, ABR-002...
  icono          text not null default '📦',
  nombre         text not null,
  marca          text not null default 'Sin marca',
  categoria      text not null,
  contenido      text not null default '—',            -- 1 kg, 600 ml...
  unidad         text not null default 'Pieza',
  precio_compra  numeric(10,2) not null check (precio_compra > 0),
  precio_venta   numeric(10,2) not null check (precio_venta > 0),
  stock          integer not null default 0 check (stock >= 0),       -- lo que SE QUEDA
  stock_minimo   integer not null default 0 check (stock_minimo >= 0),
  vendidos       integer not null default 0 check (vendidos >= 0),    -- lo que SALE
  proveedor      text not null default '',
  caducidad      date,
  creado_en      timestamptz not null default now()
);

-- Encabezado de cada venta (ticket)
create table public.ventas (
  id      bigint generated always as identity primary key,
  folio   text not null unique,                         -- V-0001, V-0002...
  fecha   timestamptz not null default now(),
  total   numeric(10,2) not null,
  pago    numeric(10,2) not null,
  cambio  numeric(10,2) not null
);

-- Productos incluidos en cada venta
create table public.venta_detalle (
  id           bigint generated always as identity primary key,
  venta_id     bigint not null references public.ventas(id) on delete cascade,
  producto_id  uuid references public.productos(id) on delete set null,
  icono        text not null,
  nombre       text not null,
  contenido    text not null,
  precio       numeric(10,2) not null,
  cantidad     integer not null check (cantidad > 0)
);

create index venta_detalle_venta_idx    on public.venta_detalle(venta_id);
create index venta_detalle_producto_idx on public.venta_detalle(producto_id);

-- Consecutivo para los folios de venta
create sequence public.folio_ventas;


-- ---------- 2. SEGURIDAD (Row Level Security) ----------
alter table public.productos     enable row level security;
alter table public.ventas        enable row level security;
alter table public.venta_detalle enable row level security;

-- Productos: la página puede consultar, agregar, editar y eliminar
create policy "Consultar productos" on public.productos for select to anon, authenticated using (true);
create policy "Agregar productos"   on public.productos for insert to anon, authenticated with check (true);
create policy "Editar productos"    on public.productos for update to anon, authenticated using (true) with check (true);
create policy "Eliminar productos"  on public.productos for delete to anon, authenticated using (true);

-- Ventas: la página solo puede CONSULTARLAS.
-- Se registran únicamente con la función registrar_venta (no se pueden alterar a mano).
create policy "Consultar ventas"  on public.ventas        for select to anon, authenticated using (true);
create policy "Consultar detalle" on public.venta_detalle for select to anon, authenticated using (true);


-- ---------- 3. FUNCIONES ----------

-- Registra una venta completa en un solo paso:
-- revisa stock, descuenta piezas, suma a vendidos y guarda el ticket.
-- p_items = [{"id": "uuid", "cantidad": 2}, ...]   p_pago = con cuánto pagó (0 = exacto)
create or replace function public.registrar_venta(p_items jsonb, p_pago numeric)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r         record;
  v_prod    public.productos%rowtype;
  v_total   numeric(10,2) := 0;
  v_pago    numeric(10,2);
  v_folio   text;
  v_venta   bigint;
begin
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'La cuenta está vacía';
  end if;

  -- 1) Validar existencias y calcular el total (bloquea los productos mientras se cobra)
  for r in
    select (e->>'id')::uuid as id, sum((e->>'cantidad')::int) as cantidad
    from jsonb_array_elements(p_items) e
    group by 1
  loop
    if r.cantidad is null or r.cantidad <= 0 then
      raise exception 'Cantidad inválida';
    end if;
    select * into v_prod from public.productos where id = r.id for update;
    if not found then
      raise exception 'Un producto de la cuenta ya no existe';
    end if;
    if v_prod.stock < r.cantidad then
      raise exception 'Solo hay % piezas de "%"', v_prod.stock, v_prod.nombre;
    end if;
    v_total := v_total + v_prod.precio_venta * r.cantidad;
  end loop;

  v_pago := coalesce(nullif(p_pago, 0), v_total);
  if v_pago < v_total then
    raise exception 'Faltan $% para completar el pago', v_total - v_pago;
  end if;

  -- 2) Crear el ticket
  v_folio := 'V-' || lpad(nextval('public.folio_ventas')::text, 4, '0');
  insert into public.ventas (folio, total, pago, cambio)
  values (v_folio, v_total, v_pago, v_pago - v_total)
  returning id into v_venta;

  -- 3) Descontar stock, sumar vendidos y guardar el detalle
  for r in
    select (e->>'id')::uuid as id, sum((e->>'cantidad')::int) as cantidad
    from jsonb_array_elements(p_items) e
    group by 1
  loop
    update public.productos
       set stock = stock - r.cantidad,
           vendidos = vendidos + r.cantidad
     where id = r.id
    returning * into v_prod;

    insert into public.venta_detalle (venta_id, producto_id, icono, nombre, contenido, precio, cantidad)
    values (v_venta, v_prod.id, v_prod.icono, v_prod.nombre, v_prod.contenido, v_prod.precio_venta, r.cantidad);
  end loop;

  return jsonb_build_object('folio', v_folio, 'total', v_total, 'pago', v_pago, 'cambio', v_pago - v_total);
end;
$$;

-- Suma piezas al stock cuando llega mercancía del proveedor
create or replace function public.surtir_producto(p_id uuid, p_cantidad integer)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare v_stock integer;
begin
  if p_cantidad is null or p_cantidad <= 0 then
    raise exception 'La cantidad debe ser mayor a cero';
  end if;
  update public.productos set stock = stock + p_cantidad where id = p_id returning stock into v_stock;
  if not found then
    raise exception 'El producto no existe';
  end if;
  return v_stock;
end;
$$;

-- Borra inventario y ventas, y vuelve a cargar los productos de ejemplo
create or replace function public.restaurar_ejemplos(p_productos jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare v_total integer;
begin
  truncate public.venta_detalle, public.ventas, public.productos restart identity;
  alter sequence public.folio_ventas restart with 1;

  insert into public.productos (codigo, icono, nombre, marca, categoria, contenido, unidad,
                                precio_compra, precio_venta, stock, stock_minimo, vendidos, proveedor, caducidad)
  select codigo, icono, nombre, marca, categoria, contenido, unidad,
         precio_compra, precio_venta, stock, stock_minimo, vendidos, proveedor, nullif(caducidad, '')::date
  from jsonb_to_recordset(p_productos) as x(
    codigo text, icono text, nombre text, marca text, categoria text, contenido text, unidad text,
    precio_compra numeric, precio_venta numeric, stock int, stock_minimo int, vendidos int,
    proveedor text, caducidad text);

  get diagnostics v_total = row_count;
  return v_total;
end;
$$;

-- Solo la página (anon / authenticated) puede ejecutar estas funciones
revoke execute on function public.registrar_venta(jsonb, numeric)   from public;
revoke execute on function public.surtir_producto(uuid, integer)    from public;
revoke execute on function public.restaurar_ejemplos(jsonb)         from public;
grant  execute on function public.registrar_venta(jsonb, numeric)   to anon, authenticated;
grant  execute on function public.surtir_producto(uuid, integer)    to anon, authenticated;
grant  execute on function public.restaurar_ejemplos(jsonb)         to anon, authenticated;

-- Tiempo real: avisa a todas las pantallas abiertas cuando cambia el stock o hay una venta
alter publication supabase_realtime add table public.productos, public.ventas;

-- ---------- 4. LOS 30 PRODUCTOS DE EJEMPLO ----------
insert into public.productos (codigo, icono, nombre, marca, categoria, contenido, unidad, precio_compra, precio_venta, stock, stock_minimo, vendidos, proveedor, caducidad) values
('ABR-001','🍚','Arroz blanco','Verde Valle','Abarrotes','1 kg','Paquete',24,32,40,10,85,'Distribuidora La Central','2027-08-15'),
('ABR-002','🌰','Frijol negro','Verde Valle','Abarrotes','1 kg','Paquete',30,42,6,10,70,'Distribuidora La Central','2027-06-30'),
('ABR-003','🍬','Azúcar estándar','Zulka','Abarrotes','1 kg','Paquete',26,34,35,12,92,'Distribuidora La Central','2028-01-10'),
('ABR-004','🛢️','Aceite vegetal','Nutrioli','Abarrotes','850 ml','Botella',38,49,18,8,55,'Abarrotera del Valle','2027-11-20'),
('ABR-005','🌽','Harina de maíz','Maseca','Abarrotes','1 kg','Paquete',19,26,0,10,110,'Abarrotera del Valle','2027-04-05'),
('ABR-006','🧂','Sal de mesa','La Fina','Abarrotes','1 kg','Paquete',9,14,25,5,12,'Abarrotera del Valle','2029-12-31'),
('ABR-007','🍝','Sopa de fideo','La Moderna','Abarrotes','200 g','Paquete',7,11,60,15,130,'Distribuidora La Central','2027-09-18'),
('ABR-008','🐟','Atún en agua','Dolores','Enlatados','140 g','Lata',18,25,22,10,64,'Abarrotera del Valle','2028-03-01'),
('ABR-009','🌶️','Chiles jalapeños','La Costeña','Enlatados','220 g','Lata',13,19,14,6,28,'Abarrotera del Valle','2028-05-12'),
('ABR-010','🥫','Frijoles refritos','La Sierra','Enlatados','430 g','Lata',16,23,3,6,31,'Abarrotera del Valle','2027-10-22'),
('ABR-011','🥤','Refresco de cola','Coca-Cola','Bebidas','600 ml','Botella',13,18,48,24,210,'Embotelladora Regional','2027-03-15'),
('ABR-012','💧','Agua natural','Bonafont','Bebidas','1.5 L','Botella',10,15,30,12,95,'Embotelladora Regional','2027-12-01'),
('ABR-013','🍊','Jugo de naranja','Jumex','Bebidas','1 L','Caja',20,28,9,8,22,'Embotelladora Regional','2027-02-20'),
('ABR-014','☕','Café soluble','Nescafé Clásico','Bebidas','120 g','Frasco',62,79,7,5,18,'Abarrotera del Valle','2028-02-14'),
('ABR-015','⚡','Bebida energética','Vive 100','Bebidas','500 ml','Botella',13,20,12,6,9,'Embotelladora Regional','2027-07-07'),
('ABR-016','🥛','Leche entera','Lala','Lácteos y huevo','1 L','Caja',22,28,0,15,180,'Lácteos San Pedro','2026-12-20'),
('ABR-017','🍓','Yogur bebible fresa','Yoplait','Lácteos y huevo','250 g','Botella',9,14,20,10,46,'Lácteos San Pedro','2026-12-18'),
('ABR-018','🧀','Queso panela','Nochebuena','Lácteos y huevo','400 g','Pieza',55,72,5,4,15,'Lácteos San Pedro','2026-12-15'),
('ABR-019','🧈','Mantequilla','Gloria','Lácteos y huevo','90 g','Barra',18,25,16,5,7,'Lácteos San Pedro','2027-01-30'),
('ABR-020','🥚','Huevo blanco','San Juan','Lácteos y huevo','12 pzas','Paquete',36,48,8,10,120,'Granja El Gallo','2026-12-22'),
('ABR-021','🍟','Papas fritas sal','Sabritas','Botanas y dulces','45 g','Bolsa',14,19,26,12,140,'Botanas del Centro','2027-02-28'),
('ABR-022','🍪','Galletas Marías','Gamesa','Botanas y dulces','170 g','Paquete',10,15,30,10,58,'Botanas del Centro','2027-05-10'),
('ABR-023','🍫','Chocolate de mesa','Abuelita','Botanas y dulces','90 g','Tableta',15,22,18,5,6,'Abarrotera del Valle','2027-09-01'),
('ABR-024','🍞','Pan de caja blanco','Bimbo','Panadería','640 g','Bolsa',42,52,4,8,98,'Panificadora del Sur','2026-12-08'),
('ABR-025','🧺','Detergente en polvo','Ariel','Limpieza','900 g','Bolsa',38,52,15,6,33,'Higiene y Hogar MX',null),
('ABR-026','🍽️','Lavatrastes en pasta','Axion','Limpieza','425 g','Pieza',22,30,20,6,27,'Higiene y Hogar MX',null),
('ABR-027','🧴','Cloro','Cloralex','Limpieza','1 L','Botella',14,20,0,6,41,'Higiene y Hogar MX','2027-06-01'),
('ABR-028','🧻','Papel higiénico','Pétalo','Limpieza','4 rollos','Paquete',30,40,22,8,61,'Higiene y Hogar MX',null),
('ABR-029','🦷','Pasta dental','Colgate','Higiene personal','100 ml','Caja',24,33,13,5,19,'Higiene y Hogar MX','2028-08-01'),
('ABR-030','🧼','Jabón de tocador','Zest','Higiene personal','150 g','Pieza',12,18,28,8,4,'Higiene y Hogar MX',null);
