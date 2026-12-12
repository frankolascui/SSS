// SSS: segundo cerebro. Diario, notas, ideas y skill tree; datos en Supabase (cuenta de Excelsior) o en este navegador.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Area, Data, Note, NoteKind, Plan } from './types';
import type { Store } from './store/types';
import { localStore } from './store/local';
import { cloudStore, currentSession, readExcelsiorState, sb, signOut } from './store/cloud';
import { journalFor, newNote, upsertNote } from './lib/notes';
import { EMPTY_PLAN, pendingReview } from './lib/plan';
import { conflictCopy, PlanConflict } from './lib/sync';
import { dayKey } from './lib/ids';
import { Goals } from './ui/Goals';
import { Dashboard } from './ui/Dashboard';
import { Icon } from './ui/Icon';
import { Week } from './ui/Week';
import { ReviewView } from './ui/Review';
import { Base } from './ui/Base';
import { snapshotFrom } from './lib/habits';
import { NotesView } from './ui/NotesView';
import { SkillTree } from './ui/SkillTree';
import { ImportExport } from './ui/ImportExport';
import { Login } from './ui/Login';

type View = 'hoy' | 'base' | 'semana' | 'metas' | 'arbol' | 'revision' | 'diario' | 'notas' | 'ideas' | 'datos';
const NAV: { id: View; label: string }[] = [
  { id: 'hoy', label: 'Hoy' },
  { id: 'base', label: 'Base' },
  { id: 'semana', label: 'Semana' },
  { id: 'arbol', label: 'Skill tree' },
  { id: 'metas', label: 'Metas' },
  { id: 'revision', label: 'Revisión' },
  { id: 'diario', label: 'Diario' },
  { id: 'notas', label: 'Notas' },
  { id: 'ideas', label: 'Ideas' },
  { id: 'datos', label: 'Importar / exportar' },
];
const LOCAL_FLAG = 'sss:local';
const SAVE_DELAY = 700;

