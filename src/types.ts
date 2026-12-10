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

// ---------- De metas a acciones del día ----------

export type GoalStatus = 'activa' | 'pausada' | 'cumplida' | 'descartada';

/** Cómo se mide una meta: de un valor inicial a un objetivo, subiendo o bajando. */
export interface Metric { unit: string; start: number; target: number }

/** Una meta (normalmente a un año), colgada de un ámbito del skill tree. */
export interface Goal {
  id: string;
  title: string;
  areaId: string | null;
  why: string;
  deadline: string; // YYYY-MM-DD
  metric?: Metric;
  status: GoalStatus;
  createdAt: number;
}

/** Progresión: un hito intermedio con fecha (trimestre, mes) entre la meta y las acciones. */
export interface Step { id: string; goalId: string; title: string; due: string; done: boolean; order: number }

/** Acción concreta del catálogo. `repeat`/`weekdays`/`date` son solo una sugerencia de cuándo hacerla:
 *  lo que se hace un día lo decide el usuario al planificar (ver Pick). 0 = lunes … 6 = domingo. */
export interface Action {
  id: string;
  goalId: string;
  stepId: string | null;
  title: string;
  repeat: 'una' | 'semanal';
  date?: string; // si es puntual
  weekdays?: number[]; // si es recurrente
  active: boolean;
  createdAt: number;
}

/** Decisión del usuario: hacer esta acción ese día. */
export interface Pick { actionId: string; day: string }

/** Tracking de acciones: la acción se hizo ese día. */
export interface ActionLog { actionId: string; day: string; at: number }

/** Tracking de la métrica de una meta. */
export interface Measure { id: string; goalId: string; day: string; value: number; note: string }

/** Revisión semanal: una por semana (lunes), con un balance por meta. */
export interface Review {
  week: string; // lunes YYYY-MM-DD
  worked: string;
  failed: string;
  adjust: string;
  perGoal: Record<string, string>; // goalId → nota de la revisión
  at: number;
}

export interface Plan {
  goals: Goal[];
  steps: Step[];
  actions: Action[];
  picks: Pick[];
  logs: ActionLog[];
  measures: Measure[];
  reviews: Review[];
}

export interface Data {
  notes: Note[];
  areas: Area[];
  plan: Plan;
}
