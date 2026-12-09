# SSS · Straight Seven

Segundo cerebro personal: **diario**, **notas**, **ideas** y **skill tree**. Es la parte interna del sistema; lo externo (qué hacer ahora, organización, deep work) sigue en Excelsior.

## Qué hay en este prototipo (v0)
- **Hoy**: abre la entrada de diario del día. Solo se guarda cuando escribes algo.
- **Diario, Notas, Ideas**: lista con búsqueda (sin tildes ni mayúsculas) y filtro por carpeta, y editor tipo documento (títulos, listas, tareas, citas, enlaces). Guarda solo.
- **Ideas**: captura rápida con Enter.
- **Skill tree**: los 6 ámbitos por prioridad (Salud y biología › Inteligencia en general › Propósito y emprendimiento › Relaciones sociales › Capacidad física › Hobbies y otras skills). Subámbitos que añades tú, con renombrar, ordenar y borrar. Cada nota se puede ligar a ámbitos; al pulsar un ámbito ves sus notas.
- **Importar / exportar**: importa un vault de Obsidian (carpeta → carpetas, frontmatter y #etiquetas → etiquetas, `YYYY-MM-DD.md` → diario, `[[enlaces]]` conservados como texto; no duplica al reimportar). Exporta todo a Markdown en .zip o una copia completa en JSON.
- **Cuenta**: entrar con el mismo email que Excelsior (enlace mágico, mismo Supabase) o usarla sin cuenta, solo en este navegador (IndexedDB).
- Sin IA todavía: llegará como un ajuste, sin rehacer nada.

## Puesta en marcha
```bash
npm install
npm run dev     # desarrollo
npm test        # tests de reglas
npm run build   # dist/ para Netlify
```

### Una vez, en Supabase (proyecto de Excelsior)
1. **SQL Editor** → pegar y ejecutar `supabase/schema.sql` (crea `sss_notes` y `sss_tree`; no toca tablas de Excelsior).
2. **Authentication → URL Configuration → Redirect URLs**: añadir la URL de Netlify de SSS y `http://localhost:5173`. Sin esto, el enlace del email vuelve a Excelsior.

### Netlify
Nuevo sitio desde este repo. `netlify.toml` ya fija `npm run build` y la carpeta `dist`.

## Estructura
- `src/types.ts` modelo de datos · `src/lib/` reglas puras con tests (notas, skill tree, Obsidian, Markdown)
- `src/store/` dónde viven los datos: `local.ts` (IndexedDB) y `cloud.ts` (Supabase), misma interfaz
- `src/ui/` pantallas · `src/App.tsx` navegación y guardado
