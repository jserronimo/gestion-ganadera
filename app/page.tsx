"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

const CATEGORIAS = [
  "Novillo",
  "Novillito",
  "Vaquillona",
  "Vaquilla",
  "Vaca",
  "Toro",
  "Torito",
  "CUT",
  "Ternero Macho",
  "Ternera Hembra",
] as const;

const EV_POR_CATEGORIA: Record<string, number> = {
  Novillo: 1.0,
  Novillito: 0.75,
  Vaquillona: 0.75,
  Vaquilla: 0.65,
  Vaca: 1.0,
  Toro: 1.2,
  Torito: 0.80,
  CUT: 1.0,
  "Ternero Macho": 0.45,
  "Ternera Hembra": 0.45,
};

const TIPOS_SANIDAD = [
  "Vacunación",
  "Desparasitación",
  "Baño / Garrapaticida",
  "Curación / Manga",
  "Tacto / Reproductivo",
  "Suplementación",
] as const;

const RUBROS_AGENDA = [
  "Sanidad",
  "Movimiento",
  "Pesaje",
  "Manga",
  "Alambrado / Aguada",
  "Maquinaria",
  "Otro",
] as const;

const COLS_STOCK = [
  { key: "vaca", label: "Vaca" },
  { key: "toro", label: "Toro" },
  { key: "torito", label: "Torito" },
  { key: "novillo", label: "Novillo" },
  { key: "novillito", label: "Novillito" },
  { key: "vaquillona", label: "Vaquillona" },
  { key: "ternera", label: "Ternera" },
  { key: "ternero", label: "Ternero" },
] as const;

type ColStockKey = (typeof COLS_STOCK)[number]["key"];

interface StockAnual {
  id: number;
  anio: number;
  establecimiento: string;
  vaca: number;
  toro: number;
  torito: number;
  novillo: number;
  novillito: number;
  vaquillona: number;
  ternera: number;
  ternero: number;
  observacion?: string;
}

function totalStockAnual(fila: StockAnual): number {
  return COLS_STOCK.reduce((acc, c) => acc + Number(fila[c.key] || 0), 0);
}

interface Potrero {
  id: number;
  nombre: string;
  hectareas: number;
}

interface Lote {
  id: number;
  potrero_id: number;
  nombre_lote: string;
  categoria: string;
  cabezas: number;
}

interface Pesaje {
  id: number;
  potrero_id: number;
  fecha: string;
  peso_promedio_kg: number;
  cabezas_pesadas: number;
  observacion: string;
}

interface Movimiento {
  id: number;
  origen_id: number;
  destino_id: number;
  fecha: string;
  cabezas: number;
  motivo: string;
  observacion: string;
}

interface Sanidad {
  id: number;
  potrero_id: number;
  lote_id: number | null;
  fecha: string;
  tipo: string;
  producto: string;
  cabezas_tratadas: number;
}

interface TrabajoProgramado {
  id: number;
  fecha_programada: string;
  rubro: string;
  titulo: string;
  potrero_id: number | null;
  lote_id: number | null;
  cabezas: number | null;
  estado: "Pendiente" | "Hecho";
  observacion: string;
}

interface OperacionHacienda {
  id: number;
  tipo: "Compra" | "Venta" | "Mortandad";
  fecha: string;
  potrero_id: number;
  lote_id: number | null;
  categoria: string;
  nombre_lote: string;
  cabezas: number;
  peso_prom_kg: number | null;
  importe_total: number;
  contraparte: string;
  observacion: string;
}

