import { marked } from 'marked'

/**
 * Convert markdown string to HTML using marked.
 */
export function htmlifyMarkdown(md) {
  if (!md) return ''
  return marked.parse(md, { breaks: true, gfm: true })
}

/**
 * Find ```mermaid blocks in HTML and replace with <div class="mermaid-wrap">
 * that gets rendered client-side.
 */
export function injectMermaid(html) {
  // Replace pre>code.language-mermaid blocks
  return html.replace(
    /<pre><code class="language-mermaid">([\s\S]*?)<\/code><\/pre>/g,
    (_, diagram) => {
      const id = 'mmd-' + Math.random().toString(36).slice(2, 8)
      const code = diagram
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&')
        .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n))
      return `<div class="mermaid-wrap" data-diagram="${encodeURIComponent(code)}" id="${id}"></div>`
    }
  )
}

/**
 * Call this after v-html renders to actually run mermaid on injected nodes.
 */
export async function renderMermaidNodes(container) {
  if (!container) return
  const mermaid = (await import('mermaid')).default
  mermaid.initialize({ startOnLoad: false, theme: 'neutral', securityLevel: 'loose' })

  const nodes = container.querySelectorAll('.mermaid-wrap[data-diagram]')
  for (const node of nodes) {
    if (node.dataset.rendered) continue
    const code = decodeURIComponent(node.dataset.diagram)
    try {
      const { svg } = await mermaid.render(node.id + '-svg', code)
      node.innerHTML = svg
      node.dataset.rendered = '1'
    } catch (e) {
      node.innerHTML = `<pre style="color:red;font-size:12px">[Diagram error] ${e.message}</pre>`
    }
  }
}

/**
 * Strip all HTML tags, returning plain text.
 */
export function stripHtml(html) {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

/**
 * Convert HTML document to Markdown (basic).
 */
export function htmlToMarkdown(html) {
  return html
    .replace(/<h1[^>]*>(.*?)<\/h1>/gi, '# $1\n\n')
    .replace(/<h2[^>]*>(.*?)<\/h2>/gi, '## $1\n\n')
    .replace(/<h3[^>]*>(.*?)<\/h3>/gi, '### $1\n\n')
    .replace(/<h4[^>]*>(.*?)<\/h4>/gi, '#### $1\n\n')
    .replace(/<strong[^>]*>(.*?)<\/strong>/gi, '**$1**')
    .replace(/<em[^>]*>(.*?)<\/em>/gi, '*$1*')
    .replace(/<a[^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/gi, '[$2]($1)')
    .replace(/<li[^>]*>(.*?)<\/li>/gi, '- $1\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
