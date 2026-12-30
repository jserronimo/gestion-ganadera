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

export default function Home() {
  const [potreros, setPotreros] = useState<Potrero[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [nombre, setNombre] = useState("");
  const [hectareas, setHectareas] = useState("");
  const [lote, setLote] = useState("");
  const [cabezas, setCabezas] = useState("");
  const [categoria, setCategoria] = useState("Novillos");

  async function cargarPotreros() {
    setCargando(true);
    setErrorMsg(null);
    const { data, error } = await supabase
      .from("potreros")
      .select("id, nombre, hectareas, lote, cabezas, categoria")
      .order("id", { ascending: false });

    if (error) {
      setErrorMsg(`Error al leer Supabase: ${error.message}`);
    } else {
      setPotreros(data ?? []);
    }
    setCargando(false);
  }

  useEffect(() => {
    cargarPotreros();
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
      setErrorMsg(`Error al guardar: ${error.message}`);
      return;
    }

    setNombre("");
    setHectareas("");
    setLote("");
    setCabezas("");
    await cargarPotreros();
  }

  async function eliminarPotrero(id: number) {
    setErrorMsg(null);
    const { error } = await supabase.from("potreros").delete().eq("id", id);
    if (error) {
      setErrorMsg(`Error al quitar: ${error.message}`);
      return;
    }
    await cargarPotreros();
  }

  return (
    <main className="min-h-screen bg-stone-50 text-stone-900 p-6 md:p-10">
      <div className="max-w-5xl mx-auto space-y-8">
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 border-b border-stone-200 pb-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-emerald-900">
              Gestión Ganadera
            </h1>
            <p className="text-sm text-stone-600">
              Panel de potreros y existencias conectado a Supabase
            </p>
          </div>
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 w-fit">
            MVP v0.2 · Persistido en la nube
          </span>
        </header>

        {errorMsg && (
          <div className="bg-red-50 border border-red-200 text-red-800 text-sm rounded-xl p-4">
            {errorMsg}
          </div>
        )}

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
    </main>
  );
}