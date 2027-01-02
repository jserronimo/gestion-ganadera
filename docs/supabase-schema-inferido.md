# Esquema de Supabase inferido desde la aplicación

Este documento describe lo que la app necesita según sus consultas y escrituras actuales. No se encontró DDL, migraciones ni definiciones de funciones SQL en el repositorio, por lo que los tipos SQL, restricciones, claves foráneas, políticas RLS y firmas de retorno son inferencias, no una verificación del esquema desplegado.

## Tablas consultadas

Todas las tablas se leen desde `cargarDatos()` en `app/page.tsx`. Los tipos SQL sugeridos son aproximados: IDs y cantidades de cabezas parecen enteros; superficies, pesos y dinero admiten `numeric`; fechas se manejan como cadenas `YYYY-MM-DD`; etiquetas y observaciones como `text`.

| Tabla | Columnas usadas y tipo inferido | Uso / escrituras |
| --- | --- | --- |
| `potreros` | `id` entero; `nombre` texto; `hectareas` numérico. La inserción además envía `lote` texto, `categoria` texto y `cabezas` entero. | Lista ordenada por `id` descendente; crea y elimina potreros por `id`. Los tres campos adicionales de la inserción no se leen en la selección actual. |
| `lotes` | `id` entero; `potrero_id` entero (probable FK); `nombre_lote` texto; `categoria` texto; `cabezas` entero. | Lista ordenada por `id` ascendente; inserta y elimina por `id`. Es la base del stock operativo y del cálculo de EV. |
| `pesajes` | `id` entero; `potrero_id` entero; `fecha` fecha; `peso_promedio_kg` numérico; `cabezas_pesadas` entero; `observacion` texto. | Historial ordenado por fecha e `id` descendentes; inserta y elimina por `id`. |
| `movimientos_potreros` | `id` entero; `origen_id` y `destino_id` enteros (probables FKs a `potreros`); `fecha` fecha; `cabezas` entero; `motivo` y `observacion` texto. | Historial ordenado por fecha e `id` descendentes. La app no inserta directamente: delega el registro y el cambio de stock a `mover_lote_potrero`. |
| `sanidad` | `id` entero; `potrero_id` entero; `lote_id` entero nullable; `fecha` fecha; `tipo` y `producto` texto; `cabezas_tratadas` entero. | Historial por fecha e `id` descendentes; inserta y elimina por `id`. `lote_id = null` representa todo el potrero. |
| `trabajos_programados` | `id` entero; `fecha_programada` fecha; `rubro` y `titulo` texto; `potrero_id` y `lote_id` enteros nullable; `cabezas` entero nullable; `estado` texto (`Pendiente` / `Hecho`); `observacion` texto. | Lista por fecha ascendente e `id` descendente; crea, cambia `estado` y elimina por `id`. |
| `operaciones_hacienda` | `id` entero; `tipo` texto (`Compra` / `Venta` / `Mortandad`); `fecha` fecha; `potrero_id` entero; `lote_id` entero nullable; `categoria` y `nombre_lote` texto; `cabezas` entero; `peso_prom_kg` numérico nullable; `importe_total` numérico; `contraparte` y `observacion` texto. | Historial por fecha e `id` descendentes. La app registra mediante `registrar_operacion_hacienda`. |
| `stock_inicial_anual` | La app usa `select *`; el tipo local espera `id` entero, `anio` entero, `establecimiento` texto, ocho cantidades enteras (`vaca`, `toro`, `torito`, `novillo`, `novillito`, `vaquillona`, `ternera`, `ternero`) y `observacion` texto opcional. | Ordenada por `anio` ascendente. Hace `upsert` de año, establecimiento y las ocho cantidades con `onConflict: "anio,establecimiento"`, lo que presupone una restricción única sobre esas dos columnas. No se confirmó la estructura completa devuelta por `select *`. |

## RPC

### `mover_lote_potrero`

La app envía los siguientes argumentos con nombre:

| Parámetro | Tipo inferido |
| --- | --- |
| `p_lote_origen_id` | entero |
| `p_destino_potrero_id` | entero |
| `p_fecha` | fecha |
| `p_cabezas` | entero |
| `p_motivo` | texto |
| `p_observacion` | texto |

**Retorno:** la interfaz solo comprueba `error`; no consume `data`. El retorno requerido por el cliente es, por tanto, un éxito sin payload útil (compatible con `void`/`null`), pero el tipo SQL real no se puede inferir.

