"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

interface Potrero {
  id: number;
  nombre: string;
  hectareas: number;
  lote: string;
  cabezas: number;
  categoria: string;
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

export default function Home() {
  const [tab, setTab] = useState<"potreros" | "pesajes" | "movimientos">("potreros");

  const [potreros, setPotreros] = useState<Potrero[]>([]);
  const [pesajes, setPesajes] = useState<Pesaje[]>([]);
  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Formulario Potreros
  const [nombre, setNombre] = useState("");
  const [hectareas, setHectareas] = useState("");
  const [lote, setLote] = useState("");
  const [cabezas, setCabezas] = useState("");
  const [categoria, setCategoria] = useState("Novillos");

  // Formulario Pesajes
  const [potreroId, setPotreroId] = useState("");
  const [fecha, setFecha] = useState("");
  const [pesoPromedio, setPesoPromedio] = useState("");
  const [cabezasPesadas, setCabezasPesadas] = useState("");
  const [observacion, setObservacion] = useState("");

  // Formulario Movimientos
  const [origenId, setOrigenId] = useState("");
  const [destinoId, setDestinoId] = useState("");
  const [fechaMov, setFechaMov] = useState("");
  const [cabezasMov, setCabezasMov] = useState("");
  const [motivoMov, setMotivoMov] = useState("Rotación");
  const [obsMov, setObsMov] = useState("");
  const [guardandoMov, setGuardandoMov] = useState(false);

  async function cargarDatos() {
    setCargando(true);
    setErrorMsg(null);

    const [resPotreros, resPesajes, resMovimientos] = await Promise.all([
      supabase
        .from("potreros")
        .select("id, nombre, hectareas, lote, cabezas, categoria")
        .order("id", { ascending: false }),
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
    ]);

    if (resPotreros.error) {
      setErrorMsg(`Error al leer potreros: ${resPotreros.error.message}`);
    } else {
      const lista = resPotreros.data ?? [];
      setPotreros(lista);
      if (!potreroId && lista.length > 0) {
        setPotreroId(String(lista[0].id));
      }
      if (!origenId && lista.length > 0) {
        setOrigenId(String(lista[0].id));
      }
      if (!destinoId && lista.length > 1) {
        setDestinoId(String(lista[1].id));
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

    setCargando(false);
  }

  useEffect(() => {
    const hoy = new Date().toISOString().split("T")[0];
    setFecha((prev) => prev || hoy);
    setFechaMov((prev) => prev || hoy);
    cargarDatos();
  }, []);

  const totalCabezas = potreros.reduce((acc, p) => acc + Number(p.cabezas), 0);
  const totalHectareas = potreros.reduce((acc, p) => acc + Number(p.hectareas), 0);
  const cargaPromedio = totalHectareas > 0 ? (totalCabezas / totalHectareas).toFixed(2) : "0.00";

  async function agregarPotrero(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (!nombre.trim() || !hectareas || !cabezas) return;

    const { error } = await supabase.from("potreros").insert({
      nombre: nombre.trim(),
      hectareas: Number(hectareas),
      lote: lote.trim() || "Sin asignar",
      cabezas: Number(cabezas),
      categoria,
    });

    if (error) {
      setErrorMsg(`Error al guardar potrero: ${error.message}`);
      return;
    }

    setNombre("");
    setHectareas("");
    setLote("");
    setCabezas("");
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
    if (!origenId || !destinoId || !fechaMov || !cabezasMov) return;

    if (origenId === destinoId) {
      setErrorMsg("El potrero de origen y el de destino tienen que ser distintos.");
      return;
    }

    setGuardandoMov(true);
    const { error } = await supabase.rpc("registrar_movimiento_potrero", {
      p_origen_id: Number(origenId),
      p_destino_id: Number(destinoId),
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

  function nombrePotrero(id: number): string {
    const p = potreros.find((item) => item.id === id);
    return p ? `${p.nombre} (${p.lote})` : `Potrero #${id}`;
  }

  const potreroOrigenActual = potreros.find((p) => String(p.id) === origenId);

  return (
    <main className="min-h-screen bg-stone-50 text-stone-900 p-6 md:p-10">
      <div className="max-w-5xl mx-auto space-y-6">
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 border-b border-stone-200 pb-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-emerald-900">
              Gestión Ganadera
            </h1>
            <p className="text-sm text-stone-600">
              Potreros, ADPV y movimientos de hacienda con actualización automática de stock
            </p>
          </div>
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 w-fit">
            MVP v0.4 · Supabase
          </span>
        </header>

        {/* Pestañas */}
        <nav className="flex flex-wrap gap-2 border-b border-stone-200">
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
                <p className="text-3xl font-bold text-emerald-700 mt-1">{cargaPromedio} cab/ha</p>
              </div>
            </section>

            <section className="bg-white rounded-xl border border-stone-200 p-6 shadow-sm">
              <h2 className="text-lg font-semibold mb-4">Cargar nuevo potrero / lote</h2>
              <form onSubmit={agregarPotrero} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-7 gap-3">
                <input
                  type="text"
                  placeholder="Nombre potrero"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  className="border border-stone-300 rounded-lg px-3 py-2 text-sm md:col-span-2"
                  required
                />
                <input
                  type="number"
                  placeholder="Hectáreas"
                  min="1"
                  step="any"
                  value={hectareas}
                  onChange={(e) => setHectareas(e.target.value)}
                  className="border border-stone-300 rounded-lg px-3 py-2 text-sm"
                  required
                />
                <input
                  type="text"
                  placeholder="Lote / Tropa"
                  value={lote}
                  onChange={(e) => setLote(e.target.value)}
                  className="border border-stone-300 rounded-lg px-3 py-2 text-sm"
                />
                <select
                  value={categoria}
                  onChange={(e) => setCategoria(e.target.value)}
                  className="border border-stone-300 rounded-lg px-3 py-2 text-sm bg-white"
                >
                  <option value="Terneros">Terneros</option>
                  <option value="Novillos">Novillos</option>
                  <option value="Vaquillonas">Vaquillonas</option>
                  <option value="Vacas con cría">Vacas con cría</option>
                  <option value="Toros">Toros</option>
                </select>
                <input
                  type="number"
                  placeholder="Cabezas"
                  min="0"
                  value={cabezas}
                  onChange={(e) => setCabezas(e.target.value)}
                  className="border border-stone-300 rounded-lg px-3 py-2 text-sm"
                  required
                />
                <button
                  type="submit"
                  className="bg-emerald-700 hover:bg-emerald-800 text-white font-medium text-sm rounded-lg px-4 py-2 transition"
                >
                  Agregar
                </button>
              </form>
            </section>

            <section className="bg-white rounded-xl border border-stone-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-stone-200">
                <h2 className="text-lg font-semibold">Potreros activos</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-stone-100 text-stone-600 uppercase text-xs">
                    <tr>
                      <th className="px-6 py-3">Potrero</th>
                      <th className="px-6 py-3">Hectáreas</th>
                      <th className="px-6 py-3">Lote / Tropa</th>
                      <th className="px-6 py-3">Categoría</th>
                      <th className="px-6 py-3">Cabezas</th>
                      <th className="px-6 py-3">Carga (cab/ha)</th>
                      <th className="px-6 py-3 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200">
                    {cargando ? (
                      <tr>
                        <td colSpan={7} className="px-6 py-6 text-center text-stone-500">
                          Cargando desde Supabase...
                        </td>
                      </tr>
                    ) : potreros.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-6 py-6 text-center text-stone-500">
                          Todavía no hay potreros cargados. Agrega el primero arriba.
                        </td>
                      </tr>
                    ) : (
                      potreros.map((p) => {
                        const carga = p.hectareas > 0 ? (Number(p.cabezas) / Number(p.hectareas)).toFixed(2) : "0.00";
                        return (
                          <tr key={p.id} className="hover:bg-stone-50">
                            <td className="px-6 py-3 font-medium">{p.nombre}</td>
                            <td className="px-6 py-3">{p.hectareas} ha</td>
                            <td className="px-6 py-3">{p.lote}</td>
                            <td className="px-6 py-3">{p.categoria}</td>
                            <td className="px-6 py-3 font-semibold">{p.cabezas}</td>
                            <td className="px-6 py-3 text-emerald-700 font-medium">{carga}</td>
                            <td className="px-6 py-3 text-right">
                              <button
                                onClick={() => eliminarPotrero(p.id)}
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

        {tab === "pesajes" && (
          <div className="space-y-6">
            <section className="bg-white rounded-xl border border-stone-200 p-6 shadow-sm">
              <h2 className="text-lg font-semibold mb-4">Registrar nuevo pesaje</h2>
              {potreros.length === 0 ? (
                <p className="text-sm text-stone-600">
                  Primero carga al menos un potrero en la pestaña anterior para poder registrar pesajes.
                </p>
              ) : (
                <form onSubmit={agregarPesaje} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-3">
                  <select
                    value={potreroId}
                    onChange={(e) => setPotreroId(e.target.value)}
                    className="border border-stone-300 rounded-lg px-3 py-2 text-sm bg-white md:col-span-2"
                    required
                  >
                    {potreros.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombre} ({p.lote})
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
                    placeholder="Observación (opcional: destete, ingreso a verdeos, balanza...)"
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
                      <th className="px-6 py-3">Potrero / Lote</th>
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
                          Todavía no hay pesajes registrados. Carga dos en distintas fechas para ver el ADPV.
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
                <h2 className="text-lg font-semibold">Registrar movimiento entre potreros</h2>
                {potreroOrigenActual && (
                  <span className="text-xs font-medium bg-stone-100 text-stone-700 px-3 py-1 rounded-full w-fit">
                    Stock en origen: {potreroOrigenActual.cabezas} cabezas
                  </span>
                )}
              </div>

              {potreros.length < 2 ? (
                <p className="text-sm text-stone-600">
                  Necesitas al menos 2 potreros cargados para registrar un movimiento.
                </p>
              ) : (
                <form onSubmit={registrarMovimiento} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-3">
                  <select
                    value={origenId}
                    onChange={(e) => setOrigenId(e.target.value)}
                    className="border border-stone-300 rounded-lg px-3 py-2 text-sm bg-white md:col-span-2"
                    required
                  >
                    <option value="" disabled>Origen...</option>
                    {potreros.map((p) => (
                      <option key={p.id} value={p.id}>
                        Origen: {p.nombre} ({p.cabezas} cab)
                      </option>
                    ))}
                  </select>
                  <select
                    value={destinoId}
                    onChange={(e) => setDestinoId(e.target.value)}
                    className="border border-stone-300 rounded-lg px-3 py-2 text-sm bg-white md:col-span-2"
                    required
                  >
                    <option value="" disabled>Destino...</option>
                    {potreros.map((p) => (
                      <option key={p.id} value={p.id}>
                        Destino: {p.nombre} ({p.cabezas} cab)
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
                    max={potreroOrigenActual?.cabezas}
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
                    {guardandoMov ? "Moviendo..." : "Mover tropa"}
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
                      <th className="px-6 py-3">Obs.</th>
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
      </div>
    </main>
  );
}