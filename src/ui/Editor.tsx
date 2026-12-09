// Editor de una nota, estilo documento: título, cuerpo con formato, etiquetas y ámbitos. Guarda solo mientras escribes.
import { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Placeholder } from '@tiptap/extension-placeholder';
import { TaskList } from '@tiptap/extension-task-list';
import { TaskItem } from '@tiptap/extension-task-item';
import type { Area, Note } from '../types';
import { KIND_LABEL, parseTags } from '../lib/notes';
import { areaPath, flatten } from '../lib/areas';
import { fileName, noteToMarkdown } from '../lib/markdown';
import { download } from './download';

interface Props {
  note: Note;
  areas: Area[];
  onChange: (n: Note) => void;
  onDelete: (n: Note) => void;
}

export function Editor({ note, areas, onChange, onDelete }: Props) {
  // Lo último de la nota y del callback: el editor se crea una vez por nota y los lee al escribir.
  const latest = useRef(note);
  latest.current = note;
  const emit = useRef(onChange);
  emit.current = onChange;
  const [tagText, setTagText] = useState(note.tags.join(', '));
  useEffect(() => setTagText(note.tags.join(', ')), [note.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: { openOnClick: false, autolink: true } }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Placeholder.configure({ placeholder: note.kind === 'diario' ? '¿Qué ha pasado hoy? ¿Qué piensas, qué sientes, qué has aprendido?' : 'Escribe…' }),
    ],
    content: note.html,
    onUpdate: ({ editor: e }) => emit.current({ ...latest.current, html: e.getHTML(), updatedAt: Date.now() }),
  }, [note.id]);

  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => e ? {
      bold: e.isActive('bold'), italic: e.isActive('italic'), h1: e.isActive('heading', { level: 1 }), h2: e.isActive('heading', { level: 2 }),
      bullet: e.isActive('bulletList'), ordered: e.isActive('orderedList'), task: e.isActive('taskList'), quote: e.isActive('blockquote'), link: e.isActive('link'),
    } : null,
  });

  const patch = (p: Partial<Note>) => onChange({ ...note, ...p, updatedAt: Date.now() });
  const toggleArea = (id: string) => patch({ areaIds: note.areaIds.includes(id) ? note.areaIds.filter((a) => a !== id) : [...note.areaIds, id] });
  const setLink = () => {
    if (!editor) return;
    const prev = editor.getAttributes('link').href as string | undefined;
    const url = window.prompt('Enlace (vacío para quitarlo)', prev ?? 'https://');
    if (url === null) return;
    if (url.trim() === '') editor.chain().focus().unsetLink().run();
    else editor.chain().focus().setLink({ href: url.trim() }).run();
  };

  const btn = (label: string, active: boolean | undefined, run: () => void, title: string) => (
    <button type="button" className={`tool${active ? ' on' : ''}`} onMouseDown={(e) => e.preventDefault()} onClick={run} title={title}>{label}</button>
  );
  const ch = () => editor!.chain().focus();

  return (
    <article className="doc">
      <div className="doc-meta">
        <span className="kind">{KIND_LABEL[note.kind]}</span>
        {note.folder && <span className="muted">{note.folder}</span>}
        <span className="muted">Editada {new Date(note.updatedAt).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' })}</span>
        <span className="spacer" />
        <button type="button" className="ghost" onClick={() => download(fileName(note), noteToMarkdown(note), 'text/markdown')}>Exportar .md</button>
        <button type="button" className="ghost danger" onClick={() => onDelete(note)}>Borrar</button>
      </div>
      <input className="doc-title" value={note.title} placeholder="Título" onChange={(e) => patch({ title: e.target.value })} />
      {editor && (
        <div className="toolbar">
          {btn('B', s?.bold, () => ch().toggleBold().run(), 'Negrita (Ctrl+B)')}
          {btn('I', s?.italic, () => ch().toggleItalic().run(), 'Cursiva (Ctrl+I)')}
          {btn('H1', s?.h1, () => ch().toggleHeading({ level: 1 }).run(), 'Título')}
          {btn('H2', s?.h2, () => ch().toggleHeading({ level: 2 }).run(), 'Subtítulo')}
          {btn('•', s?.bullet, () => ch().toggleBulletList().run(), 'Lista')}
          {btn('1.', s?.ordered, () => ch().toggleOrderedList().run(), 'Lista numerada')}
          {btn('☐', s?.task, () => ch().toggleTaskList().run(), 'Tareas')}
          {btn('❝', s?.quote, () => ch().toggleBlockquote().run(), 'Cita')}
          {btn('↗', s?.link, setLink, 'Enlace')}
        </div>
      )}
      <EditorContent editor={editor} className="doc-body" />
      <footer className="doc-foot">
        <label className="field">
          <span>Etiquetas</span>
          <input value={tagText} placeholder="salud, ideas, foco" onChange={(e) => setTagText(e.target.value)} onBlur={() => patch({ tags: parseTags(tagText) })} />
        </label>
        <div className="field">
          <span>Ámbitos</span>
          <div className="chips">
            {flatten(areas).map((a) => (
              <button type="button" key={a.id} className={`chip${note.areaIds.includes(a.id) ? ' on' : ''}`} onClick={() => toggleArea(a.id)}>
                {a.parentId ? areaPath(areas, a.id) : a.name}
              </button>
            ))}
          </div>
        </div>
      </footer>
    </article>
  );
}