export function App() {
  const [boot, setBoot] = useState<'loading' | 'login' | 'ready'>('loading');
  const [store, setStore] = useState<Store | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [data, setData] = useState<Data>({ notes: [], areas: [], plan: EMPTY_PLAN });
  const [view, setView] = useState<View>('hoy');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Note | null>(null); // nota nueva que aún no se ha guardado
  const [areaFilter, setAreaFilter] = useState<string | null>(null);
  const [status, setStatus] = useState<'ok' | 'saving' | string>('ok');
  const pending = useRef(new Map<string, Note>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const start = useCallback(async (s: Store, uid?: string) => {
    try {
      const loaded = await s.load();
      // Con cuenta, los hábitos de Excelsior se releen al entrar (solo lectura). Si falla, se usa la última lectura.
      if (uid) {
        try {
          const st = await readExcelsiorState(uid);
          if (st) loaded.plan = { ...loaded.plan, excelsior: snapshotFrom(st, 'nube', Date.now()) };
        } catch { /* sin Excelsior: seguimos */ }
      }
      setData(loaded);
      setStore(s);
      setBoot('ready');
    } catch (e) {
      setStatus((e as Error).message);
      setStore(s);
      setBoot('ready');
    }
  }, []);

  useEffect(() => {
    let done = false;
    currentSession().then((session) => {
      if (done) return;
      if (session) { setEmail(session.user.email ?? null); setUserId(session.user.id); start(cloudStore(session.user.id), session.user.id); }
      else if (localStorage.getItem(LOCAL_FLAG)) start(localStore());
      else setBoot('login');
    }).catch(() => (localStorage.getItem(LOCAL_FLAG) ? start(localStore()) : setBoot('login')));
    const { data: sub } = sb().auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session && !done) { done = true; setEmail(session.user.email ?? null); setUserId(session.user.id); start(cloudStore(session.user.id), session.user.id); }
    });
    return () => sub.subscription.unsubscribe();
  }, [start]);

  const flush = useCallback(async () => {
    if (!store || !pending.current.size) return;
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    const batch = [...pending.current.values()];
    pending.current.clear();
    setStatus('saving');
    try {
      const newer = await store.saveNotes(batch);
      if (newer.length) {
        // En la nube había una versión más nueva: manda esa y la tuya se conserva como copia aparte.
        const now = Date.now();
        const copies = newer.flatMap((theirs) => {
          const mine = batch.find((n) => n.id === theirs.id);
          const c = mine ? conflictCopy(mine, theirs, now) : null;
          return c ? [c] : [];
        });
        setData((d) => ({ ...d, notes: [...copies, ...newer].reduce(upsertNote, d.notes) }));
        if (copies.length) await store.saveNotes(copies);
        setStatus(copies.length
          ? `${copies.length === 1 ? 'Una nota cambió' : `${copies.length} notas cambiaron`} en otro dispositivo. Se cargó la versión más nueva y la tuya quedó como «copia en conflicto».`
          : 'ok');
        return;
      }
      setStatus(pending.current.size ? 'saving' : 'ok');
    } catch (e) {
      for (const n of batch) if (!pending.current.has(n.id)) pending.current.set(n.id, n);
      setStatus(`No se pudo guardar: ${(e as Error).message}`);
    }
  }, [store]);

  const planTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestPlan = useRef<Plan | null>(null);
  const savePlanNow = useCallback(async () => {
    if (planTimer.current) { clearTimeout(planTimer.current); planTimer.current = null; }
    const p = latestPlan.current;
    if (!p || !store) return;
    try {
      await store.savePlan(p);
      if (latestPlan.current === p) latestPlan.current = null;
      setStatus(pending.current.size ? 'saving' : 'ok');
    } catch (e) {
      if (e instanceof PlanConflict) {
        // Otra pestaña o dispositivo guardó antes: se carga su plan (conservando la lectura de Excelsior de esta sesión).
        latestPlan.current = null;
        setData((d) => ({ ...d, plan: { ...e.plan, excelsior: d.plan.excelsior ?? e.plan.excelsior } }));
        setStatus('El plan cambió en otro dispositivo. Se cargó la versión más nueva: repite tu último cambio.');
      } else setStatus(`No se pudo guardar el plan: ${(e as Error).message}`);
    }
  }, [store]);

  // Guardar al ocultar la pestaña (cambiar de app en el móvil, cerrar, bloquear): es el último momento seguro.
  // Al volver, se mira si otro dispositivo cambió el plan mientras tanto.
  useEffect(() => {
    const onVisibility = async () => {
      if (document.visibilityState === 'hidden') { flush(); savePlanNow(); return; }
      if (!store?.refreshPlan || latestPlan.current) return;
      const fresh = await store.refreshPlan().catch(() => null);
      if (fresh && !latestPlan.current) setData((d) => ({ ...d, plan: { ...fresh, excelsior: d.plan.excelsior ?? fresh.excelsior } }));
    };
    const onPageHide = () => { flush(); savePlanNow(); };
    const warn = (e: BeforeUnloadEvent) => {
      if (!pending.current.size && !latestPlan.current) return;
      flush(); savePlanNow();
      e.preventDefault();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', warn);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', warn);
    };
  }, [flush, savePlanNow, store]);

  const changeNote = useCallback((n: Note) => {
    setData((d) => ({ ...d, notes: upsertNote(d.notes, n) }));
    setDraft((cur) => (cur?.id === n.id ? null : cur));
    setSelectedId(n.id);
    pending.current.set(n.id, n);
    setStatus('saving');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY);
  }, [flush]);

  const changePlan = useCallback((plan: Plan) => {
    setData((d) => ({ ...d, plan }));
    latestPlan.current = plan;
    setStatus('saving');
    if (planTimer.current) clearTimeout(planTimer.current);
    planTimer.current = setTimeout(savePlanNow, 400);
  }, [savePlanNow]);

  const deleteNote = async (n: Note) => {
    if (!window.confirm(`¿Borrar «${n.title || 'Sin título'}»? No se puede deshacer.`)) return;
    pending.current.delete(n.id);
    setData((d) => ({ ...d, notes: d.notes.filter((x) => x.id !== n.id) }));
    setSelectedId(null);
    setDraft(null);
    if (data.notes.some((x) => x.id === n.id)) await store?.deleteNote(n.id).catch((e) => setStatus((e as Error).message));
  };

  const saveAreas = async (areas: Area[]) => {
    setData((d) => ({ ...d, areas }));
    try { await store?.saveAreas(areas); setStatus('ok'); } catch (e) { setStatus(`No se pudo guardar el árbol: ${(e as Error).message}`); }
  };

  const go = (v: View) => {
    setView(v);
    setAreaFilter(null);
    setDraft(null);
    if (v === 'hoy') {
      const { note, isNew } = journalFor(data.notes, Date.now());
      if (isNew) setDraft(note);
      setSelectedId(note.id);
    } else setSelectedId(null);
  };

  useEffect(() => { if (boot === 'ready' && view === 'hoy' && !selectedId) go('hoy'); }); // abre el diario de hoy al entrar

  if (boot === 'loading') return <main className="login"><p className="muted">Cargando…</p></main>;
  if (boot === 'login') return <Login onLocal={() => { localStorage.setItem(LOCAL_FLAG, '1'); start(localStore()); }} />;

  const selected = draft && draft.id === selectedId ? draft : data.notes.find((n) => n.id === selectedId) ?? null;
  const kindOf: Partial<Record<View, NoteKind>> = { hoy: 'diario', diario: 'diario', notas: 'nota', ideas: 'idea' };
  const kind = areaFilter ? null : kindOf[view] ?? null;
  const createNew = () => {
    if (view === 'hoy' || view === 'diario') { go('hoy'); setView(view); return; }
    const n = newNote(kind ?? 'nota', Date.now(), { areaIds: areaFilter ? [areaFilter] : [] });
    setDraft(n);
    setSelectedId(n.id);
  };
  const reviewDue = !!pendingReview(data.plan, dayKey(Date.now()));
  const titles: Partial<Record<View, string>> = { hoy: 'Diario', diario: 'Diario', notas: 'Notas', ideas: 'Ideas' };

  return (
    <div className="app">
      <nav className="side">
        {NAV.map((n, i) => (
          <span key={n.id} style={{ display: 'contents' }}>
            {(i === 5 || i === 8) && <span className="rail-sep" />}
            <button type="button" data-label={n.label} aria-label={n.label} className={`nav${view === n.id ? ' on' : ''}${n.id === 'revision' && reviewDue ? ' alert' : ''}`} onClick={() => go(n.id)}><Icon name={n.id} /></button>
          </span>
        ))}
        <span className="rail-sep" />
        <span className={`dot${status === 'saving' ? ' saving' : status !== 'ok' ? ' error' : ''}`} title={status === 'ok' ? 'Guardado' : status === 'saving' ? 'Guardando…' : status} />
        {store?.kind === 'cloud'
          ? <button type="button" className="nav" data-label={`Salir (${email ?? 'cuenta'})`} aria-label="Salir" onClick={async () => { await flush(); await signOut(); location.reload(); }}><Icon name="salir" /></button>
          : <button type="button" className="nav" data-label="Solo en este navegador · Entrar con cuenta" aria-label="Entrar con cuenta" onClick={() => { localStorage.removeItem(LOCAL_FLAG); location.reload(); }}><Icon name="entrar" /></button>}
      </nav>
      <main className="main">
        {status !== 'ok' && status !== 'saving' && <p className="toast" onClick={() => setStatus('ok')}>{status}</p>}
        {view === 'hoy' ? (
          <Dashboard plan={data.plan} areas={data.areas} today={dayKey(Date.now())} journal={selected}
            onPlan={changePlan} onNote={changeNote} onDeleteNote={deleteNote} go={(v) => go(v)} />
        ) : view === 'base' ? (
          <Base plan={data.plan} areas={data.areas} onChange={changePlan}
            readCloud={store?.kind === 'cloud' && userId ? async () => {
              const st = await readExcelsiorState(userId);
              if (!st) throw new Error('No hay partida de Excelsior en esta cuenta.');
              changePlan({ ...data.plan, excelsior: snapshotFrom(st, 'nube', Date.now()) });
            } : null} />
        ) : view === 'semana' ? (
          <Week plan={data.plan} onChange={changePlan} go={(v) => go(v)} />
        ) : view === 'metas' ? (
          <Goals plan={data.plan} areas={data.areas} onChange={changePlan} />
        ) : view === 'revision' ? (
          <ReviewView key={data.plan.reviews.length} plan={data.plan} areas={data.areas} onChange={changePlan} />
        ) : view === 'arbol' ? (
          <SkillTree areas={data.areas} notes={data.notes} plan={data.plan} onPlan={changePlan} onChange={saveAreas} onOpenArea={(id) => { setView('notas'); setAreaFilter(id); setSelectedId(null); setDraft(null); }} />
        ) : view === 'datos' ? (
          <ImportExport data={data}
            onImport={async (notes) => { await store!.saveNotes(notes); setData((d) => ({ ...d, notes: [...notes, ...d.notes] })); }}
            onRestore={async (copy) => { await store!.saveNotes(copy.notes); await store!.saveAreas(copy.areas); if (copy.plan) await store!.savePlan({ ...EMPTY_PLAN, ...copy.plan }); setData(await store!.load()); }} />
        ) : (
          <NotesView title={areaFilter ? 'Notas del ámbito' : titles[view] ?? 'Notas'} kind={kind} areaId={areaFilter} notes={data.notes} areas={data.areas}
            selected={selected} onSelect={(n) => { setDraft(null); setSelectedId(n.id); }} onNew={createNew}
            onQuickIdea={view === 'ideas' ? (text) => changeNote(newNote('idea', Date.now(), { title: text.slice(0, 80), html: `<p>${escapeHtml(text)}</p>` })) : undefined}
            onChange={changeNote} onDelete={deleteNote} onClearArea={() => setAreaFilter(null)} />
        )}
      </main>
    </div>
  );
}

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
