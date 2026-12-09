// Modelo de datos de SSS. Todo lo que se guarda (en local o en Supabase) tiene esta forma.

/** nota = conocimiento e ideas largas · diario = una entrada de journaling por día · idea = captura rápida */
export type NoteKind = 'nota' | 'diario' | 'idea';

export interface Note {
  id: string;
  kind: NoteKind;
  title: string;
  /** Contenido del editor en HTML (lo que produce TipTap). Se exporta a Markdown cuando hace falta. */
  html: string;
  tags: string[];
  /** Carpeta de origen (p. ej. la ruta del vault de Obsidian). Vacía = raíz. */
  folder: string;
  /** Ámbitos o subámbitos del skill tree con los que se relaciona. */
  areaIds: string[];
  /** Solo en el diario: el día de la entrada (YYYY-MM-DD). */
  day?: string;
  createdAt: number;
  updatedAt: number;
}

/** Un nodo del skill tree: un ámbito (parentId null) o un subámbito. */
export interface Area {
  id: string;
  name: string;
  parentId: string | null;
  /** Posición entre hermanos: 0 = más importante. */
  order: number;
  description?: string;
}

export interface Data {
  notes: Note[];
  areas: Area[];
}
