"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import type {
  CategoriaTacto,
  Potrero,
  TactoRegistro,
  TactoRegistroInput,
  TactoResumenFila,
} from "@/types/ganaderia";

const CATEGORIAS_TACTO: CategoriaTacto[] = ["CON CRIA", "SECA", "VAQUILLA"];

interface TactoFormulario {
  anio: string;
  potrero_id: string;
  potrero_nombre: string;
  categoria: CategoriaTacto;
  pren_cabeza: string;
  pren_cuerpo: string;
  vacias: string;
  descarte: string;
  cut: string;
}

interface TotalesTacto {
  total_vientres: number;
  pren_total: number;
  vacias: number;
  descarte: number;
  cut: number;
  pct_pren_cabeza: number;
  pct_pren_cuerpo: number;
  pct_pren_total: number;
}

function formularioVacio(): TactoFormulario {
  return {
    anio: "",
    potrero_id: "",
    potrero_nombre: "",
    categoria: "CON CRIA",
    pren_cabeza: "",
    pren_cuerpo: "",
    vacias: "",
    descarte: "",
    cut: "",
  };
}

function calcularResumen(registro: TactoRegistro): TactoResumenFila {
  const pren_total = registro.pren_cabeza + registro.pren_cuerpo;
  const total_vientres = pren_total + registro.vacias;

  return {
    ...registro,
    pren_total,
    total_vientres,
    pct_pren_cabeza: pren_total > 0 ? (registro.pren_cabeza / pren_total) * 100 : 0,
    pct_pren_cuerpo: pren_total > 0 ? (registro.pren_cuerpo / pren_total) * 100 : 0,
    pct_pren_total: total_vientres > 0 ? (pren_total / total_vientres) * 100 : 0,
  };
}

function numeroVisible(valor: number): string {
  return String(Math.round(valor));
}

function porcentajeVisible(valor: number): string {
  return `${Math.round(valor)}%`;
}

function clavePotrero(registro: Pick<TactoRegistro, "potrero_id" | "potrero_nombre">): string {
  return registro.potrero_id === null
    ? `historico:${registro.potrero_nombre}`
    : `id:${registro.potrero_id}`;
}

function validarEntero(
  valor: string,
  etiqueta: string,
  permitirVacio = false
): { valor: number | null; error: string | null } {
  if (valor.trim() === "" && permitirVacio) return { valor: 0, error: null };
  if (!/^\d+$/.test(valor.trim())) {
    return { valor: null, error: `${etiqueta} debe ser un número entero no negativo.` };
  }

  const numero = Number(valor);
  if (!Number.isSafeInteger(numero)) {
    return { valor: null, error: `${etiqueta} está fuera del rango permitido.` };
  }
  return { valor: numero, error: null };
}

