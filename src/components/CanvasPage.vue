<template>
  <div class="a4-page" :class="{ 'is-active': isActive }">

    <!-- Delete page button -->
    <button
      v-if="canDelete"
      class="delete-page-btn"
      @mousedown.prevent.stop="$emit('delete')"
      title="Delete this page"
    >✕</button>

    <!-- Editable body — FIXED height, overflow hidden -->
    <div
      class="page-body"
      contenteditable="true"
      spellcheck="true"
      ref="bodyEl"
      @focus="onFocus"
      @blur="onBlur"
      @input="onInput"
      @keydown="onKeydown"
      @paste="onPaste"
      @cut="onCut"
      @click="onBodyClick"
    ></div>

    <!-- Footer with page number -->
    <div class="page-footer">
      <span class="page-num">Page {{ pageNumber }}</span>
    </div>

    <!-- Mermaid Edit Modal -->
    <Teleport to="body">
      <div v-if="modal.open" class="mermaid-backdrop" @click.self="closeModal">
        <div class="mermaid-modal">
          <div class="mermaid-modal-head">
            <span class="mermaid-modal-title">✏️ Edit Diagram</span>
            <button class="close-btn" @click="closeModal">✕</button>
          </div>
          <div class="mermaid-modal-body">
            <p class="hint-text">Edit Mermaid syntax below, then click Save.</p>
            <textarea
              class="mermaid-editor"
              v-model="modal.code"
              spellcheck="false"
              placeholder="graph TD&#10;  A[Start] --> B[End]"
            ></textarea>
            <div v-if="modal.error" class="mermaid-error">{{ modal.error }}</div>
          </div>
          <div class="mermaid-modal-foot">
            <button class="btn" @click="closeModal">Cancel</button>
            <button class="btn btn-primary" @click="saveModal" :disabled="modal.saving">
              {{ modal.saving ? 'Rendering…' : '✓ Save Diagram' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount, nextTick, computed } from 'vue'

// ─── Props / Emits ─────────────────────────────────
const props = defineProps({
  page:       { type: Object, required: true },
  pageNumber: { type: Number, required: true },
  totalPages: { type: Number, required: true }
})

const emit = defineEmits([
  'update:content',
  'overflow-nodes',   // emits array of DOM nodes that overflowed
  'delete',
  'merge-with-prev'
])

// ─── DOM ref ────────────────────────────────────────
const bodyEl   = ref(null)
const isActive = ref(false)

// ─── Modal ──────────────────────────────────────────
const modal = ref({ open: false, code: '', nodeId: '', error: '', saving: false })

// ─── Computed ───────────────────────────────────────
const canDelete = computed(() => props.totalPages > 1)

// ─────────────────────────────────────────────────────
// OVERFLOW DETECTION
//
// Strategy: the page-body has a fixed pixel height (A4 minus margins/footer).
// After any mutation we collect child nodes that are positioned BELOW the
// visible area and emit them so EditorView can move them to the next page.
// This is the only reliable approach for contenteditable — no scrollHeight
// comparisons, no resize timers.
// ─────────────────────────────────────────────────────

// 297mm total page − 25mm top − 20mm bottom − 14mm footer = 238mm body
// At CSS default 96dpi: 1mm = 3.7795px → 238 × 3.7795 ≈ 899px
// We actually let CSS set this via min-height on the page and let page-body
// be the capped container. We measure it from the element itself.
let _pageBodyH = 0

function getPageBodyHeight() {
  if (!bodyEl.value) return 0
  // clientHeight is the CSS fixed height (set below as 238mm equivalent)
  return bodyEl.value.clientHeight
}

/**
 * Check if any top-level child nodes overflow the page body.
 * Returns an array of overflowing nodes (not yet moved).
 */
function collectOverflowNodes() {
  if (!bodyEl.value) return []
  const maxH = getPageBodyHeight()
  if (!maxH) return []

  const overflowing = []
  const children = Array.from(bodyEl.value.childNodes)

  for (const child of children) {
    if (child.nodeType === Node.TEXT_NODE) {
      // Wrap bare text nodes so we can measure them
      const rect = getRangeRect(child)
      if (rect && rect.bottom > bodyEl.value.getBoundingClientRect().bottom + 2) {
        overflowing.push(child)
      }
    } else if (child.nodeType === Node.ELEMENT_NODE) {
      const childRect  = child.getBoundingClientRect()
      const parentRect = bodyEl.value.getBoundingClientRect()
      if (childRect.bottom > parentRect.bottom + 2) {
        overflowing.push(child)
      }
    }
  }
  return overflowing
}

function getRangeRect(textNode) {
  try {
    const range = document.createRange()
    range.selectNode(textNode)
    return range.getBoundingClientRect()
  } catch {
    return null
  }
}

/**
 * Called after any content change.
 * If overflowing nodes found, emit them.
 */
function checkAndEmitOverflow() {
  if (!bodyEl.value) return
  // Wait for next paint so layout is complete
  requestAnimationFrame(() => {
    const nodes = collectOverflowNodes()
    if (nodes.length > 0) {
      // Clone + remove from this page, emit HTML to parent
      const htmlChunks = nodes.map(n => {
        if (n.nodeType === Node.TEXT_NODE) {
          const wrapper = document.createElement('p')
          wrapper.textContent = n.textContent
          return wrapper.outerHTML
        }
        return n.outerHTML
      })
      // Remove from DOM
      nodes.forEach(n => n.parentNode?.removeChild(n))
      // Sync cleaned content back
      syncContent()
      // Tell parent about the overflow HTML
      emit('overflow-nodes', htmlChunks.join(''))
    }
  })
}

// ─── Event handlers ─────────────────────────────────

function onFocus() { isActive.value = true }
function onBlur()  { isActive.value = false }

function onInput() {
  syncContent()
  checkAndEmitOverflow()
}

function onKeydown(e) {
  // TAB → spaces
  if (e.key === 'Tab') {
    e.preventDefault()
    document.execCommand('insertText', false, '    ')
    syncContent()
    return
  }

  // BACKSPACE at start → merge with previous page
  if (e.key === 'Backspace') {
    const sel = window.getSelection()
    if (sel?.rangeCount > 0) {
      const range = sel.getRangeAt(0)
      if (range.collapsed && range.startOffset === 0 && isAtBodyStart(range)) {
        e.preventDefault()
        emit('merge-with-prev')
        return
      }
    }
  }
}

function onPaste(e) {
  // Let browser paste, then ONLY sync + check overflow
  // Do NOT trigger on keydown — paste event fires separately
  setTimeout(() => {
    syncContent()
    checkAndEmitOverflow()
  }, 0)
}

function onCut(e) {
  // Cut only REMOVES content — can never cause overflow
  setTimeout(() => syncContent(), 0)
}

function onBodyClick(e) {
  // Open mermaid modal on diagram click
  const wrap = e.target.closest('.mermaid-wrap')
  if (!wrap) return
  e.preventDefault()
  e.stopPropagation()
  modal.value = {
    open:   true,
    code:   decodeURIComponent(wrap.dataset.diagram || ''),
    nodeId: wrap.id,
    error:  '',
    saving: false
  }
}

// ─── Modal ──────────────────────────────────────────
function closeModal() { modal.value.open = false }

async function saveModal() {
  modal.value.saving = true
  modal.value.error  = ''
  const code = modal.value.code.trim()
  try {
    const mermaid = (await import('mermaid')).default
    mermaid.initialize({ startOnLoad: false, theme: 'neutral', securityLevel: 'loose' })
    const { svg } = await mermaid.render('mmd-edit-' + Date.now(), code)
    const wrapEl = bodyEl.value?.querySelector(`#${modal.value.nodeId}`)
    if (wrapEl) {
      wrapEl.dataset.diagram  = encodeURIComponent(code)
      wrapEl.dataset.rendered = '1'
      wrapEl.innerHTML        = svg
    }
    syncContent()
    modal.value.open = false
  } catch (err) {
    modal.value.error = err.message
  } finally {
    modal.value.saving = false
  }
}

// ─── Helpers ────────────────────────────────────────
function isAtBodyStart(range) {
  if (range.startOffset > 0) return false
  let node = range.startContainer
  while (node && node !== bodyEl.value) {
    if (node.previousSibling) return false
    node = node.parentNode
  }
  return node === bodyEl.value
}

// ─── Mermaid rendering ───────────────────────────────
async function renderDiagrams() {
  if (!bodyEl.value) return
  const mermaid = (await import('mermaid')).default
  mermaid.initialize({ startOnLoad: false, theme: 'neutral', securityLevel: 'loose' })
  const nodes = bodyEl.value.querySelectorAll('.mermaid-wrap[data-diagram]:not([data-rendered])')
  for (const node of nodes) {
    const code = decodeURIComponent(node.dataset.diagram)
    try {
      const id = (node.id || 'mmd-' + Math.random().toString(36).slice(2, 8))
      const { svg } = await mermaid.render(id + '-svg', code)
      node.innerHTML = svg
      node.dataset.rendered = '1'
    } catch (err) {
      node.innerHTML = `<pre style="color:red;font-size:11px">[Diagram error]\n${err.message}</pre>`
    }
  }
}

// ─── External content watcher ────────────────────────
// Only update DOM when content comes from OUTSIDE (AI, restore)
// Guard against our own syncContent() emissions
let _ignoreNext = false

watch(() => props.page.content, async (newVal) => {
  if (!bodyEl.value) return
  if (_ignoreNext) { _ignoreNext = false; return }
  if (bodyEl.value.innerHTML === newVal) return

  const focused = document.activeElement === bodyEl.value
  const caret   = focused ? saveCaret() : null

  bodyEl.value.innerHTML = newVal
  await nextTick()
  await renderDiagrams()

  if (caret) restoreCaret(caret)
})

// syncContent — sets guard so the watcher ignores our own emissions
function syncContent() {
  if (!bodyEl.value) return
  _ignoreNext = true
  emit('update:content', bodyEl.value.innerHTML)
}

// ─── Caret save / restore ────────────────────────────
function saveCaret() {
  const sel = window.getSelection()
  if (!sel?.rangeCount) return null
  const r = sel.getRangeAt(0)
  return {
    start: offsetOf(r.startContainer, r.startOffset),
    end:   offsetOf(r.endContainer,   r.endOffset)
  }
}
function restoreCaret({ start, end }) {
  try {
    const sel = window.getSelection()
    const s = nodeAt(start), e = nodeAt(end)
    if (!s || !e) return
    const r = document.createRange()
    r.setStart(s.node, s.off)
    r.setEnd(e.node, e.off)
    sel.removeAllRanges()
    sel.addRange(r)
  } catch {}
}
function offsetOf(node, offset) {
  const walker = document.createTreeWalker(bodyEl.value, NodeFilter.SHOW_TEXT)
  let total = 0, cur
  while ((cur = walker.nextNode())) {
    if (cur === node) return total + offset
    total += cur.textContent.length
  }
  return total
}
function nodeAt(target) {
  const walker = document.createTreeWalker(bodyEl.value, NodeFilter.SHOW_TEXT)
  let total = 0, cur
  while ((cur = walker.nextNode())) {
    const len = cur.textContent.length
    if (total + len >= target) return { node: cur, off: target - total }
    total += len
  }
  return null
}

// ─── Mount ──────────────────────────────────────────
onMounted(async () => {
  if (!bodyEl.value) return
  bodyEl.value.innerHTML = props.page.content || ''
  await nextTick()
  await renderDiagrams()
})

// ─── Exposed API ────────────────────────────────────
defineExpose({
  focusEnd() {
    if (!bodyEl.value) return
    bodyEl.value.focus()
    const r = document.createRange()
    r.selectNodeContents(bodyEl.value)
    r.collapse(false)
    const sel = window.getSelection()
    sel.removeAllRanges()
    sel.addRange(r)
  },
  focusStart() {
    if (!bodyEl.value) return
    bodyEl.value.focus()
    const r = document.createRange()
    r.setStart(bodyEl.value, 0)
    r.collapse(true)
    const sel = window.getSelection()
    sel.removeAllRanges()
    sel.addRange(r)
  },
  /** Append AI-generated HTML, then push overflow to next page */
  appendHTML(html) {
    if (!bodyEl.value) return
    bodyEl.value.innerHTML += html
    syncContent()
    nextTick(async () => {
      await renderDiagrams()
      checkAndEmitOverflow()
    })
  }
})
</script>

<style scoped>
/* ─── A4 Page shell ──────────────────────────────── */
.a4-page {
  /* Standard A4 at 96dpi */
  width: 210mm;
  /* Height is EXACTLY A4 — content overflows into next page */
  height: 297mm;
  background: var(--paper, #faf9f7);
  margin: 0 auto 16px;
  box-shadow: 0 2px 20px rgba(0,0,0,0.13), 0 1px 4px rgba(0,0,0,0.05);
  border-radius: 2px;
  display: flex;
  flex-direction: column;
  position: relative;
  /* NO overflow:hidden on the page itself — clipping is on page-body */
  overflow: visible;
  flex-shrink: 0;
}

.a4-page.is-active {
  outline: 2px solid var(--accent, #ff6b35);
  outline-offset: 2px;
  box-shadow: 0 4px 28px rgba(255,107,53,0.18);
}

/* ─── Delete button ──────────────────────────────── */
.delete-page-btn {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: #fee2e2;
  border: 1px solid #fca5a5;
  color: #dc2626;
  font-size: 0.8rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.15s, background 0.15s;
  z-index: 10;
}
.a4-page:hover .delete-page-btn {
  opacity: 1;
  pointer-events: auto;
}
.delete-page-btn:hover {
  background: #dc2626;
  color: #fff;
  border-color: #dc2626;
}

/* ─── Page body ──────────────────────────────────── */
.page-body {
  /*
   * FIXED height = A4 total (297mm) − top padding (25mm) − bottom padding (20mm) − footer (14mm)
   * = 238mm ≈ 899px at 96dpi
   * overflow:hidden clips content that doesn't fit.
   * The overflow is detected via getBoundingClientRect and moved to next page.
   */
  height: 252mm;
  overflow: hidden;
  flex-shrink: 0;

  padding: 15mm 20mm 0;
  outline: none;
  color: var(--paper-text, #1a1a1e);
  font-family: 'Georgia', 'Times New Roman', serif;
  font-size: 11pt;
  line-height: 1.75;
  caret-color: var(--accent, #ff6b35);
  word-break: break-word;
  /* Prevent browser from adding extra height to contenteditable */
  box-sizing: border-box;
}

/* ─── Typography ─────────────────────────────────── */
.page-body :deep(h1) {
  font-family: 'Instrument Serif', serif;
  font-size: 26pt; font-weight: normal;
  color: var(--paper-text); margin: 0 0 14px; line-height: 1.2;
}
.page-body :deep(h2) {
  font-family: 'Instrument Serif', serif;
  font-size: 18pt; font-weight: normal;
  color: var(--paper-text); margin: 28px 0 10px;
  border-bottom: 2px solid #ff6b35; padding-bottom: 6px;
}
.page-body :deep(h3) {
  font-size: 13pt; font-weight: 700; margin: 20px 0 8px; color: var(--paper-text);
}
.page-body :deep(p)  { margin: 0 0 12px; text-align: justify; hyphens: auto; }
.page-body :deep(strong) { font-weight: 700; }
.page-body :deep(em)     { font-style: italic; }
.page-body :deep(ul),
.page-body :deep(ol)     { padding-left: 22px; margin: 0 0 12px; }
.page-body :deep(li)     { margin-bottom: 5px; }
.page-body :deep(blockquote) {
  border-left: 3px solid #ff6b35; margin: 14px 0;
  padding: 8px 16px; color: var(--paper-muted, #6b6b75); font-style: italic;
}
.page-body :deep(code) {
  font-family: 'JetBrains Mono', monospace; font-size: 0.85em;
  background: #f0ede8; padding: 1px 5px; border-radius: 3px;
}
.page-body :deep(pre) {
  background: #f0ede8; padding: 12px 16px;
  border-radius: 6px; overflow-x: auto; margin: 14px 0;
}
.page-body :deep(a) { color: var(--accent, #ff6b35); }

/* ─── Mermaid diagrams ───────────────────────────── */
.page-body :deep(.mermaid-wrap) {
  background: #fff;
  border: 2px dashed #d1d5db;
  border-radius: 8px;
  padding: 16px; margin: 16px 0;
  text-align: center;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
  position: relative;
  user-select: none;
  -webkit-user-select: none;
}
.page-body :deep(.mermaid-wrap:hover) {
  border-color: var(--accent, #ff6b35);
  background: #fffaf8;
}
.page-body :deep(.mermaid-wrap::after) {
  content: '✏️ Click to edit';
  position: absolute; top: 6px; right: 10px;
  font-size: 0.72rem; color: var(--accent, #ff6b35);
  font-family: 'Inter', sans-serif;
  opacity: 0; transition: opacity 0.15s; pointer-events: none;
}
.page-body :deep(.mermaid-wrap:hover::after) { opacity: 1; }

/* ─── References ─────────────────────────────────── */
.page-body :deep(.references) { margin-top: 32px; border-top: 2px solid #ddd; padding-top: 16px; }
.page-body :deep(.references h2) { font-size: 16pt; margin-bottom: 12px; border-bottom: none; }
.page-body :deep(.references ol) { padding-left: 20px; }
.page-body :deep(.references li) { font-size: 9.5pt; margin-bottom: 6px; line-height: 1.5; }

/* ─── Footer ─────────────────────────────────────── */
.page-footer {
  height: 8mm;
  flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  border-top: 1px solid #e0ddd8;
  background: var(--paper, #faf9f7);
}
.page-num {
  font-family: 'JetBrains Mono', monospace;
  font-size: 8.5pt; color: var(--paper-muted, #6b6b75);
}

/* ─── Mermaid modal ──────────────────────────────── */
.mermaid-backdrop {
  position: fixed; inset: 0;
  background: rgba(0,0,0,0.6); backdrop-filter: blur(4px);
  display: flex; align-items: center; justify-content: center;
  z-index: 9999;
}
.mermaid-modal {
  background: var(--bg-1, #1c1c20);
  border: 1px solid var(--border, #28282e);
  border-radius: 12px;
  width: min(680px, 92vw);
  display: flex; flex-direction: column;
  overflow: hidden;
}
.mermaid-modal-head {
  display: flex; align-items: center; justify-content: space-between;
  padding: 16px 20px; border-bottom: 1px solid var(--border, #28282e);
}
.mermaid-modal-title {
  font-family: 'Instrument Serif', serif;
  font-size: 1.25rem; color: var(--accent, #ff6b35);
}
.close-btn {
  background: none; border: none; cursor: pointer;
  color: var(--text-1, #a8a8b0); font-size: 1rem; padding: 4px 8px; border-radius: 4px;
}
.close-btn:hover { background: var(--bg-3, #242428); color: var(--text-0, #f0f0f2); }
.mermaid-modal-body { padding: 20px; display: flex; flex-direction: column; gap: 10px; }
.hint-text { font-size: 0.82rem; color: var(--text-2, #606068); }
.mermaid-editor {
  width: 100%; height: 240px;
  background: var(--bg-0, #0c0c0e);
  border: 1px solid var(--border, #28282e); border-radius: 8px;
  color: var(--text-0, #f0f0f2);
  font-family: 'JetBrains Mono', monospace; font-size: 0.88rem;
  line-height: 1.6; padding: 12px; resize: vertical;
}
.mermaid-editor:focus { outline: none; border-color: var(--accent, #ff6b35); }
.mermaid-error {
  background: #fee2e2; border: 1px solid #fca5a5;
  border-radius: 6px; padding: 8px 12px;
  color: #dc2626; font-size: 0.82rem;
  font-family: 'JetBrains Mono', monospace;
}
.mermaid-modal-foot {
  display: flex; justify-content: flex-end; gap: 8px;
  padding: 14px 20px; border-top: 1px solid var(--border, #28282e);
}

@media print {
  .a4-page { box-shadow: none; margin: 0; page-break-after: always; }
  .delete-page-btn { display: none; }
}
</style>