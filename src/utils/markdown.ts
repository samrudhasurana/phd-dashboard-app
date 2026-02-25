// Simple markdown-to-HTML renderer (no external library)
export function renderMarkdown(text: string): string {
  if (!text) return '';

  let html = text;

  // Escape HTML first
  html = html
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // Code blocks (must come before inline code)
  html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (_m, _lang, code) => {
    return `<pre><code>${code.trim()}</code></pre>`;
  });

  // Inline code
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

  // Headers
  html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
  html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');
  html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>');

  // Blockquotes
  html = html.replace(/^> (.+)$/gm, '<blockquote>$1</blockquote>');

  // Bold and italic
  html = html.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
  html = html.replace(/__(.+?)__/g, '<strong>$1</strong>');
  html = html.replace(/_(.+?)_/g, '<em>$1</em>');

  // Strikethrough
  html = html.replace(/~~(.+?)~~/g, '<del>$1</del>');

  // Links
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');

  // Horizontal rule
  html = html.replace(/^---+$/gm, '<hr>');
  html = html.replace(/^\*\*\*+$/gm, '<hr>');

  // Unordered lists
  html = html.replace(/^(\s*)[-*+] (.+)$/gm, (_m, indent, item) => {
    const level = Math.floor(indent.length / 2);
    return `<li data-level="${level}">${item}</li>`;
  });

  // Ordered lists
  html = html.replace(/^(\s*)\d+\. (.+)$/gm, (_m, indent, item) => {
    const level = Math.floor(indent.length / 2);
    return `<li data-ol="true" data-level="${level}">${item}</li>`;
  });

  // Wrap consecutive li items
  html = html.replace(/(<li[^>]*>.*<\/li>\n?)+/g, (match) => {
    const hasOl = match.includes('data-ol="true"');
    const tag = hasOl ? 'ol' : 'ul';
    const cleaned = match.replace(/ data-ol="true"/g, '').replace(/ data-level="\d+"/g, '');
    return `<${tag}>${cleaned}</${tag}>`;
  });

  // Paragraphs (lines not starting with HTML tags)
  const lines = html.split('\n');
  const result: string[] = [];
  let inBlock = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      if (inBlock) {
        result.push('</p>');
        inBlock = false;
      }
      continue;
    }
    if (/^<(h[1-6]|ul|ol|li|pre|blockquote|hr)/.test(trimmed)) {
      if (inBlock) {
        result.push('</p>');
        inBlock = false;
      }
      result.push(trimmed);
    } else {
      if (!inBlock) {
        result.push('<p>');
        inBlock = true;
      }
      result.push(trimmed);
    }
  }

  if (inBlock) result.push('</p>');

  return result.join('\n');
}
