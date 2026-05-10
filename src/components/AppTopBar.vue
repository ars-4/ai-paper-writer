<template>
  <header class="topbar">
    <div class="topbar-left">
      <span class="topbar-title">{{ title }}</span>
      <span v-if="ws.view === 'editor'" class="branch-badge">
        🌿 {{ ws.currentBranch }}
      </span>
    </div>

    <div class="topbar-right">
      <template v-if="ws.view === 'editor'">
        <button class="btn btn-sm" @click="ws.saveSnapshot()">💾 Snapshot</button>
        <button class="btn btn-sm" @click="showBranchDialog">🌿 Branch</button>
      </template>
      <button
        class="btn btn-primary btn-sm"
        @click="openGenerateDialog"
        :disabled="ws.generating"
      >
        <span v-if="ws.generating" class="spin-icon">⏳</span>
        <span v-else>✨</span>
        {{ ws.generating ? 'Generating…' : 'Generate Paper' }}
      </button>
    </div>

    <!-- Generate dialog -->
    <Transition name="pop">
      <div v-if="showGenDialog" class="gen-dialog" @click.self="showGenDialog = false">
        <div class="gen-box">
          <h3>Generate Research Paper</h3>
          <p>Enter your topic or paste a prompt below.</p>
          <textarea
            class="textarea"
            v-model="genTopic"
            rows="4"
            placeholder="e.g. 'The impact of quantum computing on modern cryptography'"
            @keydown.ctrl.enter.prevent="runGeneration"
            @keydown.meta.enter.prevent="runGeneration"
          ></textarea>
          <div class="gen-actions">
            <button class="btn" @click="showGenDialog = false">Cancel</button>
            <button class="btn btn-primary" @click="runGeneration" :disabled="!genTopic.trim()">
              Generate
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </header>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useWorkspaceStore } from '@/stores/workspace'
import { generatePaper, setEditorRef } from '@/services/generation'

const ws = useWorkspaceStore()

const showGenDialog = ref(false)
const genTopic      = ref('')

const title = computed(() => ({
  editor:   '📄 Document Editor',
  chat:     '💬 Chat',
  versions: '🕒 Version History'
}[ws.view] ?? 'Research Forge'))

function openGenerateDialog() {
  showGenDialog.value = true
}

async function runGeneration() {
  if (!genTopic.value.trim()) return
  showGenDialog.value = false
  await generatePaper(genTopic.value.trim())
  genTopic.value = ''
}

function showBranchDialog() {
  const name = prompt('New branch name:', `branch-${Date.now()}`)
  if (name?.trim()) ws.createBranch(name.trim())
}

// Allow parent (App.vue) to pass the EditorView ref
// so generation can use its appendToLastPage method
defineExpose({ setEditorRef })
</script>

<style scoped>
.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
  height: 52px;
  min-height: 52px;
  background: var(--bg-1);
  border-bottom: 1px solid var(--border);
  position: relative;
}

.topbar-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.topbar-title {
  font-family: 'Instrument Serif', serif;
  font-size: 1.15rem;
}

.branch-badge {
  font-size: 0.78rem;
  background: var(--accent-soft);
  color: var(--accent);
  padding: 2px 8px;
  border-radius: 4px;
  border: 1px solid var(--accent);
}

.topbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.spin-icon {
  display: inline-block;
  animation: spin 1s linear infinite;
}

/* Generate dialog */
.gen-dialog {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.55);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 8000;
}

.gen-box {
  background: var(--bg-1);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 28px;
  width: min(520px, 90vw);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.gen-box h3 {
  font-family: 'Instrument Serif', serif;
  font-size: 1.4rem;
  color: var(--accent);
}

.gen-box p { color: var(--text-1); font-size: 0.9rem; }

.gen-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.pop-enter-active, .pop-leave-active { transition: all 0.2s; }
.pop-enter-from, .pop-leave-to { opacity: 0; }
</style>