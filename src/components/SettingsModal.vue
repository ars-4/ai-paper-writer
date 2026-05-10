<template>
  <Teleport to="body">
    <div class="modal-backdrop" @click.self="close">
      <div class="modal-box">
        <div class="modal-head">
          <span class="modal-title">⚙️ Settings</span>
          <button class="btn btn-ghost btn-icon" @click="close">✕</button>
        </div>

        <div class="modal-body">
          <!-- Tabs -->
          <div class="tabs">
            <button
              v-for="t in tabs"
              :key="t.id"
              class="tab"
              :class="{ active: activeTab === t.id }"
              @click="activeTab = t.id"
            >
              {{ t.label }}
            </button>
          </div>

          <!-- General -->
          <div v-show="activeTab === 'general'" class="tab-panel">
            <div class="field">
              <label>Your name</label>
              <input class="input" v-model="local.userName" placeholder="Researcher" />
            </div>
            <div class="field">
              <label>Ollama URL</label>
              <input class="input" v-model="local.ollamaUrl" placeholder="http://localhost:11434" />
              <div class="field-hint">
                <button class="btn btn-sm" @click="testOllama">Test connection</button>
                <span v-if="testStatus" :class="testStatus.ok ? 'ok' : 'fail'">{{ testStatus.msg }}</span>
              </div>
            </div>
            <div class="field">
              <label>Planning model</label>
              <div class="input-with-btn">
                <input class="input" v-model="local.planningModel" list="model-list" placeholder="llama3.2:latest" />
                <button class="btn btn-sm" @click="fetchModels">↻</button>
              </div>
              <datalist id="model-list">
                <option v-for="m in availableModels" :key="m" :value="m" />
              </datalist>
            </div>
            <div class="field">
              <label>Generation model</label>
              <input class="input" v-model="local.generationModel" list="model-list" placeholder="llama3.2:latest" />
            </div>
            <div class="field">
              <label>Workflow mode</label>
              <select class="select" v-model="local.workflowMode">
                <option value="sequential">Sequential – Full roadmap then write all</option>
                <option value="iterative">Iterative – Plan each section before writing</option>
              </select>
            </div>
          </div>

          <!-- Document -->
          <div v-show="activeTab === 'document'" class="tab-panel">
            <div class="field">
              <label>System prompt</label>
              <textarea class="textarea" v-model="local.systemPrompt" rows="6" />
            </div>
            <div class="row-2">
              <div class="field">
                <label>Max pages</label>
                <input class="input" type="number" v-model.number="local.maxPages" min="1" max="200" />
              </div>
              <div class="field">
                <label>Max tokens / call</label>
                <input class="input" type="number" v-model.number="local.maxTokens" min="256" max="8192" />
              </div>
            </div>
          </div>

          <!-- Resources -->
          <div v-show="activeTab === 'resources'" class="tab-panel">
            <p class="section-desc">
              Add local URLs that the AI can reference when you're offline.
            </p>
            <div v-for="(link, i) in local.localLinks" :key="i" class="link-row">
              <input class="input" v-model="link.title" placeholder="Title / description" style="flex:1" />
              <input class="input" v-model="link.url" placeholder="http://..." style="flex:2" />
              <button class="btn btn-icon" @click="removeLink(i)">✕</button>
            </div>
            <button class="btn btn-sm" @click="addLink">+ Add local link</button>
          </div>
        </div>

        <div class="modal-foot">
          <button class="btn" @click="close">Cancel</button>
          <button class="btn btn-primary" @click="save">Save settings</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useWorkspaceStore } from '@/stores/workspace'
import { useSettingsStore } from '@/stores/settings'
import { listModels } from '@/services/ollama'

const ws = useWorkspaceStore()
const settings = useSettingsStore()

const activeTab = ref('general')
const tabs = [
  { id: 'general',   label: '🛠 General' },
  { id: 'document',  label: '📄 Document' },
  { id: 'resources', label: '🔗 Resources' }
]

const local = reactive({ ...settings.data, localLinks: [...(settings.data.localLinks || [])] })
const testStatus = ref(null)
const availableModels = ref([])

onMounted(fetchModels)

async function fetchModels() {
  availableModels.value = await listModels()
}

async function testOllama() {
  try {
    const res = await fetch(`${local.ollamaUrl}/api/tags`)
    if (res.ok) {
      testStatus.value = { ok: true, msg: '✓ Connected' }
      const data = await res.json()
      availableModels.value = (data.models || []).map(m => m.name)
    } else {
      testStatus.value = { ok: false, msg: `✗ ${res.status}` }
    }
  } catch (e) {
    testStatus.value = { ok: false, msg: '✗ Unreachable' }
  }
}

function addLink() { local.localLinks.push({ title: '', url: '' }) }
function removeLink(i) { local.localLinks.splice(i, 1) }

function save() {
  Object.assign(settings.data, local)
  settings.save()
  ws.pushMessage('system', '✅ Settings saved.')
  close()
}

function close() { ws.showSettings = false }
</script>

<style scoped>
/* Tabs */
.tabs {
  display: flex;
  gap: 4px;
  margin-bottom: 20px;
  border-bottom: 1px solid var(--border);
  padding-bottom: 0;
}

.tab {
  background: none;
  border: none;
  border-bottom: 2px solid transparent;
  margin-bottom: -1px;
  padding: 8px 14px;
  color: var(--text-1);
  font-family: inherit;
  font-size: 0.88rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s;
}

.tab:hover { color: var(--text-0); }

.tab.active {
  border-bottom-color: var(--accent);
  color: var(--accent);
}

.tab-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.row-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.field-hint {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 6px;
}

.ok   { color: var(--success); font-size: 0.85rem; font-weight: 600; }
.fail { color: var(--danger);  font-size: 0.85rem; font-weight: 600; }

.input-with-btn {
  display: flex;
  gap: 6px;
}

.section-desc {
  font-size: 0.88rem;
  color: var(--text-1);
  margin-bottom: 4px;
}

.link-row {
  display: flex;
  gap: 8px;
  align-items: center;
}

/* Footer */
.modal-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 16px 24px;
  border-top: 1px solid var(--border);
}
</style>