export default function Home() {
  const [tab, setTab] = useState<
    "potreros" | "pesajes" | "movimientos" | "sanidad" | "agenda" | "operaciones" | "stock_inicial"
  >("potreros");

  const [potreros, setPotreros] = useState<Potrero[]>([]);
  const [lotes, setLotes] = useState<Lote[]>([]);
  const [pesajes, setPesajes] = useState<Pesaje[]>([]);
  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);
  const [sanidad, setSanidad] = useState<Sanidad[]>([]);
  const [trabajos, setTrabajos] = useState<TrabajoProgramado[]>([]);
  const [operaciones, setOperaciones] = useState<OperacionHacienda[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Formulario Potrero físico
  const [nombrePotreroInput, setNombrePotreroInput] = useState("");
  const [hectareasInput, setHectareasInput] = useState("");

  // Formulario Lote
  const [lotePotreroId, setLotePotreroId] = useState("");
  const [nombreLote, setNombreLote] = useState("");
  const [categoriaLote, setCategoriaLote] = useState<string>("Novillito");
  const [cabezasLote, setCabezasLote] = useState("");

  // Formulario Pesajes
  const [potreroId, setPotreroId] = useState("");
  const [fecha, setFecha] = useState("");
  const [pesoPromedio, setPesoPromedio] = useState("");
  const [cabezasPesadas, setCabezasPesadas] = useState("");
  const [observacion, setObservacion] = useState("");

  // Formulario Movimientos (por lote)
  const [loteOrigenId, setLoteOrigenId] = useState("");
  const [destinoId, setDestinoId] = useState("");
  const [fechaMov, setFechaMov] = useState("");
  const [cabezasMov, setCabezasMov] = useState("");
  const [motivoMov, setMotivoMov] = useState("Rotación");
  const [obsMov, setObsMov] = useState("");
  const [guardandoMov, setGuardandoMov] = useState(false);

  // Formulario Sanidad
  const [sanPotreroId, setSanPotreroId] = useState("");
  const [sanLoteId, setSanLoteId] = useState("");
  const [sanFecha, setSanFecha] = useState("");
  const [sanTipo, setSanTipo] = useState<string>("Vacunación");
  const [sanProducto, setSanProducto] = useState("");
  const [sanCabezas, setSanCabezas] = useState("");

  // Formulario Agenda
  const [agFecha, setAgFecha] = useState("");
  const [agRubro, setAgRubro] = useState<string>("Sanidad");
  const [agTitulo, setAgTitulo] = useState("");
  const [agPotreroId, setAgPotreroId] = useState("");
  const [agLoteId, setAgLoteId] = useState("");
  const [agCabezas, setAgCabezas] = useState("");
  const [agObs, setAgObs] = useState("");
  const [filtroAgenda, setFiltroAgenda] = useState<"Pendiente" | "Hecho" | "Todos">("Pendiente");

  // Formulario Compras / Ventas / Mortandad
  const [opTipo, setOpTipo] = useState<"Compra" | "Venta" | "Mortandad">("Venta");
  const [opFecha, setOpFecha] = useState("");
  const [opPotreroId, setOpPotreroId] = useState("");
  const [opLoteId, setOpLoteId] = useState("");
  const [opCategoria, setOpCategoria] = useState<string>("Novillo");
  const [opNombreLote, setOpNombreLote] = useState("");
  const [opCabezas, setOpCabezas] = useState("");
  const [opPesoProm, setOpPesoProm] = useState("");
  const [opImporte, setOpImporte] = useState("");
  const [opContraparte, setOpContraparte] = useState("");
  const [opObs, setOpObs] = useState("");
  const [guardandoOp, setGuardandoOp] = useState(false);

  // Stock Inicial Anual (Acta / Aftosa)
  const [stockAnual, setStockAnual] = useState<StockAnual[]>([]);
  const [anioStock, setAnioStock] = useState("2027");
  const [establecimientoStock, setEstablecimientoStock] = useState("Campo principal");
  const [valoresStock, setValoresStock] = useState<Record<ColStockKey, number>>({
    vaca: 0,
    toro: 0,
    torito: 0,
    novillo: 0,
    novillito: 0,
    vaquillona: 0,
    ternera: 0,
    ternero: 0,
  });
  const [anioBase, setAnioBase] = useState("");
  const [anioComp, setAnioComp] = useState("");

  async function cargarDatos() {
    setCargando(true);
    setErrorMsg(null);

    const [
      resPotreros,
      resLotes,
      resPesajes,
      resMovimientos,
      resSanidad,
      resTrabajos,
      resOperaciones,
      resStockAnual,
    ] = await Promise.all([
      supabase.from("potreros").select("id, nombre, hectareas").order("id", { ascending: false }),
      supabase
        .from("lotes")
        .select("id, potrero_id, nombre_lote, categoria, cabezas")
        .order("id", { ascending: true }),
      supabase
        .from("pesajes")
        .select("id, potrero_id, fecha, peso_promedio_kg, cabezas_pesadas, observacion")
        .order("fecha", { ascending: false })
        .order("id", { ascending: false }),
      supabase
        .from("movimientos_potreros")
        .select("id, origen_id, destino_id, fecha, cabezas, motivo, observacion")
        .order("fecha", { ascending: false })
        .order("id", { ascending: false }),
      supabase
        .from("sanidad")
        .select("id, potrero_id, lote_id, fecha, tipo, producto, cabezas_tratadas")
        .order("fecha", { ascending: false })
        .order("id", { ascending: false }),
      supabase
        .from("trabajos_programados")
        .select(
          "id, fecha_programada, rubro, titulo, potrero_id, lote_id, cabezas, estado, observacion"
        )
        .order("fecha_programada", { ascending: true })
        .order("id", { ascending: false }),
      supabase
        .from("operaciones_hacienda")
        .select(
          "id, tipo, fecha, potrero_id, lote_id, categoria, nombre_lote, cabezas, peso_prom_kg, importe_total, contraparte, observacion"
        )
        .order("fecha", { ascending: false })
        .order("id", { ascending: false }),
      supabase
        .from("stock_inicial_anual")
        .select("*")
        .order("anio", { ascending: true }),
    ]);

    if (resPotreros.error) {
      setErrorMsg(`Error al leer potreros: ${resPotreros.error.message}`);
    } else {
      const lista = resPotreros.data ?? [];
      setPotreros(lista);
      if (!lotePotreroId && lista.length > 0) setLotePotreroId(String(lista[0].id));
      if (!potreroId && lista.length > 0) setPotreroId(String(lista[0].id));
      if (!destinoId && lista.length > 1) setDestinoId(String(lista[1].id));
      if (!sanPotreroId && lista.length > 0) setSanPotreroId(String(lista[0].id));
      if (!opPotreroId && lista.length > 0) setOpPotreroId(String(lista[0].id));
    }

    if (resLotes.error) {
      setErrorMsg(`Error al leer lotes: ${resLotes.error.message}`);
    } else {
      const listaLotes = resLotes.data ?? [];
      setLotes(listaLotes);
      const lotesConStock = listaLotes.filter((l) => Number(l.cabezas) > 0);
      if (!loteOrigenId && lotesConStock.length > 0) {
        setLoteOrigenId(String(lotesConStock[0].id));
      }
      if (!opLoteId && lotesConStock.length > 0) {
        setOpLoteId(String(lotesConStock[0].id));
      }
    }

    if (resPesajes.error) {
      setErrorMsg(`Error al leer pesajes: ${resPesajes.error.message}`);
    } else {
      setPesajes(resPesajes.data ?? []);
    }

    if (resMovimientos.error) {
      setErrorMsg(`Error al leer movimientos: ${resMovimientos.error.message}`);
    } else {
      setMovimientos(resMovimientos.data ?? []);
    }

    if (resSanidad.error) {
      setErrorMsg(`Error al leer sanidad: ${resSanidad.error.message}`);
    } else {
      setSanidad(resSanidad.data ?? []);
    }

    if (resTrabajos.error) {
      setErrorMsg(`Error al leer agenda: ${resTrabajos.error.message}`);
    } else {
      setTrabajos((resTrabajos.data as TrabajoProgramado[]) ?? []);
    }

    if (resOperaciones.error) {
      setErrorMsg(`Error al leer operaciones: ${resOperaciones.error.message}`);
    } else {
      setOperaciones((resOperaciones.data as OperacionHacienda[]) ?? []);
    }

    if (resStockAnual.error) {
      setErrorMsg(`Error al leer stock anual: ${resStockAnual.error.message}`);
    } else {
      const listaStock = (resStockAnual.data as StockAnual[]) ?? [];
      setStockAnual(listaStock);
      if (listaStock.length >= 2) {
        setAnioBase((prev) => prev || String(listaStock[listaStock.length - 2].anio));
        setAnioComp((prev) => prev || String(listaStock[listaStock.length - 1].anio));
      } else if (listaStock.length === 1) {
        setAnioComp((prev) => prev || String(listaStock[0].anio));
      }
    }

    setCargando(false);
  }

  useEffect(() => {
    const hoy = new Date().toISOString().split("T")[0];
    setFecha((prev) => prev || hoy);
    setFechaMov((prev) => prev || hoy);
    setSanFecha((prev) => prev || hoy);
    setAgFecha((prev) => prev || hoy);
    setOpFecha((prev) => prev || hoy);
    cargarDatos();
  }, []);

  function evDeLote(lote: Lote): number {
    const factor = EV_POR_CATEGORIA[lote.categoria] ?? 1.0;
    return Number(lote.cabezas) * factor;
  }

  function lotesDePotrero(id: number): Lote[] {
    return lotes.filter((l) => l.potrero_id === id && Number(l.cabezas) > 0);
  }

  function cabezasEnPotrero(id: number): number {
    return lotesDePotrero(id).reduce((acc, l) => acc + Number(l.cabezas), 0);
  }

  function evEnPotrero(id: number): number {
    return lotesDePotrero(id).reduce((acc, l) => acc + evDeLote(l), 0);
  }

  const totalCabezas = lotes.reduce((acc, l) => acc + Number(l.cabezas), 0);
  const totalEV = lotes.reduce((acc, l) => acc + evDeLote(l), 0);
  const totalHectareas = potreros.reduce((acc, p) => acc + Number(p.hectareas), 0);
  const cargaPromedioEV = totalHectareas > 0 ? (totalEV / totalHectareas).toFixed(2) : "0.00";

  async function agregarPotrero(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (!nombrePotreroInput.trim() || !hectareasInput) return;

    const { error } = await supabase.from("potreros").insert({
      nombre: nombrePotreroInput.trim(),
      hectareas: Number(hectareasInput),
      lote: "Ver tabla lotes",
      categoria: "Mixto",
      cabezas: 0,
    });

    if (error) {
      setErrorMsg(`Error al guardar potrero: ${error.message}`);
      return;
    }

    setNombrePotreroInput("");
    setHectareasInput("");
    await cargarDatos();
  }

  async function eliminarPotrero(id: number) {
    setErrorMsg(null);
    const { error } = await supabase.from("potreros").delete().eq("id", id);
    if (error) {
      setErrorMsg(`Error al quitar potrero: ${error.message}`);
      return;
    }
    await cargarDatos();
  }

  async function agregarLote(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (!lotePotreroId || !cabezasLote) return;

    const { error } = await supabase.from("lotes").insert({
      potrero_id: Number(lotePotreroId),
      nombre_lote: nombreLote.trim() || "Sin asignar",
      categoria: categoriaLote,
      cabezas: Number(cabezasLote),
    });

    if (error) {
      setErrorMsg(`Error al guardar lote: ${error.message}`);
      return;
    }

    setNombreLote("");
    setCabezasLote("");
    await cargarDatos();
  }

  async function eliminarLote(id: number) {
    setErrorMsg(null);
    const { error } = await supabase.from("lotes").delete().eq("id", id);
    if (error) {
      setErrorMsg(`Error al quitar lote: ${error.message}`);
      return;
    }
    await cargarDatos();
  }

  async function agregarPesaje(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (!potreroId || !fecha || !pesoPromedio || !cabezasPesadas) return;

    const { error } = await supabase.from("pesajes").insert({
      potrero_id: Number(potreroId),
      fecha,
      peso_promedio_kg: Number(pesoPromedio),
      cabezas_pesadas: Number(cabezasPesadas),
      observacion: observacion.trim(),
    });

    if (error) {
      setErrorMsg(`Error al guardar pesaje: ${error.message}`);
      return;
    }

    setPesoPromedio("");
    setCabezasPesadas("");
    setObservacion("");
    await cargarDatos();
  }

  async function eliminarPesaje(id: number) {
    setErrorMsg(null);
    const { error } = await supabase.from("pesajes").delete().eq("id", id);
    if (error) {
      setErrorMsg(`Error al quitar pesaje: ${error.message}`);
      return;
    }
    await cargarDatos();
  }

  async function registrarMovimiento(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (!loteOrigenId || !destinoId || !fechaMov || !cabezasMov) return;

    setGuardandoMov(true);
    const { error } = await supabase.rpc("mover_lote_potrero", {
      p_lote_origen_id: Number(loteOrigenId),
      p_destino_potrero_id: Number(destinoId),
      p_fecha: fechaMov,
      p_cabezas: Number(cabezasMov),
      p_motivo: motivoMov,
      p_observacion: obsMov.trim(),
    });
    setGuardandoMov(false);

    if (error) {
      setErrorMsg(`No se pudo registrar el movimiento: ${error.message}`);
      return;
    }

    setCabezasMov("");
    setObsMov("");
    await cargarDatos();
  }

  async function agregarSanidad(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (!sanPotreroId || !sanFecha || !sanProducto.trim() || !sanCabezas) return;

    const { error } = await supabase.from("sanidad").insert({
      potrero_id: Number(sanPotreroId),
      lote_id: sanLoteId ? Number(sanLoteId) : null,
      fecha: sanFecha,
      tipo: sanTipo,
      producto: sanProducto.trim(),
      cabezas_tratadas: Number(sanCabezas),
    });

    if (error) {
      setErrorMsg(`Error al guardar tratamiento: ${error.message}`);
      return;
    }

    setSanProducto("");
    setSanCabezas("");
    await cargarDatos();
  }

  async function eliminarSanidad(id: number) {
    setErrorMsg(null);
    const { error } = await supabase.from("sanidad").delete().eq("id", id);
    if (error) {
      setErrorMsg(`Error al quitar tratamiento: ${error.message}`);
      return;
    }
    await cargarDatos();
  }

  async function agregarTrabajo(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (!agFecha || !agTitulo.trim()) return;

    const { error } = await supabase.from("trabajos_programados").insert({
      fecha_programada: agFecha,
      rubro: agRubro,
      titulo: agTitulo.trim(),
      potrero_id: agPotreroId ? Number(agPotreroId) : null,
      lote_id: agLoteId ? Number(agLoteId) : null,
      cabezas: agCabezas ? Number(agCabezas) : null,
      estado: "Pendiente",
      observacion: agObs.trim(),
    });

    if (error) {
      setErrorMsg(`Error al programar trabajo: ${error.message}`);
      return;
    }

    setAgTitulo("");
    setAgCabezas("");
    setAgObs("");
    await cargarDatos();
  }

  async function toggleEstadoTrabajo(trabajo: TrabajoProgramado) {
    setErrorMsg(null);
    const nuevoEstado = trabajo.estado === "Pendiente" ? "Hecho" : "Pendiente";
    const { error } = await supabase
      .from("trabajos_programados")
      .update({ estado: nuevoEstado })
      .eq("id", trabajo.id);

    if (error) {
      setErrorMsg(`Error al actualizar trabajo: ${error.message}`);
      return;
    }
    await cargarDatos();
  }

  async function eliminarTrabajo(id: number) {
    setErrorMsg(null);
    const { error } = await supabase.from("trabajos_programados").delete().eq("id", id);
    if (error) {
      setErrorMsg(`Error al quitar trabajo: ${error.message}`);
      return;
    }
    await cargarDatos();
  }

  async function registrarOperacion(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (!opFecha || !opCabezas) return;

    const loteSel = lotes.find((l) => String(l.id) === opLoteId);
    const potreroEfectivo = opTipo === "Compra" ? opPotreroId : String(loteSel?.potrero_id ?? "");
    const categoriaEfectiva = opTipo === "Compra" ? opCategoria : loteSel?.categoria ?? opCategoria;
    const nombreLoteEfectivo =
      opTipo === "Compra"
        ? opNombreLote.trim() || "Sin asignar"
        : loteSel?.nombre_lote ?? "Sin asignar";

    if (!potreroEfectivo) {
      setErrorMsg("Selecciona un potrero o lote válido.");
      return;
    }

    setGuardandoOp(true);
    const { error } = await supabase.rpc("registrar_operacion_hacienda", {
      p_tipo: opTipo,
      p_fecha: opFecha,
      p_potrero_id: Number(potreroEfectivo),
      p_lote_id: opTipo === "Compra" ? null : Number(opLoteId),
      p_categoria: categoriaEfectiva,
      p_nombre_lote: nombreLoteEfectivo,
      p_cabezas: Number(opCabezas),
      p_peso_prom_kg: opPesoProm ? Number(opPesoProm) : null,
      p_importe_total: opImporte ? Number(opImporte) : 0,
      p_contraparte: opContraparte.trim(),
      p_observacion: opObs.trim(),
    });
    setGuardandoOp(false);

    if (error) {
      setErrorMsg(`No se pudo registrar la operación: ${error.message}`);
      return;
    }

    setOpCabezas("");
    setOpPesoProm("");
    setOpImporte("");
    setOpContraparte("");
    setOpObs("");
    await cargarDatos();
  }

    async function guardarStockAnual(e: React.FormEvent) {
        e.preventDefault();
        setErrorMsg(null);
        const { error } = await supabase.from("stock_inicial_anual").upsert(
          {
            anio: Number(anioStock),
            establecimiento: establecimientoStock.trim() || "Campo principal",
            ...valoresStock,
          },
          { onConflict: "anio,establecimiento" }
        );
        if (error) {
          setErrorMsg(`Error al guardar stock anual: ${error.message}`);
          return;
        }
        await cargarDatos();
      }

  function calcularADPV(actual: Pesaje): string {
    const anteriores = pesajes
      .filter(
        (p) =>
          p.potrero_id === actual.potrero_id &&
          (p.fecha < actual.fecha || (p.fecha === actual.fecha && p.id < actual.id))
      )
      .sort((a, b) => (a.fecha > b.fecha ? -1 : b.id - a.id));

    if (anteriores.length === 0) return "—";
    const previo = anteriores[0];

    const dias =
      (new Date(actual.fecha).getTime() - new Date(previo.fecha).getTime()) /
      (1000 * 60 * 60 * 24);

    if (dias <= 0) return "—";
    const adpv = (Number(actual.peso_promedio_kg) - Number(previo.peso_promedio_kg)) / dias;
    return `${adpv >= 0 ? "+" : ""}${adpv.toFixed(2)} kg/día`;
  }

  function nombrePotrero(id: number | null): string {
    if (!id) return "General / Campo";
    const p = potreros.find((item) => item.id === id);
    return p ? p.nombre : `Potrero #${id}`;
  }

  function etiquetaLote(id: number | null): string {
    if (!id) return "Todo el potrero";
    const l = lotes.find((item) => item.id === id);
    return l ? `${l.categoria} (${l.nombre_lote})` : `Lote #${id}`;
  }

  function etiquetaFechaAgenda(fechaStr: string): { texto: string; atrasado: boolean } {
    const hoyStr = new Date().toISOString().split("T")[0];
    if (fechaStr < hoyStr) return { texto: `${fechaStr} · Atrasado`, atrasado: true };
    if (fechaStr === hoyStr) return { texto: `${fechaStr} · Hoy`, atrasado: false };
    return { texto: fechaStr, atrasado: false };
  }

  function formatoMoneda(valor: number): string {
    return new Intl.NumberFormat("es-AR", {
      style: "currency",
      currency: "ARS",
      maximumFractionDigits: 0,
    }).format(Number(valor || 0));
  }

  const loteOrigenActual = lotes.find((l) => String(l.id) === loteOrigenId);
  const lotesActivos = lotes.filter((l) => Number(l.cabezas) > 0);
  const lotesDelPotreroSanidad = lotes.filter((l) => String(l.potrero_id) === sanPotreroId);
  const lotesDelPotreroAgenda = lotes.filter((l) => String(l.potrero_id) === agPotreroId);

  const pendientesCount = trabajos.filter((t) => t.estado === "Pendiente").length;
  const trabajosFiltrados = trabajos.filter((t) =>
    filtroAgenda === "Todos" ? true : t.estado === filtroAgenda
  );

  const totalVentas = operaciones
    .filter((o) => o.tipo === "Venta")
    .reduce((acc, o) => acc + Number(o.importe_total || 0), 0);
  const totalCompras = operaciones
    .filter((o) => o.tipo === "Compra")
    .reduce((acc, o) => acc + Number(o.importe_total || 0), 0);
  const margenBruto = totalVentas - totalCompras;
  const totalMortandad = operaciones
    .filter((o) => o.tipo === "Mortandad")
    .reduce((acc, o) => acc + Number(o.cabezas || 0), 0);

  return (
    <main className="min-h-screen bg-stone-50 text-stone-900 p-6 md:p-10">
      <div className="max-w-5xl mx-auto space-y-6">
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 border-b border-stone-200 pb-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-emerald-900">
              Gestión Ganadera
            </h1>
            <p className="text-sm text-stone-600">
              Potreros, carga en EV/ha, ADPV, movimientos, sanidad, agenda y cierre de hacienda
            </p>
          </div>
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 w-fit">
            MVP v0.9.1 · Supabase
          </span>
        </header>

        {/* Pestañas */}
        <nav className="flex flex-wrap gap-2 border-b border-stone-200">
          <button
             onClick={() => setTab("stock_inicial")}
              className={`px-4 py-2 text-sm font-medium rounded-t-lg transition ${
              tab === "stock_inicial"
               ? "bg-white border border-b-0 border-stone-200 text-emerald-800"
                : "text-stone-600 hover:text-stone-900"
            }`}
            >
            Stock Inicial ({stockAnual.length})
          </button>
          <button
            onClick={() => setTab("potreros")}
            className={`px-4 py-2 text-sm font-medium rounded-t-lg transition ${
              tab === "potreros"
                ? "bg-white border border-b-0 border-stone-200 text-emerald-800"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            Potreros ({potreros.length})
          </button>
          <button
            onClick={() => setTab("pesajes")}
            className={`px-4 py-2 text-sm font-medium rounded-t-lg transition ${
              tab === "pesajes"
                ? "bg-white border border-b-0 border-stone-200 text-emerald-800"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            Pesajes y ADPV ({pesajes.length})
          </button>
          <button
            onClick={() => setTab("movimientos")}
            className={`px-4 py-2 text-sm font-medium rounded-t-lg transition ${
              tab === "movimientos"
                ? "bg-white border border-b-0 border-stone-200 text-emerald-800"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            Movimientos ({movimientos.length})
          </button>
          <button
            onClick={() => setTab("sanidad")}
            className={`px-4 py-2 text-sm font-medium rounded-t-lg transition ${
              tab === "sanidad"
                ? "bg-white border border-b-0 border-stone-200 text-emerald-800"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            Sanidad ({sanidad.length})
          </button>
          <button
            onClick={() => setTab("agenda")}
            className={`px-4 py-2 text-sm font-medium rounded-t-lg transition ${
              tab === "agenda"
                ? "bg-white border border-b-0 border-stone-200 text-emerald-800"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            Agenda ({pendientesCount})
          </button>
          <button
            onClick={() => setTab("operaciones")}
            className={`px-4 py-2 text-sm font-medium rounded-t-lg transition ${
              tab === "operaciones"
                ? "bg-white border border-b-0 border-stone-200 text-emerald-800"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            Compras / Ventas ({operaciones.length})
          </button>
          <Link
            href="/tacto"
            className="rounded-t-lg px-4 py-2 text-sm font-medium text-stone-600 transition hover:bg-white hover:text-emerald-800"
          >
            Tacto
          </Link>
        </nav>

        {errorMsg && (
          <div className="bg-red-50 border border-red-200 text-red-800 text-sm rounded-xl p-4">
            {errorMsg}
          </div>
        )}

        {tab === "potreros" && (
          <div className="space-y-6">
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-xl border border-stone-200 p-5 shadow-sm">
                <p className="text-xs font-medium text-stone-500 uppercase">Total Cabezas</p>
                <p className="text-3xl font-bold text-stone-900 mt-1">{totalCabezas}</p>
              </div>
              <div className="bg-white rounded-xl border border-stone-200 p-5 shadow-sm">
                <p className="text-xs font-medium text-stone-500 uppercase">Superficie Total</p>
                <p className="text-3xl font-bold text-stone-900 mt-1">{totalHectareas} ha</p>
              </div>
              <div className="bg-white rounded-xl border border-stone-200 p-5 shadow-sm">
                <p className="text-xs font-medium text-stone-500 uppercase">Carga Promedio</p>
                <p className="text-3xl font-bold text-emerald-700 mt-1">{cargaPromedioEV} EV/ha</p>
              </div>
            </section>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <section className="bg-white rounded-xl border border-stone-200 p-5 shadow-sm">
                <h2 className="text-base font-semibold mb-3">1. Nuevo potrero (físico)</h2>
                <form onSubmit={agregarPotrero} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    placeholder="Nombre (ej. Potrero Norte)"
                    value={nombrePotreroInput}
                    onChange={(e) => setNombrePotreroInput(e.target.value)}
                    className="border border-stone-300 rounded-lg px-3 py-2 text-sm sm:col-span-2"
                    required
                  />
                  <input
                    type="number"
                    placeholder="Hectáreas"
                    min="1"
                    step="any"
                    value={hectareasInput}
                    onChange={(e) => setHectareasInput(e.target.value)}
                    className="border border-stone-300 rounded-lg px-3 py-2 text-sm"
                    required
                  />
                  <button
                    type="submit"
                    className="bg-stone-800 hover:bg-stone-900 text-white font-medium text-sm rounded-lg px-4 py-2 transition sm:col-span-3"
                  >
                    Crear potrero
                  </button>
                </form>
              </section>

              <section className="bg-white rounded-xl border border-stone-200 p-5 shadow-sm">
                <h2 className="text-base font-semibold mb-3">2. Cargar lote / categoría en potrero</h2>
                {potreros.length === 0 ? (
                  <p className="text-sm text-stone-500">Crea primero un potrero a la izquierda.</p>
                ) : (
                  <form onSubmit={agregarLote} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <select
                      value={lotePotreroId}
                      onChange={(e) => setLotePotreroId(e.target.value)}
                      className="border border-stone-300 rounded-lg px-3 py-2 text-sm bg-white"
                      required
                    >
                      {potreros.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre} ({p.hectareas} ha)
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      placeholder="Nombre lote / tropa"
                      value={nombreLote}
                      onChange={(e) => setNombreLote(e.target.value)}
                      className="border border-stone-300 rounded-lg px-3 py-2 text-sm"
                    />
                    <select
                      value={categoriaLote}
                      onChange={(e) => setCategoriaLote(e.target.value)}
                      className="border border-stone-300 rounded-lg px-3 py-2 text-sm bg-white"
                    >
                      {CATEGORIAS.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      placeholder="Cabezas"
                      min="1"
                      value={cabezasLote}
                      onChange={(e) => setCabezasLote(e.target.value)}
                      className="border border-stone-300 rounded-lg px-3 py-2 text-sm"
                      required
                    />
                    <button
                      type="submit"
                      className="bg-emerald-700 hover:bg-emerald-800 text-white font-medium text-sm rounded-lg px-4 py-2 transition sm:col-span-2"
                    >
                      Agregar lote al potrero
                    </button>
                  </form>
                )}
              </section>
            </div>

            <section className="bg-white rounded-xl border border-stone-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-stone-200">
                <h2 className="text-lg font-semibold">Potreros activos y sus lotes</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-stone-100 text-stone-600 uppercase text-xs">
                    <tr>
                      <th className="px-6 py-3">Potrero</th>
                      <th className="px-6 py-3">Hectáreas</th>
                      <th className="px-6 py-3">Lotes / Categorías adentro</th>
                      <th className="px-6 py-3">Cabezas</th>
                      <th className="px-6 py-3">Carga (EV/ha)</th>
                      <th className="px-6 py-3 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200">
                    {cargando ? (
                      <tr>
                        <td colSpan={6} className="px-6 py-6 text-center text-stone-500">
                          Cargando desde Supabase...
                        </td>
                      </tr>
                    ) : potreros.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-6 py-6 text-center text-stone-500">
                          Todavía no hay potreros cargados.
                        </td>
                      </tr>
                    ) : (
                      potreros.map((p) => {
                        const susLotes = lotesDePotrero(p.id);
                        const totalCab = cabezasEnPotrero(p.id);
                        const evPotrero = evEnPotrero(p.id);
                        const cargaEV =
                          p.hectareas > 0 ? (evPotrero / Number(p.hectareas)).toFixed(2) : "0.00";
                        return (
                          <tr key={p.id} className="hover:bg-stone-50 align-top">
                            <td className="px-6 py-4 font-medium">{p.nombre}</td>
                            <td className="px-6 py-4 whitespace-nowrap">{p.hectareas} ha</td>
                            <td className="px-6 py-4">
                              {susLotes.length === 0 ? (
                                <span className="text-xs text-stone-400">Vacío</span>
                              ) : (
                                <div className="flex flex-wrap gap-2">
                                  {susLotes.map((l) => (
                                    <span
                                      key={l.id}
                                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-900 border border-emerald-200"
                                    >
                                      <span>
                                        {l.cabezas} {l.categoria}
                                        {l.nombre_lote && l.nombre_lote !== "Sin asignar"
                                          ? ` (${l.nombre_lote})`
                                          : ""}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => eliminarLote(l.id)}
                                        title="Quitar este lote"
                                        className="text-emerald-600 hover:text-red-600 font-bold ml-0.5"
                                      >
                                        ×
                                      </button>
                                    </span>
                                  ))}
                                </div>
                              )}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap font-semibold">
                              {totalCab} cab
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-emerald-700 font-semibold">
                              {cargaEV} EV/ha
                            </td>
                            <td className="px-6 py-4 text-right whitespace-nowrap">
                              <button
                                onClick={() => eliminarPotrero(p.id)}
                                className="text-red-600 hover:text-red-800 text-xs font-medium"
                              >
                                Quitar potrero
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {tab === "pesajes" && (
          <div className="space-y-6">
            <section className="bg-white rounded-xl border border-stone-200 p-6 shadow-sm">
              <h2 className="text-lg font-semibold mb-4">Registrar nuevo pesaje</h2>
              {potreros.length === 0 ? (
                <p className="text-sm text-stone-600">
                  Primero carga al menos un potrero en la pestaña anterior para poder registrar
                  pesajes.
                </p>
              ) : (
                <form
                  onSubmit={agregarPesaje}
                  className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-3"
                >
                  <select
                    value={potreroId}
                    onChange={(e) => setPotreroId(e.target.value)}
                    className="border border-stone-300 rounded-lg px-3 py-2 text-sm bg-white md:col-span-2"
                    required
                  >
                    {potreros.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombre} ({cabezasEnPotrero(p.id)} cab)
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={fecha}
                    onChange={(e) => setFecha(e.target.value)}
                    className="border border-stone-300 rounded-lg px-3 py-2 text-sm"
                    required
                  />
                  <input
                    type="number"
                    placeholder="Peso prom. (kg)"
                    min="1"
                    step="any"
                    value={pesoPromedio}
                    onChange={(e) => setPesoPromedio(e.target.value)}
                    className="border border-stone-300 rounded-lg px-3 py-2 text-sm"
                    required
                  />
                  <input
                    type="number"
                    placeholder="Cab. pesadas"
                    min="1"
                    value={cabezasPesadas}
                    onChange={(e) => setCabezasPesadas(e.target.value)}
                    className="border border-stone-300 rounded-lg px-3 py-2 text-sm"
                    required
                  />
                  <button
                    type="submit"
                    className="bg-emerald-700 hover:bg-emerald-800 text-white font-medium text-sm rounded-lg px-4 py-2 transition"
                  >
                    Guardar
                  </button>
                  <input
                    type="text"
                    placeholder="Observación (opcional: categoría, destete, balanza...)"
                    value={observacion}
                    onChange={(e) => setObservacion(e.target.value)}
                    className="border border-stone-300 rounded-lg px-3 py-2 text-sm sm:col-span-2 md:col-span-6"
                  />
                </form>
              )}
            </section>

            <section className="bg-white rounded-xl border border-stone-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-stone-200">
                <h2 className="text-lg font-semibold">Historial de pesajes y ADPV</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-stone-100 text-stone-600 uppercase text-xs">
                    <tr>
                      <th className="px-6 py-3">Fecha</th>
                      <th className="px-6 py-3">Potrero</th>
                      <th className="px-6 py-3">Peso Prom.</th>
                      <th className="px-6 py-3">Cab.</th>
                      <th className="px-6 py-3">ADPV</th>
                      <th className="px-6 py-3">Obs.</th>
                      <th className="px-6 py-3 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200">
                    {cargando ? (
                      <tr>
                        <td colSpan={7} className="px-6 py-6 text-center text-stone-500">
                          Cargando pesajes...
                        </td>
                      </tr>
                    ) : pesajes.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-6 py-6 text-center text-stone-500">
                          Todavía no hay pesajes registrados. Carga dos en distintas fechas para ver
                          el ADPV.
                        </td>
                      </tr>
                    ) : (
                      pesajes.map((ps) => {
                        const adpv = calcularADPV(ps);
                        return (
                          <tr key={ps.id} className="hover:bg-stone-50">
                            <td className="px-6 py-3 whitespace-nowrap">{ps.fecha}</td>
                            <td className="px-6 py-3 font-medium">{nombrePotrero(ps.potrero_id)}</td>
                            <td className="px-6 py-3 font-semibold">{ps.peso_promedio_kg} kg</td>
                            <td className="px-6 py-3">{ps.cabezas_pesadas}</td>
                            <td className="px-6 py-3 text-emerald-700 font-medium">{adpv}</td>
                            <td className="px-6 py-3 text-stone-600">{ps.observacion || "—"}</td>
                            <td className="px-6 py-3 text-right">
                              <button
                                onClick={() => eliminarPesaje(ps.id)}
                                className="text-red-600 hover:text-red-800 text-xs font-medium"
                              >
                                Quitar
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {tab === "movimientos" && (
          <div className="space-y-6">
            <section className="bg-white rounded-xl border border-stone-200 p-6 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
                <h2 className="text-lg font-semibold">Mover lote entre potreros</h2>
                {loteOrigenActual && (
                  <span className="text-xs font-medium bg-stone-100 text-stone-700 px-3 py-1 rounded-full w-fit">
                    Stock: {loteOrigenActual.cabezas} cab
                  </span>
                )}
              </div>

              {potreros.length < 2 || lotesActivos.length === 0 ? (
                <p className="text-sm text-stone-600">
                  Necesitas al menos 2 potreros y 1 lote con cabezas cargadas para registrar un
                  movimiento.
                </p>
              ) : (
                <form
                  onSubmit={registrarMovimiento}
                  className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-3"
                >
                  <select
                    value={loteOrigenId}
                    onChange={(e) => setLoteOrigenId(e.target.value)}
                    className="border border-stone-300 rounded-lg px-3 py-2 text-sm bg-white md:col-span-2"
                    required
                  >
                    <option value="" disabled>
                      Lote origen...
                    </option>
                    {lotesActivos.map((l) => (
                      <option key={l.id} value={l.id}>
                        {nombrePotrero(l.potrero_id)} — {l.cabezas} {l.categoria} ({l.nombre_lote})
                      </option>
                    ))}
                  </select>
                  <select
                    value={destinoId}
                    onChange={(e) => setDestinoId(e.target.value)}
                    className="border border-stone-300 rounded-lg px-3 py-2 text-sm bg-white md:col-span-2"
                    required
                  >
                    <option value="" disabled>
                      Potrero destino...
                    </option>
                    {potreros.map((p) => (
                      <option key={p.id} value={p.id}>
                        Destino: {p.nombre}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={fechaMov}
                    onChange={(e) => setFechaMov(e.target.value)}
                    className="border border-stone-300 rounded-lg px-3 py-2 text-sm"
                    required
                  />
                  <input
                    type="number"
                    placeholder="Cabezas"
                    min="1"
                    max={loteOrigenActual?.cabezas}
                    value={cabezasMov}
                    onChange={(e) => setCabezasMov(e.target.value)}
                    className="border border-stone-300 rounded-lg px-3 py-2 text-sm"
                    required
                  />
                  <select
                    value={motivoMov}
                    onChange={(e) => setMotivoMov(e.target.value)}
                    className="border border-stone-300 rounded-lg px-3 py-2 text-sm bg-white md:col-span-2"
                  >
                    <option value="Rotación">Rotación</option>
                    <option value="Aparte / Clasificación">Aparte / Clasificación</option>
                    <option value="Ingreso a verdeo">Ingreso a verdeo</option>
                    <option value="Sanidad / Manga">Sanidad / Manga</option>
                    <option value="Destete">Destete</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Observación (opcional)"
                    value={obsMov}
                    onChange={(e) => setObsMov(e.target.value)}
                    className="border border-stone-300 rounded-lg px-3 py-2 text-sm md:col-span-3"
                  />
                  <button
                    type="submit"
                    disabled={guardandoMov}
                    className="bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-medium text-sm rounded-lg px-4 py-2 transition"
                  >
                    {guardandoMov ? "Moviendo..." : "Mover lote"}
                  </button>
                </form>
              )}
            </section>

            <section className="bg-white rounded-xl border border-stone-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-stone-200">
                <h2 className="text-lg font-semibold">Historial de movimientos</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-stone-100 text-stone-600 uppercase text-xs">
                    <tr>
                      <th className="px-6 py-3">Fecha</th>
                      <th className="px-6 py-3">Origen</th>
                      <th className="px-6 py-3">Destino</th>
                      <th className="px-6 py-3">Cabezas</th>
                      <th className="px-6 py-3">Motivo</th>
                      <th className="px-6 py-3">Detalle / Obs.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200">
                    {cargando ? (
                      <tr>
                        <td colSpan={6} className="px-6 py-6 text-center text-stone-500">
                          Cargando movimientos...
                        </td>
                      </tr>
                    ) : movimientos.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-6 py-6 text-center text-stone-500">
                          Todavía no hay movimientos registrados.
                        </td>
                      </tr>
                    ) : (
                      movimientos.map((m) => (
                        <tr key={m.id} className="hover:bg-stone-50">
                          <td className="px-6 py-3 whitespace-nowrap">{m.fecha}</td>
                          <td className="px-6 py-3 font-medium">{nombrePotrero(m.origen_id)}</td>
                          <td className="px-6 py-3 font-medium text-emerald-800">
                            {nombrePotrero(m.destino_id)}
                          </td>
                          <td className="px-6 py-3 font-semibold">{m.cabezas}</td>
                          <td className="px-6 py-3">{m.motivo}</td>
                          <td className="px-6 py-3 text-stone-600">{m.observacion || "—"}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {tab === "sanidad" && (
          <div className="space-y-6">
            <section className="bg-white rounded-xl border border-stone-200 p-6 shadow-sm">
              <h2 className="text-lg font-semibold mb-4">Registrar tratamiento sanitario</h2>
              {potreros.length === 0 ? (
                <p className="text-sm text-stone-600">
                  Primero carga al menos un potrero para registrar tratamientos.
                </p>
              ) : (
                <form
                  onSubmit={agregarSanidad}
                  className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-3"
                >
                  <input
                    type="date"
                    value={sanFecha}
                    onChange={(e) => setSanFecha(e.target.value)}
                    className="border border-stone-300 rounded-lg px-3 py-2 text-sm"
                    required
                  />

                  <select
                    value={sanPotreroId}
                    onChange={(e) => {
                      setSanPotreroId(e.target.value);
                      setSanLoteId("");
                    }}
                    className="border border-stone-300 rounded-lg px-3 py-2 text-sm bg-white md:col-span-2"
                    required
                  >
                    {potreros.map((p) => (
                      <option key={p.id} value={p.id}>
                        Potrero: {p.nombre} ({cabezasEnPotrero(p.id)} cab)
                      </option>
                    ))}
                  </select>

                  <select
                    value={sanLoteId}
                    onChange={(e) => setSanLoteId(e.target.value)}
                    className="border border-stone-300 rounded-lg px-3 py-2 text-sm bg-white md:col-span-2"
                  >
                    <option value="">Lote: Todo el potrero</option>
                    {lotesDelPotreroSanidad.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.cabezas} {l.categoria} ({l.nombre_lote})
                      </option>
                    ))}
                  </select>

                  <select
                    value={sanTipo}
                    onChange={(e) => setSanTipo(e.target.value)}
                    className="border border-stone-300 rounded-lg px-3 py-2 text-sm bg-white"
                  >
                    {TIPOS_SANIDAD.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    placeholder="Producto (ej. Aftosa, Ivermectina)"
                    value={sanProducto}
                    onChange={(e) => setSanProducto(e.target.value)}
                    className="border border-stone-300 rounded-lg px-3 py-2 text-sm md:col-span-3"
                    required
                  />

                  <input
                    type="number"
                    placeholder="Cabezas"
                    min="1"
                    value={sanCabezas}
                    onChange={(e) => setSanCabezas(e.target.value)}
                    className="border border-stone-300 rounded-lg px-3 py-2 text-sm"
                    required
                  />

                  <button
                    type="submit"
                    className="bg-emerald-700 hover:bg-emerald-800 text-white font-medium text-sm rounded-lg px-4 py-2 transition md:col-span-2"
                  >
                    Guardar
                  </button>
                </form>
              )}
            </section>

            <section className="bg-white rounded-xl border border-stone-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-stone-200">
                <h2 className="text-lg font-semibold">Historial sanitario</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-stone-100 text-stone-600 uppercase text-xs">
                    <tr>
                      <th className="px-6 py-3">Fecha</th>
                      <th className="px-6 py-3">Potrero</th>
                      <th className="px-6 py-3">Lote</th>
                      <th className="px-6 py-3">Tipo</th>
                      <th className="px-6 py-3">Producto</th>
                      <th className="px-6 py-3">Cabezas</th>
                      <th className="px-6 py-3 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200">
                    {cargando ? (
                      <tr>
                        <td colSpan={7} className="px-6 py-6 text-center text-stone-500">
                          Cargando sanidad...
                        </td>
                      </tr>
                    ) : sanidad.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-6 py-6 text-center text-stone-500">
                          Todavía no hay tratamientos registrados.
                        </td>
                      </tr>
                    ) : (
                      sanidad.map((s) => (
                        <tr key={s.id} className="hover:bg-stone-50">
                          <td className="px-6 py-3 whitespace-nowrap">{s.fecha}</td>
                          <td className="px-6 py-3 font-medium">{nombrePotrero(s.potrero_id)}</td>
                          <td className="px-6 py-3 text-stone-600">{etiquetaLote(s.lote_id)}</td>
                          <td className="px-6 py-3">{s.tipo}</td>
                          <td className="px-6 py-3 font-medium">{s.producto}</td>
                          <td className="px-6 py-3 font-semibold">{s.cabezas_tratadas}</td>
                          <td className="px-6 py-3 text-right">
                            <button
                              onClick={() => eliminarSanidad(s.id)}
                              className="text-red-600 hover:text-red-800 text-xs font-medium"
                            >
                              Quitar
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {tab === "agenda" && (
          <div className="space-y-6">
            <section className="bg-white rounded-xl border border-stone-200 p-6 shadow-sm">
              <h2 className="text-lg font-semibold mb-4">Programar futuro trabajo</h2>
              <form
                onSubmit={agregarTrabajo}
                className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-3"
              >
                <input
                  type="date"
                  value={agFecha}
                  onChange={(e) => setAgFecha(e.target.value)}
                  className="border border-stone-300 rounded-lg px-3 py-2 text-sm"
                  required
                />

                <select
                  value={agRubro}
                  onChange={(e) => setAgRubro(e.target.value)}
                  className="border border-stone-300 rounded-lg px-3 py-2 text-sm bg-white"
                >
                  {RUBROS_AGENDA.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  placeholder="Trabajo (ej. Vacunar aftosa, pasar a verdeo)"
                  value={agTitulo}
                  onChange={(e) => setAgTitulo(e.target.value)}
                  className="border border-stone-300 rounded-lg px-3 py-2 text-sm sm:col-span-2 md:col-span-4"
                  required
                />

                <select
                  value={agPotreroId}
                  onChange={(e) => {
                    setAgPotreroId(e.target.value);
                    setAgLoteId("");
                  }}
                  className="border border-stone-300 rounded-lg px-3 py-2 text-sm bg-white md:col-span-2"
                >
                  <option value="">Potrero: General / Campo</option>
                  {potreros.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre}
                    </option>
                  ))}
                </select>

                <select
                  value={agLoteId}
                  onChange={(e) => setAgLoteId(e.target.value)}
                  className="border border-stone-300 rounded-lg px-3 py-2 text-sm bg-white md:col-span-2"
                >
                  <option value="">Lote: Todos / No aplica</option>
                  {lotesDelPotreroAgenda.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.cabezas} {l.categoria} ({l.nombre_lote})
                    </option>
                  ))}
                </select>

                <input
                  type="number"
                  placeholder="Cabezas (opc.)"
                  min="1"
                  value={agCabezas}
                  onChange={(e) => setAgCabezas(e.target.value)}
                  className="border border-stone-300 rounded-lg px-3 py-2 text-sm"
                />

                <button
                  type="submit"
                  className="bg-emerald-700 hover:bg-emerald-800 text-white font-medium text-sm rounded-lg px-4 py-2 transition"
                >
                  Programar
                </button>

                <input
                  type="text"
                  placeholder="Nota (opcional: pedir vacuna, llevar camión, revisar boyero...)"
                  value={agObs}
                  onChange={(e) => setAgObs(e.target.value)}
                  className="border border-stone-300 rounded-lg px-3 py-2 text-sm sm:col-span-2 md:col-span-6"
                />
              </form>
            </section>

            <section className="bg-white rounded-xl border border-stone-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-stone-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <h2 className="text-lg font-semibold">Trabajos programados</h2>
                <div className="flex gap-1.5">
                  {(["Pendiente", "Hecho", "Todos"] as const).map((estado) => (
                    <button
                      key={estado}
                      type="button"
                      onClick={() => setFiltroAgenda(estado)}
                      className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                        filtroAgenda === estado
                          ? "bg-emerald-700 text-white"
                          : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                      }`}
                    >
                      {estado === "Pendiente"
                        ? "Pendientes"
                        : estado === "Hecho"
                        ? "Hechos"
                        : "Todos"}
                    </button>
                  ))}
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-stone-100 text-stone-600 uppercase text-xs">
                    <tr>
                      <th className="px-6 py-3">Fecha</th>
                      <th className="px-6 py-3">Rubro</th>
                      <th className="px-6 py-3">Trabajo</th>
                      <th className="px-6 py-3">Potrero / Lote</th>
                      <th className="px-6 py-3">Cab.</th>
                      <th className="px-6 py-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200">
                    {cargando ? (
                      <tr>
                        <td colSpan={6} className="px-6 py-6 text-center text-stone-500">
                          Cargando agenda...
                        </td>
                      </tr>
                    ) : trabajosFiltrados.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-6 py-6 text-center text-stone-500">
                          No hay trabajos en este filtro.
                        </td>
                      </tr>
                    ) : (
                      trabajosFiltrados.map((t) => {
                        const infoFecha = etiquetaFechaAgenda(t.fecha_programada);
                        return (
                          <tr
                            key={t.id}
                            className={`hover:bg-stone-50 ${
                              t.estado === "Hecho" ? "opacity-65" : ""
                            }`}
                          >
                            <td className="px-6 py-3 whitespace-nowrap">
                              <span
                                className={
                                  t.estado === "Pendiente" && infoFecha.atrasado
                                    ? "text-red-700 font-semibold"
                                    : "font-medium"
                                }
                              >
                                {infoFecha.texto}
                              </span>
                            </td>
                            <td className="px-6 py-3">
                              <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium bg-stone-100 text-stone-800">
                                {t.rubro}
                              </span>
                            </td>
                            <td className="px-6 py-3">
                              <div
                                className={`font-medium ${
                                  t.estado === "Hecho" ? "line-through text-stone-500" : ""
                                }`}
                              >
                                {t.titulo}
                              </div>
                              {t.observacion && (
                                <div className="text-xs text-stone-500">{t.observacion}</div>
                              )}
                            </td>
                            <td className="px-6 py-3">
                              <div className="font-medium">{nombrePotrero(t.potrero_id)}</div>
                              {t.lote_id && (
                                <div className="text-xs text-stone-500">
                                  {etiquetaLote(t.lote_id)}
                                </div>
                              )}
                            </td>
                            <td className="px-6 py-3 font-semibold">{t.cabezas ?? "—"}</td>
                            <td className="px-6 py-3 text-right whitespace-nowrap space-x-3">
                              <button
                                type="button"
                                onClick={() => toggleEstadoTrabajo(t)}
                                className={`text-xs font-medium ${
                                  t.estado === "Pendiente"
                                    ? "text-emerald-700 hover:text-emerald-900"
                                    : "text-stone-600 hover:text-stone-900"
                                }`}
                              >
                                {t.estado === "Pendiente" ? "Marcar hecho" : "Reabrir"}
                              </button>
                              <button
                                type="button"
                                onClick={() => eliminarTrabajo(t.id)}
                                className="text-red-600 hover:text-red-800 text-xs font-medium"
                              >
                                Quitar
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {tab === "operaciones" && (
          <div className="space-y-6">
            <section className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="bg-white rounded-xl border border-stone-200 p-5 shadow-sm">
                <p className="text-xs font-medium text-stone-500 uppercase">Ventas</p>
                <p className="text-2xl font-bold text-emerald-700 mt-1">
                  {formatoMoneda(totalVentas)}
                </p>
              </div>
              <div className="bg-white rounded-xl border border-stone-200 p-5 shadow-sm">
                <p className="text-xs font-medium text-stone-500 uppercase">Compras</p>
                <p className="text-2xl font-bold text-stone-900 mt-1">
                  {formatoMoneda(totalCompras)}
                </p>
              </div>
              <div className="bg-white rounded-xl border border-stone-200 p-5 shadow-sm">
                <p className="text-xs font-medium text-stone-500 uppercase">Margen Bruto</p>
                <p
                  className={`text-2xl font-bold mt-1 ${
                    margenBruto >= 0 ? "text-emerald-800" : "text-red-700"
                  }`}
                >
                  {formatoMoneda(margenBruto)}
                </p>
              </div>
              <div className="bg-white rounded-xl border border-stone-200 p-5 shadow-sm">
                <p className="text-xs font-medium text-stone-500 uppercase">Mortandad</p>
                <p className="text-2xl font-bold text-red-700 mt-1">{totalMortandad} cab</p>
              </div>
            </section>

            <section className="bg-white rounded-xl border border-stone-200 p-6 shadow-sm">
              <h2 className="text-lg font-semibold mb-4">Registrar compra, venta o mortandad</h2>
              <form
                onSubmit={registrarOperacion}
                className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-3"
              >
                <select
                  value={opTipo}
                  onChange={(e) => setOpTipo(e.target.value as "Compra" | "Venta" | "Mortandad")}
                  className="border border-stone-300 rounded-lg px-3 py-2 text-sm bg-white"
                >
                  <option value="Venta">Venta (- stock)</option>
                  <option value="Compra">Compra (+ stock)</option>
                  <option value="Mortandad">Mortandad (- stock)</option>
                </select>

                <input
                  type="date"
                  value={opFecha}
                  onChange={(e) => setOpFecha(e.target.value)}
                  className="border border-stone-300 rounded-lg px-3 py-2 text-sm"
                  required
                />

                {opTipo === "Compra" ? (
                  <>
                    <select
                      value={opPotreroId}
                      onChange={(e) => setOpPotreroId(e.target.value)}
                      className="border border-stone-300 rounded-lg px-3 py-2 text-sm bg-white md:col-span-2"
                      required
                    >
                      {potreros.map((p) => (
                        <option key={p.id} value={p.id}>
                          Potrero: {p.nombre} ({p.hectareas} ha)
                        </option>
                      ))}
                    </select>
                    <select
                      value={opCategoria}
                      onChange={(e) => setOpCategoria(e.target.value)}
                      className="border border-stone-300 rounded-lg px-3 py-2 text-sm bg-white"
                    >
                      {CATEGORIAS.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      placeholder="Nombre lote / tropa"
                      value={opNombreLote}
                      onChange={(e) => setOpNombreLote(e.target.value)}
                      className="border border-stone-300 rounded-lg px-3 py-2 text-sm"
                    />
                  </>
                ) : (
                  <select
                    value={opLoteId}
                    onChange={(e) => setOpLoteId(e.target.value)}
                    className="border border-stone-300 rounded-lg px-3 py-2 text-sm bg-white md:col-span-4"
                    required
                  >
                    <option value="" disabled>
                      Seleccionar lote con stock...
                    </option>
                    {lotesActivos.map((l) => (
                      <option key={l.id} value={l.id}>
                        {nombrePotrero(l.potrero_id)} — {l.cabezas} {l.categoria} ({l.nombre_lote})
                      </option>
                    ))}
                  </select>
                )}

                <input
                  type="number"
                  placeholder="Cabezas"
                  min="1"
                  value={opCabezas}
                  onChange={(e) => setOpCabezas(e.target.value)}
                  className="border border-stone-300 rounded-lg px-3 py-2 text-sm"
                  required
                />

                <input
                  type="number"
                  placeholder="Peso prom. (kg)"
                  min="1"
                  step="any"
                  value={opPesoProm}
                  onChange={(e) => setOpPesoProm(e.target.value)}
                  className="border border-stone-300 rounded-lg px-3 py-2 text-sm"
                />

                <input
                  type="number"
                  placeholder={opTipo === "Mortandad" ? "Importe (opc.)" : "Importe total ($)"}
                  min="0"
                  step="any"
                  value={opImporte}
                  onChange={(e) => setOpImporte(e.target.value)}
                  className="border border-stone-300 rounded-lg px-3 py-2 text-sm"
                />

                <input
                  type="text"
                  placeholder={
                    opTipo === "Compra"
                      ? "Proveedor / Remate"
                      : opTipo === "Venta"
                      ? "Comprador / Frigorífico"
                      : "Causa (opc.)"
                  }
                  value={opContraparte}
                  onChange={(e) => setOpContraparte(e.target.value)}
                  className="border border-stone-300 rounded-lg px-3 py-2 text-sm md:col-span-2"
                />

                <button
                  type="submit"
                  disabled={guardandoOp}
                  className="bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-medium text-sm rounded-lg px-4 py-2 transition"
                >
                  {guardandoOp ? "Guardando..." : "Registrar"}
                </button>

                <input
                  type="text"
                  placeholder="Observación (opcional: DTE, guía, tropa...)"
                  value={opObs}
                  onChange={(e) => setOpObs(e.target.value)}
                  className="border border-stone-300 rounded-lg px-3 py-2 text-sm sm:col-span-2 md:col-span-6"
                />
              </form>
            </section>

            <section className="bg-white rounded-xl border border-stone-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-stone-200">
                <h2 className="text-lg font-semibold">Historial de compras, ventas y mortandad</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-stone-100 text-stone-600 uppercase text-xs">
                    <tr>
                      <th className="px-6 py-3">Fecha</th>
                      <th className="px-6 py-3">Tipo</th>
                      <th className="px-6 py-3">Potrero / Categoría</th>
                      <th className="px-6 py-3">Cab.</th>
                      <th className="px-6 py-3">Peso</th>
                      <th className="px-6 py-3">Importe</th>
                      <th className="px-6 py-3">Detalle</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200">
                    {cargando ? (
                      <tr>
                        <td colSpan={7} className="px-6 py-6 text-center text-stone-500">
                          Cargando operaciones...
                        </td>
                      </tr>
                    ) : operaciones.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-6 py-6 text-center text-stone-500">
                          Todavía no hay compras, ventas ni mortandad registradas.
                        </td>
                      </tr>
                    ) : (
                      operaciones.map((o) => (
                        <tr key={o.id} className="hover:bg-stone-50">
                          <td className="px-6 py-3 whitespace-nowrap">{o.fecha}</td>
                          <td className="px-6 py-3">
                            <span
                              className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                o.tipo === "Venta"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : o.tipo === "Compra"
                                  ? "bg-sky-100 text-sky-800"
                                  : "bg-red-100 text-red-800"
                              }`}
                            >
                              {o.tipo}
                            </span>
                          </td>
                          <td className="px-6 py-3">
                            <div className="font-medium">{nombrePotrero(o.potrero_id)}</div>
                            <div className="text-xs text-stone-500">
                              {o.categoria} ({o.nombre_lote})
                            </div>
                          </td>
                          <td className="px-6 py-3 font-semibold">{o.cabezas}</td>
                          <td className="px-6 py-3">
                            {o.peso_prom_kg ? `${o.peso_prom_kg} kg` : "—"}
                          </td>
                          <td className="px-6 py-3 font-medium">
                            {o.importe_total > 0 ? formatoMoneda(o.importe_total) : "—"}
                          </td>
                          <td className="px-6 py-3 text-stone-600">
                            {[o.contraparte, o.observacion].filter(Boolean).join(" · ") || "—"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {tab === "stock_inicial" && (
          <div className="space-y-6">
            <section className="bg-white rounded-xl border border-stone-200 p-6 shadow-sm">
              <h2 className="text-lg font-semibold mb-4">
                Cargar / actualizar stock inicial anual (acta / aftosa)
              </h2>
              <form
                onSubmit={guardarStockAnual}
                className="grid grid-cols-2 sm:grid-cols-5 gap-3"
              >
                <input
                  type="number"
                  placeholder="Año (ej. 2027)"
                  value={anioStock}
                  onChange={(e) => setAnioStock(e.target.value)}
                  className="border border-stone-300 rounded-lg px-3 py-2 text-sm"
                  required
                />
                <input
                  type="text"
                  placeholder="Establecimiento"
                  value={establecimientoStock}
                  onChange={(e) => setEstablecimientoStock(e.target.value)}
                  className="border border-stone-300 rounded-lg px-3 py-2 text-sm sm:col-span-2"
                  required
                />
                <button
                  type="submit"
                  className="bg-emerald-700 hover:bg-emerald-800 text-white font-medium text-sm rounded-lg px-4 py-2 transition sm:col-span-2"
                >
                  Guardar año
                </button>

                {COLS_STOCK.map((col) => (
                  <label key={col.key} className="flex flex-col gap-1 text-xs font-medium text-stone-600">
                    {col.label}
                    <input
                      type="number"
                      min="0"
                      value={valoresStock[col.key]}
                      onChange={(e) =>
                        setValoresStock((prev) => ({
                          ...prev,
                          [col.key]: Number(e.target.value || 0),
                        }))
                      }
                      className="border border-stone-300 rounded-lg px-3 py-2 text-sm text-stone-900"
                    />
                  </label>
                ))}
              </form>
            </section>

            <section className="bg-white rounded-xl border border-stone-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-stone-200">
                <h2 className="text-lg font-semibold">Histórico anual (año contra año)</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-stone-100 text-stone-600 uppercase text-xs">
                    <tr>
                      <th className="px-4 py-3">Año</th>
                      <th className="px-4 py-3">Establecimiento</th>
                      {COLS_STOCK.map((c) => (
                        <th key={c.key} className="px-4 py-3">
                          {c.label}
                        </th>
                      ))}
                      <th className="px-4 py-3">Total</th>
                      <th className="px-4 py-3">Var. vs ant.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200">
                    {stockAnual.length === 0 ? (
                      <tr>
                        <td colSpan={12} className="px-6 py-6 text-center text-stone-500">
                          Sin registros cargados (revisá la carga de `stockAnual` en `cargarDatos()`).
                        </td>
                      </tr>
                    ) : (
                      stockAnual.map((fila, idx) => {
                        const total = totalStockAnual(fila);
                        const prev = idx > 0 ? stockAnual[idx - 1] : null;
                        const totalPrev = prev ? totalStockAnual(prev) : null;
                        const diff = totalPrev !== null ? total - totalPrev : null;
                        return (
                          <tr key={fila.id} className="hover:bg-stone-50">
                            <td className="px-4 py-3 font-semibold">{fila.anio}</td>
                            <td className="px-4 py-3">{fila.establecimiento}</td>
                            {COLS_STOCK.map((c) => (
                              <td key={c.key} className="px-4 py-3">
                                {fila[c.key]}
                              </td>
                            ))}
                            <td className="px-4 py-3 font-bold text-emerald-800">{total}</td>
                            <td className="px-4 py-3 whitespace-nowrap font-medium">
                              {diff === null ? "—" : `${diff >= 0 ? "+" : ""}${diff}`}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}