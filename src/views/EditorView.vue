<template>
  <div class="editor-view">
    <!-- Canvas panel -->
    <section class="canvas-panel" :style="{ width: ws.panelRatio + '%' }">
      <div class="canvas-scroll" ref="canvasScroll">
        <CanvasPage
          v-for="(page, i) in ws.pages"
          :key="page._id"
          :ref="el => setPageRef(el, i)"
          :page="page"
          :pageNumber="i + 1"
          :totalPages="ws.pages.length"
          @update:content="c => ws.updatePage(i, c)"
          @overflow-nodes="html => handleOverflow(i, html)"
          @delete="handleDeletePage(i)"
          @merge-with-prev="handleMergeWithPrev(i)"
        />

        <div class="add-page-zone" @click="ws.addPage">
          <span>＋ Add page</span>
        </div>
      </div>

      <div class="canvas-footer">
        <span>{{ ws.pageCount }} page{{ ws.pageCount !== 1 ? 's' : '' }}</span>
        <span class="sep">·</span>
        <span>Branch: <strong>{{ ws.currentBranch }}</strong></span>
      </div>
    </section>

    <!-- Resizer -->
    <div
      class="resizer"
      :class="{ dragging: ws.isResizing }"
      @mousedown.prevent="ws.startResize"
    ></div>

    <!-- Chat panel -->
    <section class="chat-panel" :style="{ width: (100 - ws.panelRatio) + '%' }">
      <div class="chat-scroll" ref="chatScroll">
        <div v-if="!ws.messages.length" class="chat-empty">
          <div class="chat-empty-icon">💬</div>
          <p>No messages yet.</p>
          <p class="sub">Chat here to modify, rephrase, or extend your document.</p>
        </div>
        <ChatMessage
          v-for="(msg, i) in ws.messages"
          :key="i"
          :msg="msg"
        />
      </div>
      <ChatInput />
    </section>
  </div>
</template>

<script setup>
import { ref, watch, nextTick } from 'vue'
import { useWorkspaceStore } from '@/stores/workspace'
import CanvasPage  from '@/components/CanvasPage.vue'
import ChatMessage from '@/components/ChatMessage.vue'
import ChatInput   from '@/components/ChatInput.vue'

const ws = useWorkspaceStore()

const chatScroll   = ref(null)
const canvasScroll = ref(null)
const pageRefs     = ref([])

function setPageRef(el, i) {
  pageRefs.value[i] = el
}

// ─── Auto-scroll chat on new messages ───────────────
watch(() => ws.messages.length, () => {
  nextTick(() => {
    if (chatScroll.value) chatScroll.value.scrollTop = chatScroll.value.scrollHeight
  })
})

// ─── Overflow: move excess HTML to next page ─────────
// Called when a CanvasPage reports content that overflowed its fixed height.
// We prepend the overflowed HTML to the next page (or create a new one).
async function handleOverflow(pageIndex, overflowHtml) {
  if (!overflowHtml?.trim()) return

  const nextIndex = pageIndex + 1

  if (nextIndex >= ws.pages.length) {
    // Create new page and put overflow into it
    ws.insertPageAfter(pageIndex)
  }

  await nextTick()

  // Prepend overflow HTML to the next page's content
  const nextPage    = ws.pages[nextIndex]
  const merged      = overflowHtml + (nextPage?.content || '')
  ws.updatePage(nextIndex, merged)

  await nextTick()

  // Focus start of the next page so cursor follows naturally
  const nextRef = pageRefs.value[nextIndex]
  if (nextRef?.focusStart) nextRef.focusStart()

  // Scroll next page into view smoothly
  scrollToPage(nextIndex)
}

// ─── Delete page ─────────────────────────────────────
async function handleDeletePage(pageIndex) {
  if (ws.pages.length <= 1) return
  ws.deletePage(pageIndex)
  await nextTick()
  const focusIdx = Math.min(pageIndex, ws.pages.length - 1)
  pageRefs.value[focusIdx]?.focusEnd?.()
}

// ─── Merge with previous (backspace at page start) ───
async function handleMergeWithPrev(pageIndex) {
  if (pageIndex === 0) return
  const prevContent = ws.pages[pageIndex - 1].content
  const curContent  = ws.pages[pageIndex].content
  ws.updatePage(pageIndex - 1, prevContent + curContent)
  ws.deletePage(pageIndex)
  await nextTick()
  pageRefs.value[pageIndex - 1]?.focusEnd?.()
}

// ─── Scroll helper ───────────────────────────────────
function scrollToPage(index) {
  nextTick(() => {
    if (!canvasScroll.value) return
    const pages = canvasScroll.value.querySelectorAll('.a4-page')
    pages[index]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  })
}

// ─── Exposed: AI generation appends to last page ────
defineExpose({
  appendToLastPage(html) {
    const lastIdx = ws.pages.length - 1
    const ref = pageRefs.value[lastIdx]
    if (ref?.appendHTML) {
      ref.appendHTML(html)
    } else {
      ws.appendToCanvas(html)
    }
  }
})
</script>

<style scoped>
.editor-view {
  flex: 1;
  display: flex;
  overflow: hidden;
  min-height: 0;
}

/* ─── Canvas panel ───────────────────────────────── */
.canvas-panel {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #dcdce4;
}

[data-theme="light"] .canvas-panel {
  background: #c8c8d2;
}

.canvas-scroll {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 16px 20px;
  scroll-behavior: smooth;
}

/* ─── Add page zone ──────────────────────────────── */
.add-page-zone {
  width: 210mm;
  margin: 0 auto 16px;
  height: 52px;
  border: 2px dashed var(--border, #28282e);
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-2, #606068);
  font-size: 0.85rem;
  cursor: pointer;
  transition: all 0.15s;
  user-select: none;
}
.add-page-zone:hover {
  border-color: var(--accent, #ff6b35);
  color: var(--accent, #ff6b35);
  background: var(--accent-soft, rgba(255,107,53,0.08));
}

/* ─── Canvas footer ──────────────────────────────── */
.canvas-footer {
  padding: 6px 16px;
  background: var(--bg-1, #141416);
  border-top: 1px solid var(--border, #28282e);
  font-size: 0.78rem;
  color: var(--text-2, #606068);
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.sep { color: var(--border, #28282e); }

/* ─── Resizer ────────────────────────────────────── */
.resizer {
  width: 5px;
  background: var(--border, #28282e);
  cursor: col-resize;
  flex-shrink: 0;
  transition: background 0.15s;
  position: relative;
  z-index: 1;
}
.resizer:hover,
.resizer.dragging { background: var(--accent, #ff6b35); }
/* Wider hit area */
.resizer::after {
  content: '';
  position: absolute;
  inset: 0 -6px;
}

/* ─── Chat panel ─────────────────────────────────── */
.chat-panel {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--bg-0, #0c0c0e);
  min-width: 280px;
  border-left: 1px solid var(--border, #28282e);
}

.chat-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 16px 18px;
}

/* ─── Empty state ────────────────────────────────── */
.chat-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  min-height: 220px;
  color: var(--text-2, #606068);
  text-align: center;
  gap: 8px;
}
.chat-empty-icon { font-size: 2.5rem; }
.chat-empty p    { font-size: 0.9rem; }
.chat-empty .sub { font-size: 0.8rem; opacity: 0.7; max-width: 240px; line-height: 1.5; }
</style>