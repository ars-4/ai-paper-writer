<template>
  <div class="chat-input-area">
    <!-- Attached files -->
  <TransitionGroup 
    name="chips" 
    tag="div" 
    class="attached-chips" 
    v-if="ws?.attachedFiles?.length"
  >
    <span
      v-for="(f, i) in ws.attachedFiles"
      :key="f.id" 
      class="chip"
    >
      📄 {{ f.name }}
      <button class="chip-remove" @click="removeFile(i)" title="Remove">✕</button>
    </span>
  </TransitionGroup>

    <!-- Search status banner -->
    <div v-if="ws.searchStatus && !ws.searchStatus.done" class="search-banner">
      <span class="search-spinner-sm"></span>
      Searching: <em>{{ ws.searchStatus.topic }}</em>
    </div>

    <!-- Textarea row -->
    <div class="input-row">
      <label class="attach-btn" title="Attach .txt file">
        📎
        <input
          type="file"
          multiple
          accept=".txt"
          ref="fileInput"
          style="display:none"
          @change="handleFiles"
        />
      </label>

      <textarea
        class="chat-textarea"
        v-model="text"
        ref="textareaEl"
        placeholder="Message Research Forge… (Ctrl+Enter to send)"
        rows="1"
        @keydown.ctrl.enter.prevent="send"
        @keydown.meta.enter.prevent="send"
        @input="autoResize"
      ></textarea>

      <button
        class="send-btn"
        @click="send"
        :disabled="!canSend"
        title="Send (Ctrl+Enter)"
      >
        ↑
      </button>
    </div>

    <p class="hint">Ctrl + Enter to send &nbsp;·&nbsp; 📎 to attach .txt files</p>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useWorkspaceStore } from '@/stores/workspace'
import { useSettingsStore } from '@/stores/settings'
import { callOllama } from '@/services/ollama'
import { injectMermaid, htmlifyMarkdown } from '@/services/markdown'

const ws = useSettingsStore()
const workspace = useWorkspaceStore()
const settings = useSettingsStore()

const text = ref('')
const textareaEl = ref(null)
const fileInput = ref(null)

const canSend = computed(() => text.value.trim() || workspace.attachedFiles.length)

function autoResize() {
  const el = textareaEl.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = Math.min(el.scrollHeight, 180) + 'px'
}

function removeFile(i) {
  workspace.attachedFiles.splice(i, 1)
}

async function handleFiles(e) {
  const files = Array.from(e.target.files)
  for (const f of files) {
    if (!f.name.endsWith('.txt')) continue
    const content = await f.text()
    workspace.attachedFiles.push({ 
      id: crypto.randomUUID(),
      name: f.name, 
      content 
    })
  }
  e.target.value = ''
}

async function send() {
  const msg = text.value.trim()
  const files = [...workspace.attachedFiles]
  if (!msg && !files.length) return

  text.value = ''
  workspace.attachedFiles = []
  if (textareaEl.value) textareaEl.value.style.height = 'auto'

  workspace.pushMessage('user', msg || '(files attached)', null, files)

  // Build context from attached files
  let ctx = ''
  if (files.length) {
    ctx = 'Context from attached files:\n'
    files.forEach(f => { ctx += `\n--- ${f.name} ---\n${f.content}\n` })
  }

  try {
    const reply = await callOllama(msg, settings.data.generationModel, ctx)
    const html = injectMermaid(htmlifyMarkdown(reply))
    workspace.pushMessage('assistant', reply, settings.data.generationModel)
    workspace.appendToCanvas(html)
  } catch (err) {
    workspace.pushMessage('system', `❌ ${err.message}`)
  }
}
</script>

<style scoped>
.chat-input-area {
  background: var(--bg-1);
  border-top: 1px solid var(--border);
  padding: 10px 16px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* Attached chips */
.attached-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

/* Search banner */
.search-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.82rem;
  color: var(--text-1);
  background: var(--accent-soft);
  border-radius: 6px;
  padding: 6px 12px;
}

.search-spinner-sm {
  width: 12px;
  height: 12px;
  border: 2px solid var(--text-2);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
  flex-shrink: 0;
}

/* Input row */
.input-row {
  display: flex;
  align-items: flex-end;
  gap: 8px;
}

.attach-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 8px;
  background: var(--bg-2);
  border: 1px solid var(--border);
  font-size: 1.1rem;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.15s;
}

.attach-btn:hover {
  background: var(--accent-soft);
  border-color: var(--accent);
}

.chat-textarea {
  flex: 1;
  background: var(--bg-2);
  border: 1px solid var(--border);
  border-radius: 8px;
  color: var(--text-0);
  font-family: inherit;
  font-size: 0.9rem;
  line-height: 1.5;
  padding: 8px 12px;
  resize: none;
  overflow-y: auto;
  max-height: 180px;
  transition: border-color 0.15s;
}

.chat-textarea:focus {
  outline: none;
  border-color: var(--accent);
}

.chat-textarea::placeholder { color: var(--text-2); }

.send-btn {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  background: var(--accent);
  border: none;
  color: #fff;
  font-size: 1.1rem;
  font-weight: 700;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.15s;
  display: flex;
  align-items: center;
  justify-content: center;
}

.send-btn:hover:not(:disabled) { background: var(--accent-hover); transform: scale(1.05); }
.send-btn:disabled { opacity: 0.4; cursor: not-allowed; }

.hint {
  font-size: 0.72rem;
  color: var(--text-2);
  text-align: center;
}

/* Chips transition */
.chips-enter-active, .chips-leave-active { transition: all 0.15s; }
.chips-enter-from, .chips-leave-to { opacity: 0; transform: scale(0.8); }
</style>
