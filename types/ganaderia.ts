export type CategoriaGanadera =
  | "Novillo"
  | "Novillito"
  | "Vaquillona"
  | "Vaquilla"
  | "Vaca"
  | "Toro"
  | "Torito"
  | "CUT"
  | "Ternero Macho"
  | "Ternera Hembra";

export type TipoSanidad =
  | "Vacunación"
  | "Desparasitación"
  | "Baño / Garrapaticida"
  | "Curación / Manga"
  | "Tacto / Reproductivo"
  | "Suplementación";

export type RubroAgenda =
  | "Sanidad"
  | "Movimiento"
  | "Pesaje"
  | "Manga"
  | "Alambrado / Aguada"
  | "Maquinaria"
  | "Otro";

export type EstadoTrabajo = "Pendiente" | "Hecho";
export type TipoOperacionHacienda = "Compra" | "Venta" | "Mortandad";

export type ColStockKey =
  | "vaca"
  | "toro"
  | "torito"
  | "novillo"
  | "novillito"
  | "vaquillona"
  | "ternera"
  | "ternero";

export interface Potrero {
  id: number;
  nombre: string;
  hectareas: number;
}

export interface Lote {
  id: number;
  potrero_id: number;
  nombre_lote: string;
  categoria: string;
  cabezas: number;
}

export interface Pesaje {
  id: number;
  potrero_id: number;
  fecha: string;
  peso_promedio_kg: number;
  cabezas_pesadas: number;
  observacion: string;
}

export interface Movimiento {
  id: number;
  origen_id: number;
  destino_id: number;
  fecha: string;
  cabezas: number;
  motivo: string;
  observacion: string;
}

export interface Sanidad {
  id: number;
  potrero_id: number;
  lote_id: number | null;
  fecha: string;
  tipo: string;
  producto: string;
  cabezas_tratadas: number;
}

export interface TrabajoProgramado {
  id: number;
  fecha_programada: string;
  rubro: string;
  titulo: string;
  potrero_id: number | null;
  lote_id: number | null;
  cabezas: number | null;
  estado: EstadoTrabajo;
  observacion: string;
}

export interface OperacionHacienda {
  id: number;
  tipo: TipoOperacionHacienda;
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

export interface StockAnual {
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

export interface MoverLotePotreroArgs {
  p_lote_origen_id: number;
  p_destino_potrero_id: number;
  p_fecha: string;
  p_cabezas: number;
  p_motivo: string;
  p_observacion: string;
}

export interface RegistrarOperacionHaciendaArgs {
  p_tipo: TipoOperacionHacienda;
  p_fecha: string;
  p_potrero_id: number;
  p_lote_id: number | null;
  p_categoria: string;
  p_nombre_lote: string;
  p_cabezas: number;
  p_peso_prom_kg: number | null;
  p_importe_total: number;
  p_contraparte: string;
  p_observacion: string;
}

export interface ResumenPotreroEVHa {
  potrero_id: number;
  total_cabezas: number;
  total_ev: number;
  hectareas: number;
  ev_por_ha: number;
}

export interface ResumenCargaEVHa {
  total_cabezas: number;
  total_ev: number;
  total_hectareas: number;
  carga_promedio_ev_ha: number;
}

export interface ResumenOperacionesHacienda {
  total_ventas: number;
  total_compras: number;
  margen_bruto: number;
  total_mortandad_cabezas: number;
}

export interface ComparacionStockAnual {
  actual: StockAnual;
  anterior: StockAnual | null;
  total_actual: number;
  total_anterior: number | null;
  diferencia_cabezas: number | null;
}

export type CategoriaTacto = "CON CRIA" | "SECA" | "VAQUILLA";

export interface TactoRegistroInput {
  anio: number;
  potrero_id: number | null;
  potrero_nombre: string;
  categoria: CategoriaTacto;
  pren_cabeza: number;
  pren_cuerpo: number;
  vacias: number;
  descarte: number;
  cut: number;
}

export interface TactoRegistro extends TactoRegistroInput {
  id: string;
  created_at: string;
}

export interface TactoResumenFila extends TactoRegistro {
  pren_total: number;
  total_vientres: number;
  pct_pren_cabeza: number;
  pct_pren_cuerpo: number;
  pct_pren_total: number;
}
