import { describe, expect, it } from 'vitest';
import { fileToNote, importVault, inlineTags, onlyNew, splitFrontmatter } from './obsidian';
import { noteToMarkdown } from './markdown';

describe('importar Obsidian', () => {
  it('lee frontmatter con listas en línea y en bloque', () => {
    const { meta, body } = splitFrontmatter('---\ntags: [salud, "sueño"]\naliases:\n  - a\n  - b\n---\nHola');
    expect(meta.tags).toEqual(['salud', 'sueño']);
    expect(meta.aliases).toEqual(['a', 'b']);
    expect(body).toBe('Hola');
  });

  it('etiquetas del texto sin confundir títulos ni código', () => {
    expect(inlineTags('# Título\nTexto #foco y #área/sub `#no`\n```\n#tampoco\n```')).toEqual(['foco', 'área/sub']);
  });

  it('carpeta, título, etiquetas y enlaces conservados', () => {
    const n = fileToNote({ path: 'MiVault/Proyectos/Idea X.md', text: '---\ntags: negocio\n---\nVer [[Otra nota]] #mvp\n\n**fuerte**', lastModified: 1 });
    expect(n.kind).toBe('nota');
    expect(n.folder).toBe('Proyectos');
    expect(n.title).toBe('Idea X');
    expect(n.tags).toEqual(['negocio', 'mvp']);
    expect(n.html).toContain('[[Otra nota]]');
    expect(n.html).toContain('<strong>fuerte</strong>');
  });

  it('las notas diarias entran como diario de ese día', () => {
    const n = fileToNote({ path: 'MiVault/Diario/2026-12-09.md', text: 'Hoy…', lastModified: 1 });
    expect(n.kind).toBe('diario');
    expect(n.day).toBe('2026-12-09');
  });

  it('ignora .obsidian, papelera y no-markdown; quita scripts', () => {
    const notes = importVault([
      { path: 'V/.obsidian/app.md', text: 'x', lastModified: 1 },
      { path: 'V/.trash/vieja.md', text: 'x', lastModified: 1 },
      { path: 'V/img.png', text: 'x', lastModified: 1 },
      { path: 'V/ok.md', text: '<script>alert(1)</script>hola', lastModified: 1 },
    ]);
    expect(notes).toHaveLength(1);
    expect(notes[0].html).not.toContain('<script');
  });

  it('no duplica al importar dos veces', () => {
    const a = importVault([{ path: 'V/a.md', text: 'x', lastModified: 1 }]);
    const again = importVault([{ path: 'V/a.md', text: 'x', lastModified: 1 }, { path: 'V/b.md', text: 'y', lastModified: 1 }]);
    expect(onlyNew(a, again).map((n) => n.title)).toEqual(['b']);
  });

  it('ida y vuelta a Markdown', () => {
    const n = fileToNote({ path: 'V/x.md', text: '## Título\n\n- uno\n- dos', lastModified: 1 });
    const md = noteToMarkdown(n);
    expect(md).toContain('tipo: nota');
    expect(md).toContain('## Título');
    expect(md).toMatch(/-\s+uno/);
  });
});
