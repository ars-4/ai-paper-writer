import { htmlToMarkdown, stripHtml } from './markdown'

const A4_STYLES = `
  body { font-family: 'Georgia', serif; max-width: 800px; margin: 40px auto; padding: 20px; line-height: 1.7; color: #111; }
  h1 { font-size: 2.2rem; margin-bottom: 0.5em; }
  h2 { font-size: 1.6rem; margin-top: 2em; border-bottom: 2px solid #ff6b35; padding-bottom: .3em; }
  h3 { font-size: 1.2rem; margin-top: 1.5em; }
  p  { margin-bottom: 1em; text-align: justify; }
  ol, ul { padding-left: 1.5rem; margin-bottom: 1em; }
  .references { border-top: 2px solid #ddd; margin-top: 3em; padding-top: 1em; }
  .mermaid-wrap svg { max-width: 100%; }
  @media print { body { margin: 0; } }
`

/**
 * Export pages to Markdown file.
 */
export function exportMarkdown(pages, filename = 'research-paper') {
  const md = pages.map(p => htmlToMarkdown(p.content)).join('\n\n---\n\n')
  download(`${filename}.md`, md, 'text/markdown')
}

/**
 * Export pages to standalone HTML file.
 */
export function exportHtml(pages, filename = 'research-paper') {
  const body = pages.map(p => `<div class="page">${p.content}</div>`).join('\n')
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${filename}</title>
  <style>${A4_STYLES}</style>
  <script type="module">
    import mermaid from 'https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.esm.min.mjs'
    mermaid.initialize({ startOnLoad: true, theme: 'neutral' })
  <\/script>
</head>
<body>${body}</body>
</html>`
  download(`${filename}.html`, html, 'text/html')
}

/**
 * Export pages to PDF using html2pdf.js (loaded dynamically).
 */
export async function exportPdf(pages, filename = 'research-paper') {
  const html2pdf = (await import('html2pdf.js')).default

  const wrapper = document.createElement('div')
  wrapper.style.cssText = 'font-family: Georgia, serif; padding: 20px; color: #111;'
  wrapper.innerHTML = pages.map(p => p.content).join('<div style="page-break-after:always"></div>')

  // Inline some styles
  const style = document.createElement('style')
  style.textContent = A4_STYLES
  wrapper.prepend(style)

  await html2pdf()
    .set({
      margin: [15, 15, 15, 15],
      filename: `${filename}.pdf`,
      image: { type: 'jpeg', quality: 0.97 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
    })
    .from(wrapper)
    .save()
}

// ─── Helper ───────────────────────────────────────
function download(name, content, type) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.appendChild(a)
  a.click()
  setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url) }, 1000)
}
