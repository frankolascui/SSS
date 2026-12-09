// Exportar a Markdown: tus notas nunca quedan atrapadas en SSS.
import TurndownService from 'turndown';
import type { Note } from '../types';

const td = new TurndownService({ headingStyle: 'atx', bulletListMarker: '-', codeBlockStyle: 'fenced' });

export function noteToMarkdown(n: Note): string {
  const fm = ['---', `tipo: ${n.kind}`];
  if (n.day) fm.push(`dia: ${n.day}`);
  if (n.tags.length) fm.push(`tags: [${n.tags.join(', ')}]`);
  if (n.areaIds.length) fm.push(`ambitos: [${n.areaIds.join(', ')}]`);
  fm.push(`creada: ${new Date(n.createdAt).toISOString()}`, '---', '');
  return `${fm.join('\n')}${td.turndown(n.html || '')}\n`;
}

/** Nombre de archivo seguro para Windows y Mac. */
export function fileName(n: Note): string {
  const base = (n.kind === 'diario' && n.day ? n.day : n.title || 'Sin título').replace(/[\\/:*?"<>|]/g, '-').trim();
  return `${base || 'Sin título'}.md`;
}