async function consultarDatosTacto() {
  const [respuestaRegistros, respuestaPotreros] = await Promise.all([
    supabase
      .from("tacto_registros")
      .select(
        "id, anio, potrero_id, potrero_nombre, categoria, pren_cabeza, pren_cuerpo, vacias, descarte, cut, created_at"
      )
      .order("anio", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase.from("potreros").select("id, nombre, hectareas").order("nombre"),
  ]);
  return { respuestaRegistros, respuestaPotreros };
}

function crearInput(formulario: TactoFormulario): {
  input: TactoRegistroInput | null;
  error: string | null;
} {
  const anio = validarEntero(formulario.anio, "El año");
  const prenCabeza = validarEntero(formulario.pren_cabeza, "Preñadas cabeza");
  const prenCuerpo = validarEntero(formulario.pren_cuerpo, "Preñadas cuerpo");
  const vacias = validarEntero(formulario.vacias, "Vacías");
  const descarte = validarEntero(formulario.descarte, "Descarte", true);
  const cut = validarEntero(formulario.cut, "CUT", true);
  const validaciones = [anio, prenCabeza, prenCuerpo, vacias, descarte, cut];
  const error = validaciones.find((resultado) => resultado.error)?.error;

  if (error) return { input: null, error };
  if (!anio.valor || anio.valor < 1) {
    return { input: null, error: "El año debe ser mayor que cero." };
  }
  if (!formulario.potrero_nombre.trim()) {
    return { input: null, error: "Ingresá el nombre del potrero." };
  }

  return {
    input: {
      anio: anio.valor,
      potrero_id: formulario.potrero_id ? Number(formulario.potrero_id) : null,
      potrero_nombre: formulario.potrero_nombre.trim(),
      categoria: formulario.categoria,
      pren_cabeza: prenCabeza.valor ?? 0,
      pren_cuerpo: prenCuerpo.valor ?? 0,
      vacias: vacias.valor ?? 0,
      descarte: descarte.valor ?? 0,
      cut: cut.valor ?? 0,
    },
    error: null,
  };
}

export default function TactoPage() {
  const [registros, setRegistros] = useState<TactoRegistro[]>([]);
  const [potreros, setPotreros] = useState<Potrero[]>([]);
  const [formulario, setFormulario] = useState<TactoFormulario>(formularioVacio);
  const [registroEditando, setRegistroEditando] = useState<string | null>(null);
  const [filtroAnio, setFiltroAnio] = useState("");
  const [filtroPotrero, setFiltroPotrero] = useState("");
  const [filtroCategoria, setFiltroCategoria] = useState("");
  const [cargando, setCargando] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [guardando, setGuardando] = useState(false);
  const [eliminando, setEliminando] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (registroEditando === null && formulario.anio === "") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- initialize the client-local year after hydration
      setFormulario((actual) =>
        actual.anio === "" && registroEditando === null
          ? { ...actual, anio: String(new Date().getFullYear()) }
          : actual
      );
    }
  }, [formulario.anio, registroEditando]);

  useEffect(() => {
    let activo = true;
    void consultarDatosTacto()
      .then(({ respuestaRegistros, respuestaPotreros }) => {
        if (!activo) return;

        const errores = [
          respuestaRegistros.error
            ? `Error al cargar tactos: ${respuestaRegistros.error.message}`
            : null,
          respuestaPotreros.error
            ? `Error al cargar potreros: ${respuestaPotreros.error.message}`
            : null,
        ].filter((mensaje): mensaje is string => mensaje !== null);

        if (respuestaRegistros.data) {
          setRegistros(respuestaRegistros.data as TactoRegistro[]);
        }
        if (respuestaPotreros.data) {
          setPotreros(respuestaPotreros.data as Potrero[]);
        }
        if (errores.length > 0) setErrorMsg(errores.join(" "));
      })
      .catch((error: unknown) => {
        if (!activo) return;
        setErrorMsg(
          error instanceof Error
            ? `No se pudieron cargar los datos: ${error.message}`
            : "No se pudieron cargar los datos por un error inesperado."
        );
      })
      .finally(() => {
        if (activo) setCargando(false);
      });

    return () => {
      activo = false;
    };
  }, [refreshKey]);

  function actualizarFormulario<K extends keyof TactoFormulario>(
    campo: K,
    valor: TactoFormulario[K]
  ) {
    setFormulario((actual) => ({ ...actual, [campo]: valor }));
  }

  const formularioParaCalculo: TactoRegistro = {
    id: registroEditando ?? "",
    created_at: "",
    anio: Number(formulario.anio) || 0,
    potrero_id: formulario.potrero_id ? Number(formulario.potrero_id) : null,
    potrero_nombre: formulario.potrero_nombre,
    categoria: formulario.categoria,
    pren_cabeza: Number(formulario.pren_cabeza) || 0,
    pren_cuerpo: Number(formulario.pren_cuerpo) || 0,
    vacias: Number(formulario.vacias) || 0,
    descarte: Number(formulario.descarte) || 0,
    cut: Number(formulario.cut) || 0,
  };
  const vistaPrevia = calcularResumen(formularioParaCalculo);

  const filasFiltradas = useMemo(
    () =>
      registros
        .filter((registro) => !filtroAnio || String(registro.anio) === filtroAnio)
        .filter((registro) => !filtroPotrero || clavePotrero(registro) === filtroPotrero)
        .filter((registro) => !filtroCategoria || registro.categoria === filtroCategoria)
        .map(calcularResumen),
    [registros, filtroAnio, filtroPotrero, filtroCategoria]
  );

  const totales: TotalesTacto = useMemo(() => {
    const suma = filasFiltradas.reduce(
      (acumulado, fila) => ({
        total_vientres: acumulado.total_vientres + fila.total_vientres,
        pren_total: acumulado.pren_total + fila.pren_total,
        pren_cabeza: acumulado.pren_cabeza + fila.pren_cabeza,
        pren_cuerpo: acumulado.pren_cuerpo + fila.pren_cuerpo,
        vacias: acumulado.vacias + fila.vacias,
        descarte: acumulado.descarte + fila.descarte,
        cut: acumulado.cut + fila.cut,
      }),
      {
        total_vientres: 0,
        pren_total: 0,
        pren_cabeza: 0,
        pren_cuerpo: 0,
        vacias: 0,
        descarte: 0,
        cut: 0,
      }
    );

    return {
      total_vientres: suma.total_vientres,
      pren_total: suma.pren_total,
      vacias: suma.vacias,
      descarte: suma.descarte,
      cut: suma.cut,
      pct_pren_cabeza: suma.pren_total > 0 ? (suma.pren_cabeza / suma.pren_total) * 100 : 0,
      pct_pren_cuerpo: suma.pren_total > 0 ? (suma.pren_cuerpo / suma.pren_total) * 100 : 0,
      pct_pren_total:
        suma.total_vientres > 0 ? (suma.pren_total / suma.total_vientres) * 100 : 0,
    };
  }, [filasFiltradas]);

  const opcionesPotrero = useMemo(() => {
    const opciones = new Map<string, string>();
    for (const registro of registros) {
      opciones.set(clavePotrero(registro), registro.potrero_nombre);
    }
    for (const potrero of potreros) {
      const clave = `id:${potrero.id}`;
      if (!opciones.has(clave)) opciones.set(clave, potrero.nombre);
    }
    return [...opciones.entries()].sort((a, b) => a[1].localeCompare(b[1], "es"));
  }, [registros, potreros]);

  function editarRegistro(registro: TactoRegistro) {
    setRegistroEditando(registro.id);
    setFormulario({
      anio: String(registro.anio),
      potrero_id: registro.potrero_id === null ? "" : String(registro.potrero_id),
      potrero_nombre: registro.potrero_nombre,
      categoria: registro.categoria,
      pren_cabeza: String(registro.pren_cabeza),
      pren_cuerpo: String(registro.pren_cuerpo),
      vacias: String(registro.vacias),
      descarte: String(registro.descarte),
      cut: String(registro.cut),
    });
    setErrorMsg(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelarEdicion() {
    setRegistroEditando(null);
    setFormulario(formularioVacio());
    setErrorMsg(null);
  }

  async function guardarRegistro(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErrorMsg(null);
    const { input, error } = crearInput(formulario);
    if (error || !input) {
      setErrorMsg(error ?? "Revisá los valores ingresados.");
      return;
    }

    setGuardando(true);
    try {
      const respuesta = registroEditando
        ? await supabase
            .from("tacto_registros")
            .update(input)
            .eq("id", registroEditando)
            .select("id")
            .single()
        : await supabase.from("tacto_registros").insert(input).select("id").single();

      if (respuesta.error) {
        setErrorMsg(`No se pudo guardar el registro de tacto: ${respuesta.error.message}`);
        return;
      }

      setRegistroEditando(null);
      setFormulario(formularioVacio());
      setRefreshKey((actual) => actual + 1);
    } catch (error) {
      setErrorMsg(
        error instanceof Error
          ? `No se pudo guardar el registro de tacto: ${error.message}`
          : "No se pudo guardar el registro de tacto por un error inesperado."
      );
    } finally {
      setGuardando(false);
    }
  }

  async function eliminarRegistro(registro: TactoRegistro) {
    if (!window.confirm(`¿Eliminar el tacto de ${registro.potrero_nombre} (${registro.anio})?`)) {
      return;
    }

    setErrorMsg(null);
    setEliminando(registro.id);
    try {
      const { error } = await supabase
        .from("tacto_registros")
        .delete()
        .eq("id", registro.id)
        .select("id")
        .single();
      if (error) {
        setErrorMsg(`No se pudo eliminar el registro de tacto: ${error.message}`);
        return;
      }

      if (registroEditando === registro.id) cancelarEdicion();
      setRefreshKey((actual) => actual + 1);
    } catch (error) {
      setErrorMsg(
        error instanceof Error
          ? `No se pudo eliminar el registro de tacto: ${error.message}`
          : "No se pudo eliminar el registro de tacto por un error inesperado."
      );
    } finally {
      setEliminando(null);
    }
  }

  const aniosDisponibles = [...new Set(registros.map((registro) => registro.anio))].sort(
    (a, b) => b - a
  );
  const potreroEditadoAusente =
    formulario.potrero_id !== "" &&
    !potreros.some((potrero) => String(potrero.id) === formulario.potrero_id);

  return (
    <main className="min-h-screen bg-stone-50 p-6 text-stone-900 md:p-10">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-col gap-3 border-b border-stone-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-emerald-900">Tacto</h1>
            <p className="mt-1 text-sm text-stone-600">
              Registro y seguimiento de resultados reproductivos por año, potrero y categoría.
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex w-fit items-center rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 transition hover:bg-stone-100"
          >
            Volver a Gestión Ganadera
          </Link>
        </header>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            {errorMsg}
          </div>
        )}

        <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold">
            {registroEditando ? "Editar registro de tacto" : "Nuevo registro de tacto"}
          </h2>
          <form onSubmit={guardarRegistro} className="space-y-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="flex flex-col gap-1 text-sm font-medium text-stone-700">
                Año
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={formulario.anio}
                  onChange={(evento) => actualizarFormulario("anio", evento.target.value)}
                  className="rounded-lg border border-stone-300 px-3 py-2 font-normal"
                />
              </label>

              <label className="flex flex-col gap-1 text-sm font-medium text-stone-700">
                Potrero actual (ID)
                <select
                  value={formulario.potrero_id}
                  onChange={(evento) => {
                    const id = evento.target.value;
                    actualizarFormulario("potrero_id", id);
                    const potrero = potreros.find((item) => String(item.id) === id);
                    if (potrero) actualizarFormulario("potrero_nombre", potrero.nombre);
                  }}
                  className="rounded-lg border border-stone-300 bg-white px-3 py-2 font-normal"
                >
                  <option value="">Histórico / sin potrero vinculado</option>
                  {potreroEditadoAusente && (
                    <option value={formulario.potrero_id}>
                      ID {formulario.potrero_id} (no disponible actualmente)
                    </option>
                  )}
                  {potreros.map((potrero) => (
                    <option key={potrero.id} value={potrero.id}>
                      {potrero.nombre} (ID {potrero.id})
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-sm font-medium text-stone-700">
                Nombre del potrero / histórico
                <input
                  type="text"
                  required
                  maxLength={150}
                  value={formulario.potrero_nombre}
                  onChange={(evento) =>
                    actualizarFormulario("potrero_nombre", evento.target.value)
                  }
                  placeholder="Nombre del potrero al momento del tacto"
                  className="rounded-lg border border-stone-300 px-3 py-2 font-normal"
                />
              </label>

              <label className="flex flex-col gap-1 text-sm font-medium text-stone-700">
                Categoría
                <select
                  value={formulario.categoria}
                  onChange={(evento) =>
                    actualizarFormulario("categoria", evento.target.value as CategoriaTacto)
                  }
                  className="rounded-lg border border-stone-300 bg-white px-3 py-2 font-normal"
                >
                  {CATEGORIAS_TACTO.map((categoria) => (
                    <option key={categoria} value={categoria}>
                      {categoria}
                    </option>
                  ))}
                </select>
              </label>

              {(
                [
                  ["pren_cabeza", "Preñadas cabeza"],
                  ["pren_cuerpo", "Preñadas cuerpo"],
                  ["vacias", "Vacías"],
                  ["descarte", "Descarte"],
                  ["cut", "CUT"],
                ] as const
              ).map(([campo, etiqueta]) => {
                const opcional = campo === "descarte" || campo === "cut";
                return (
                  <label
                    key={campo}
                    className="flex flex-col gap-1 text-sm font-medium text-stone-700"
                  >
                    {etiqueta}
                    <input
                      type="number"
                      min="0"
                      step="1"
                      required={!opcional}
                      value={formulario[campo]}
                      onChange={(evento) => actualizarFormulario(campo, evento.target.value)}
                      placeholder={opcional ? "0" : undefined}
                      className="rounded-lg border border-stone-300 px-3 py-2 font-normal"
                    />
                  </label>
                );
              })}
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <h3 className="mb-3 text-sm font-semibold text-emerald-900">Vista previa calculada</h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                <div>
                  <p className="text-xs text-stone-600">Preñ Total</p>
                  <p className="text-xl font-bold text-emerald-900">
                    {numeroVisible(vistaPrevia.pren_total)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-stone-600">Total vientres</p>
                  <p className="text-xl font-bold text-emerald-900">
                    {numeroVisible(vistaPrevia.total_vientres)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-stone-600">% P CZA</p>
                  <p className="text-xl font-bold text-emerald-900">
                    {porcentajeVisible(vistaPrevia.pct_pren_cabeza)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-stone-600">% P CPO</p>
                  <p className="text-xl font-bold text-emerald-900">
                    {porcentajeVisible(vistaPrevia.pct_pren_cuerpo)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-stone-600">% P Total</p>
                  <p className="text-xl font-bold text-emerald-900">
                    {porcentajeVisible(vistaPrevia.pct_pren_total)}
                  </p>
                </div>
              </div>
              <p className="mt-3 text-xs text-stone-600">
                Descarte y CUT se registran por separado y no se suman al total de vientres.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={guardando}
                className="rounded-lg bg-emerald-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {guardando ? "Guardando..." : registroEditando ? "Guardar cambios" : "Guardar tacto"}
              </button>
              {registroEditando && (
                <button
                  type="button"
                  onClick={cancelarEdicion}
                  disabled={guardando}
                  className="rounded-lg border border-stone-300 bg-white px-5 py-2 text-sm font-medium text-stone-700 transition hover:bg-stone-100"
                >
                  Cancelar edición
                </button>
              )}
            </div>
          </form>
        </section>

        <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold">Filtros</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1 text-sm font-medium text-stone-700">
              Año
              <select
                value={filtroAnio}
                onChange={(evento) => setFiltroAnio(evento.target.value)}
                className="rounded-lg border border-stone-300 bg-white px-3 py-2 font-normal"
              >
                <option value="">Todos los años</option>
                {aniosDisponibles.map((anio) => (
                  <option key={anio} value={anio}>
                    {anio}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-stone-700">
              Potrero
              <select
                value={filtroPotrero}
                onChange={(evento) => setFiltroPotrero(evento.target.value)}
                className="rounded-lg border border-stone-300 bg-white px-3 py-2 font-normal"
              >
                <option value="">Todos los potreros</option>
                {opcionesPotrero.map(([clave, nombre]) => (
                  <option key={clave} value={clave}>
                    {nombre}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-stone-700">
              Categoría
              <select
                value={filtroCategoria}
                onChange={(evento) => setFiltroCategoria(evento.target.value)}
                className="rounded-lg border border-stone-300 bg-white px-3 py-2 font-normal"
              >
                <option value="">Todas las categorías</option>
                {CATEGORIAS_TACTO.map((categoria) => (
                  <option key={categoria} value={categoria}>
                    {categoria}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {[
            ["Total vientres", numeroVisible(totales.total_vientres)],
            ["Preñ Total", numeroVisible(totales.pren_total)],
            ["Vacías", numeroVisible(totales.vacias)],
            ["Descarte", numeroVisible(totales.descarte)],
            ["CUT", numeroVisible(totales.cut)],
            ["% P CZA ponderado", porcentajeVisible(totales.pct_pren_cabeza)],
            ["% P CPO ponderado", porcentajeVisible(totales.pct_pren_cuerpo)],
            ["% P Total ponderado", porcentajeVisible(totales.pct_pren_total)],
          ].map(([etiqueta, valor]) => (
            <div
              key={etiqueta}
              className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm"
            >
              <p className="text-xs font-medium uppercase text-stone-500">{etiqueta}</p>
              <p className="mt-1 text-2xl font-bold text-emerald-800">{valor}</p>
            </div>
          ))}
        </section>

        <section className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
          <div className="border-b border-stone-200 px-5 py-4">
            <h2 className="text-lg font-semibold">Resultados de tacto</h2>
            <p className="text-sm text-stone-500">{filasFiltradas.length} registros en el filtro actual</p>
          </div>
          {cargando ? (
            <p className="p-6 text-sm text-stone-600" role="status">
              Cargando registros de tacto...
            </p>
          ) : filasFiltradas.length === 0 ? (
            <p className="p-6 text-sm text-stone-600">No hay registros para los filtros elegidos.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-[1450px] w-full text-left text-sm">
                <thead className="bg-stone-100 text-xs uppercase text-stone-600">
                  <tr>
                    {[
                      "Año",
                      "Potrero",
                      "Categoría",
                      "Preñ CZA",
                      "% P CZA",
                      "Preñ CPO",
                      "% P CPO",
                      "Vacías",
                      "Preñ Total",
                      "Total vientres",
                      "% P Total",
                      "Descarte",
                      "CUT",
                      "Acciones",
                    ].map((columna) => (
                      <th key={columna} className="px-3 py-3">
                        {columna}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200">
                  {filasFiltradas.map((fila) => (
                    <tr key={fila.id} className="hover:bg-stone-50">
                      <td className="px-3 py-3">{fila.anio}</td>
                      <td className="px-3 py-3">{fila.potrero_nombre}</td>
                      <td className="px-3 py-3">{fila.categoria}</td>
                      <td className="px-3 py-3">{numeroVisible(fila.pren_cabeza)}</td>
                      <td className="px-3 py-3">{porcentajeVisible(fila.pct_pren_cabeza)}</td>
                      <td className="px-3 py-3">{numeroVisible(fila.pren_cuerpo)}</td>
                      <td className="px-3 py-3">{porcentajeVisible(fila.pct_pren_cuerpo)}</td>
                      <td className="px-3 py-3">{numeroVisible(fila.vacias)}</td>
                      <td className="px-3 py-3 font-semibold">{numeroVisible(fila.pren_total)}</td>
                      <td className="px-3 py-3 font-semibold">
                        {numeroVisible(fila.total_vientres)}
                      </td>
                      <td className="px-3 py-3">{porcentajeVisible(fila.pct_pren_total)}</td>
                      <td className="px-3 py-3">{numeroVisible(fila.descarte)}</td>
                      <td className="px-3 py-3">{numeroVisible(fila.cut)}</td>
                      <td className="px-3 py-3">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => editarRegistro(fila)}
                            className="rounded-md border border-stone-300 px-2 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => void eliminarRegistro(fila)}
                            disabled={eliminando === fila.id}
                            className="rounded-md border border-red-200 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"
                          >
                            {eliminando === fila.id ? "Eliminando..." : "Eliminar"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-stone-300 bg-emerald-50 font-semibold text-stone-800">
                  <tr>
                    <td className="px-3 py-3" colSpan={3}>
                      Totales del filtro
                    </td>
                    <td className="px-3 py-3">{numeroVisible(filasFiltradas.reduce((s, f) => s + f.pren_cabeza, 0))}</td>
                    <td className="px-3 py-3">{porcentajeVisible(totales.pct_pren_cabeza)}</td>
                    <td className="px-3 py-3">{numeroVisible(filasFiltradas.reduce((s, f) => s + f.pren_cuerpo, 0))}</td>
                    <td className="px-3 py-3">{porcentajeVisible(totales.pct_pren_cuerpo)}</td>
                    <td className="px-3 py-3">{numeroVisible(totales.vacias)}</td>
                    <td className="px-3 py-3">{numeroVisible(totales.pren_total)}</td>
                    <td className="px-3 py-3">{numeroVisible(totales.total_vientres)}</td>
                    <td className="px-3 py-3">{porcentajeVisible(totales.pct_pren_total)}</td>
                    <td className="px-3 py-3">{numeroVisible(totales.descarte)}</td>
                    <td className="px-3 py-3">{numeroVisible(totales.cut)}</td>
                    <td className="px-3 py-3">—</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
