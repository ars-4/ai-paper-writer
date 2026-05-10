import { useWorkspaceStore } from '@/stores/workspace'
import { useSettingsStore }  from '@/stores/settings'
import { callOllama }        from './ollama'
import { injectMermaid, htmlifyMarkdown } from './markdown'

// EditorView exposes appendToLastPage — we store a ref to it here.
// AppTopBar calls setEditorRef() when the view mounts.
let _editorRef = null
export function setEditorRef(ref) { _editorRef = ref }

/**
 * Append HTML to the last canvas page.
 * Uses the EditorView component ref so the page component's own
 * overflow detection runs — no blank-page side effects.
 */
function appendHTML(html) {
  if (_editorRef?.appendToLastPage) {
    _editorRef.appendToLastPage(html)
  } else {
    // Fallback if editor ref not set
    useWorkspaceStore().appendToCanvas(html)
  }
}

// ─── Main entry point ────────────────────────────────
export async function generatePaper(topic) {
  const ws       = useWorkspaceStore()
  const settings = useSettingsStore()
  const { planningModel, generationModel, workflowMode, maxPages } = settings.data

  ws.generating = true

  try {
    ws.clearCanvas()

    // ── Step 1: Plan ────────────────────────────────
    ws.pushMessage('system', `🧠 Planning with **${planningModel}**…`)
    const planPrompt =
      `Create a detailed outline for a research paper about: "${topic}". ` +
      `Target ${maxPages} A4 pages. Return ONLY a structured outline with: ` +
      `main title, abstract summary, and numbered sections each with 3-5 bullet sub-points. ` +
      `Note where flowcharts or diagrams would help.`

    const roadmap = await callOllama(planPrompt, planningModel)
    ws.pushMessage('assistant', roadmap, planningModel)

    const sections = parseSections(roadmap)
    ws.pushMessage('system', `📋 Plan ready — ${sections.length} sections to write.`)

    // ── Step 2: Write sections ──────────────────────
    if (workflowMode === 'iterative') {
      await iterative(sections, generationModel, planningModel, ws)
    } else {
      await sequential(sections, generationModel, ws)
    }

    // ── Step 3: Citations ───────────────────────────
    await buildCitations(ws)

    ws.saveSnapshot('Auto-save after generation')
    ws.pushMessage('system', '✅ Generation complete!')

  } catch (err) {
    ws.pushMessage('system', `❌ Error: ${err.message}`)
    console.error('[generation]', err)
  } finally {
    ws.generating    = false
    ws.searchStatus  = null
  }
}

// ─── Sequential mode ────────────────────────────────
async function sequential(sections, genModel, ws) {
  for (const sec of sections) {
    ws.pushMessage('system', `✍️ Writing: **${sec.title}**`)
    const text = await callOllama(buildSectionPrompt(sec), genModel)
    appendHTML(injectMermaid(htmlifyMarkdown(text)))
  }
}

// ─── Iterative mode ─────────────────────────────────
async function iterative(sections, genModel, planModel, ws) {
  for (const sec of sections) {
    ws.pushMessage('system', `🔍 Planning: **${sec.title}**`)
    const miniPlan = await callOllama(
      `Write a detailed bullet-point outline for the section: "${sec.title}".`,
      planModel
    )
    ws.pushMessage('assistant', miniPlan, planModel)

    ws.pushMessage('system', `✍️ Writing: **${sec.title}**`)
    const text = await callOllama(
      `Based on this outline:\n${miniPlan}\n\nWrite the full section for "${sec.title}". ` +
      `Use Markdown headings (##, ###) and paragraphs. Include mermaid diagrams if relevant.`,
      genModel
    )
    appendHTML(injectMermaid(htmlifyMarkdown(text)))
  }
}

// ─── Citations ───────────────────────────────────────
async function buildCitations(ws) {
  const allText = ws.pages.map(p => p.content).join(' ')
  const topics  = extractTopics(allText)
  const refs    = []

  for (const topic of topics.slice(0, 4)) {
    ws.searchStatus = { topic, done: false }
    await sleep(1000)
    refs.push({
      title: `Research on: ${topic}`,
      url:   `https://scholar.google.com/scholar?q=${encodeURIComponent(topic)}`
    })
    ws.searchStatus = { topic, done: true }
  }

  if (refs.length) {
    let html = '<div class="references"><h2>References</h2><ol>'
    refs.forEach(r => {
      html += `<li><a href="${r.url}" target="_blank">${r.title}</a></li>`
    })
    html += '</ol></div>'
    appendHTML(html)
  }
}

// ─── Helpers ─────────────────────────────────────────
function parseSections(roadmap) {
  const lines = roadmap.split('\n')
  const sections = []
  let cur = null

  for (const line of lines) {
    const t = line.trim()
    if (!t) continue
    if (/^#{1,2}\s/.test(t) || /^\d+\.\s/.test(t)) {
      if (cur) sections.push(cur)
      cur = { title: t.replace(/^#{1,2}\s+|\d+\.\s+/, ''), points: [] }
    } else if (cur && /^[-*•]\s/.test(t)) {
      cur.points.push(t.replace(/^[-*•]\s+/, ''))
    }
  }
  if (cur) sections.push(cur)
  return sections.length ? sections : [{ title: 'Introduction', points: [] }]
}

function buildSectionPrompt(sec) {
  return (
    `Write a full academic section titled "${sec.title}" for a research paper. ` +
    (sec.points.length ? `Cover these key points: ${sec.points.join('; ')}. ` : '') +
    `Use Markdown (## for the section heading, ### for subsections, paragraphs for content). ` +
    `If a flowchart or system diagram would aid understanding, include a \`\`\`mermaid block. ` +
    `Write at least 300 words.`
  )
}

function extractTopics(text) {
  const plain = text.replace(/<[^>]+>/g, ' ')
  const words = plain.toLowerCase().match(/\b[a-z]{5,}\b/g) || []
  const stop  = new Set(['which','these','their','about','would','could','should','there','where','every'])
  const freq  = {}
  words.filter(w => !stop.has(w)).forEach(w => { freq[w] = (freq[w] || 0) + 1 })
  return Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([w]) => w)
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)) }