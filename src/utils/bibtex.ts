import type { Paper } from '../types';

function sanitize(str: string): string {
  return str
    .replace(/[{}]/g, '')
    .replace(/&/g, '\\&')
    .replace(/%/g, '\\%')
    .replace(/#/g, '\\#')
    .replace(/_/g, '\\_');
}

function makeKey(paper: Paper): string {
  const firstAuthor = paper.authors[0]?.split(' ').pop() ?? 'Unknown';
  const year = paper.year ?? 'XXXX';
  const titleWord = paper.title.split(' ')[0].replace(/[^a-zA-Z]/g, '');
  return `${firstAuthor}${year}${titleWord}`.replace(/\s/g, '');
}

export function paperToBibtex(paper: Paper): string {
  const key = makeKey(paper);
  const authors = paper.authors.map(sanitize).join(' and ');
  const lines: string[] = [
    `@article{${key},`,
    `  author    = {${authors}},`,
    `  title     = {${sanitize(paper.title)}},`,
    `  journal   = {${sanitize(paper.journal)}},`,
    `  year      = {${paper.year}},`,
  ];
  if (paper.url) lines.push(`  url       = {${paper.url}},`);
  lines.push(`  note      = {${sanitize(paper.notes ?? '')}},`);
  lines.push('}');
  return lines.join('\n');
}

export function exportToBibtex(papers: Paper[]): string {
  return papers.map(paperToBibtex).join('\n\n');
}

export function downloadBibtex(papers: Paper[]): void {
  const content = exportToBibtex(papers);
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'references.bib';
  a.click();
  URL.revokeObjectURL(url);
}