**Reglas que asume el front:** el origen se elige de un lote con stock positivo; el campo de cabezas tiene `min=1` y `max` igual al stock actualmente cargado, y el destino recibe las cabezas movidas junto con un registro visible en `movimientos_potreros`. Para un movimiento parcial, la implementación debe preservar categoría y nombre de lote en el lote del destino, sin permitir stock negativo. El selector de destino también permite elegir el potrero de origen. Las restricciones del formulario son solo del navegador y pueden quedar obsoletas o evitarse; la RPC debe volver a validar que la cantidad sea un entero positivo disponible, que origen y destino sean distintos y que el lote siga existiendo, y realizar el cambio de stock y el registro en una transacción.

### `registrar_operacion_hacienda`

Argumentos que envía la app:

| Parámetro | Tipo inferido |
| --- | --- |
| `p_tipo` | texto restringido a `Compra`, `Venta` o `Mortandad` |
| `p_fecha` | fecha |
| `p_potrero_id` | entero |
| `p_lote_id` | entero nullable; el front envía `null` para compras |
| `p_categoria` | texto |
| `p_nombre_lote` | texto |
| `p_cabezas` | entero |
| `p_peso_prom_kg` | numérico nullable |
| `p_importe_total` | numérico; el front usa `0` si no se informa |
| `p_contraparte` | texto |
| `p_observacion` | texto |

**Retorno:** igual que en la otra RPC, no se usa `data`; la firma de retorno concreta no está disponible.

**Reglas que asume el front:** una compra usa el potrero y categoría elegidos, y pasa `lote_id = null`; una venta o mortandad toma potrero, categoría y nombre del lote seleccionado. Se espera un registro en `operaciones_hacienda` y que el stock operativo se incremente para compra o se reduzca para venta/mortandad. El campo de cabezas tiene `min=1` (con paso entero predeterminado del navegador), pero no limita la cantidad al stock actual del lote; la RPC debe volver a validar cantidad, disponibilidad y relación entre lote y potrero, y persistir la operación y el cambio de stock atómicamente.

## Resúmenes derivados y riesgos

- **Stock operativo:** el stock se obtiene sumando `lotes.cabezas`; las operaciones y movimientos dependen de RPC para mantener esos lotes consistentes. El stock anual, en cambio, es una captura manual independiente y no se reconcilia con los lotes ni con el historial de operaciones.
- **Stock anual:** la variación se calcula contra la fila anterior de la lista ordenada por año. Como el conflicto único permite varias filas por año si pertenecen a establecimientos distintos, la comparación puede enfrentar establecimientos diferentes. También faltan categorías operativas en las columnas anuales, por ejemplo `Vaquilla` y `CUT`, y los nombres `Ternero Macho` / `Ternera Hembra` no se mapean explícitamente a las columnas `ternero` / `ternera`.
- **EV/ha:** se asignan factores fijos por categoría y las categorías no reconocidas reciben silenciosamente factor `1.0`. El resumen general divide las EV de todos los lotes entre las hectáreas de todos los potreros; en los resúmenes individuales se excluyen lotes con cabezas no positivas, pero el total general suma todos. Valores negativos, categorías mal escritas o lotes duplicados podrían distorsionar resultados. No se verifica el criterio zootécnico ni la vigencia de los factores.
- **ADPV:** se resta el peso promedio del pesaje anterior del mismo `potrero_id` y se divide por días. No se compara una identificación de lote/animales ni el número de cabezas pesadas; después de movimientos o cambios de tropa puede comparar poblaciones distintas. El resultado solo representa una ganancia individual si ambos pesajes corresponden a grupos comparables.
- **Integridad del esquema:** no hay evidencia en el repositorio de `CHECK` para cantidades/superficies/pesos, FKs, unicidad de `stock_inicial_anual (anio, establecimiento)`, permisos RLS ni atomicidad de RPC. Los formularios requieren algunos campos, pero esa validación no reemplaza restricciones del servidor. Además, el uso de `select *` acopla el stock anual a columnas no enumeradas.
- **Indicadores comerciales:** `margen_bruto` se calcula solo como ventas menos compras; no considera otros costos y no es una utilidad neta.

Los contratos TypeScript exportados para estas entidades y argumentos RPC están en `types/ganaderia.ts`. Antes de migrar o restringir el esquema, hay que contrastar estas inferencias con el esquema efectivo de Supabase.
