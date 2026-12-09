// SSS: segundo cerebro. Diario, notas, ideas y skill tree; datos en Supabase (cuenta de Excelsior) o en este navegador.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Area, Data, Note, NoteKind } from './types';
import type { Store } from './store/types';
import { localStore } from './store/local';
import { cloudStore, currentSession, sb, signOut } from './store/cloud';
import { journalFor, newNote, upsertNote } from './lib/notes';
import { NotesView } from './ui/NotesView';
import { SkillTree } from './ui/SkillTree';
import { ImportExport } from './ui/ImportExport';
import { Login } from './ui/Login';

type View = 'hoy' | 'diario' | 'notas' | 'ideas' | 'arbol' | 'datos';
const NAV: { id: View; label: string }[] = [
  { id: 'hoy', label: 'Hoy' },
  { id: 'diario', label: 'Diario' },
  { id: 'notas', label: 'Notas' },
  { id: 'ideas', label: 'Ideas' },
  { id: 'arbol', label: 'Skill tree' },
  { id: 'datos', label: 'Importar / exportar' },
];
const LOCAL_FLAG = 'sss:local';
const SAVE_DELAY = 700;

export function App() {
  const [boot, setBoot] = useState<'loading' | 'login' | 'ready'>('loading');
  const [store, setStore] = useState<Store | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [data, setData] = useState<Data>({ notes: [], areas: [] });
  const [view, setView] = useState<View>('hoy');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Note | null>(null); // nota nueva que aún no se ha guardado
  const [areaFilter, setAreaFilter] = useState<string | null>(null);
  const [status, setStatus] = useState<'ok' | 'saving' | string>('ok');
  const pending = useRef(new Map<string, Note>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const start = useCallback(async (s: Store) => {
    try {
      setData(await s.load());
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
      if (session) { setEmail(session.user.email ?? null); start(cloudStore(session.user.id)); }
      else if (localStorage.getItem(LOCAL_FLAG)) start(localStore());
      else setBoot('login');
    }).catch(() => (localStorage.getItem(LOCAL_FLAG) ? start(localStore()) : setBoot('login')));
    const { data: sub } = sb().auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session && !done) { done = true; setEmail(session.user.email ?? null); start(cloudStore(session.user.id)); }
    });
    return () => sub.subscription.unsubscribe();
  }, [start]);

  const flush = useCallback(async () => {
    if (!store || !pending.current.size) return;
    const batch = [...pending.current.values()];
    pending.current.clear();
    setStatus('saving');
    try {
      await store.saveNotes(batch);
      setStatus(pending.current.size ? 'saving' : 'ok');
    } catch (e) {
      for (const n of batch) if (!pending.current.has(n.id)) pending.current.set(n.id, n);
      setStatus(`No se pudo guardar: ${(e as Error).message}`);
    }
  }, [store]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (pending.current.size) { flush(); e.preventDefault(); } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [flush]);

  const changeNote = useCallback((n: Note) => {
    setData((d) => ({ ...d, notes: upsertNote(d.notes, n) }));
    setDraft((cur) => (cur?.id === n.id ? null : cur));
    setSelectedId(n.id);
    pending.current.set(n.id, n);
    setStatus('saving');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY);
  }, [flush]);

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
  const titles: Partial<Record<View, string>> = { hoy: 'Diario', diario: 'Diario', notas: 'Notas', ideas: 'Ideas' };

  return (
    <div className="app">
      <nav className="side">
        <p className="brand">SSS</p>
        {NAV.map((n) => <button type="button" key={n.id} className={`nav${view === n.id ? ' on' : ''}`} onClick={() => go(n.id)}>{n.label}</button>)}
        <span className="spacer" />
        <p className={`status${status !== 'ok' && status !== 'saving' ? ' danger' : ''}`}>{status === 'ok' ? 'Guardado' : status === 'saving' ? 'Guardando…' : status}</p>
        <p className="muted small">{store?.kind === 'cloud' ? email ?? 'Con cuenta' : 'Solo en este navegador'}</p>
        {store?.kind === 'cloud'
          ? <button type="button" className="ghost" onClick={async () => { await flush(); await signOut(); location.reload(); }}>Salir</button>
          : <button type="button" className="ghost" onClick={() => { localStorage.removeItem(LOCAL_FLAG); location.reload(); }}>Entrar con cuenta</button>}
      </nav>
      <main className="main">
        {view === 'arbol' ? (
          <SkillTree areas={data.areas} notes={data.notes} onChange={saveAreas} onOpenArea={(id) => { setView('notas'); setAreaFilter(id); setSelectedId(null); setDraft(null); }} />
        ) : view === 'datos' ? (
          <ImportExport data={data}
            onImport={async (notes) => { await store!.saveNotes(notes); setData((d) => ({ ...d, notes: [...notes, ...d.notes] })); }}
            onRestore={async (copy) => { await store!.saveNotes(copy.notes); await store!.saveAreas(copy.areas); setData(await store!.load()); }} />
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
