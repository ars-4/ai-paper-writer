<template>
  <div class="msg" :class="msg.role">
    <div class="msg-meta">
      <span class="msg-role">{{ label }}</span>
      <span v-if="msg.model" class="msg-model">{{ msg.model }}</span>
      <span class="msg-time">{{ time }}</span>
    </div>
    <div class="msg-body">
      <div v-if="msg.searching" class="search-row">
        <span class="search-spinner"></span>
        <span class="search-text">Searching: {{ msg.searchTopic }}…</span>
      </div>
      <div v-else class="msg-content" v-html="rendered"></div>
      <div v-if="msg.files && msg.files.length" class="msg-files">
        <span v-for="f in msg.files" :key="f.name" class="file-chip">📄 {{ f.name }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { marked } from 'marked'

const props = defineProps({
  msg: { type: Object, required: true }
})

const ROLE_LABELS = { user: 'You', assistant: 'AI', system: 'System' }

const label = computed(() => ROLE_LABELS[props.msg.role] ?? props.msg.role)

const time = computed(() => {
  if (!props.msg.created_at) return ''
  return new Date(props.msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
})

const rendered = computed(() => {
  if (!props.msg.content) return ''
  return marked.parse(props.msg.content, { breaks: true, gfm: true })
})
</script>

<style scoped>
.msg {
  display: flex;
  flex-direction: column;
  gap: 6px;
  animation: msgin 0.2s ease-out;
  padding: 14px 0;
  border-bottom: 1px solid var(--border-soft);
}

.msg:last-child { border-bottom: none; }

.msg-meta {
  display: flex;
  align-items: center;
  gap: 8px;
}

.msg-role {
  font-size: 0.78rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.msg.user    .msg-role { color: var(--accent); }
.msg.assistant .msg-role { color: var(--success); }
.msg.system  .msg-role { color: var(--warning); }

.msg-model {
  font-size: 0.72rem;
  color: var(--text-2);
  background: var(--bg-3);
  padding: 1px 6px;
  border-radius: 3px;
}

.msg-time {
  font-size: 0.72rem;
  color: var(--text-2);
  margin-left: auto;
}

.msg-body {
  background: var(--bg-2);
  border-radius: 8px;
  padding: 12px 14px;
  border-left: 3px solid transparent;
  line-height: 1.65;
}

.msg.user      .msg-body { border-left-color: var(--accent); }
.msg.assistant .msg-body { border-left-color: var(--success); }
.msg.system    .msg-body { border-left-color: var(--warning); background: var(--bg-1); }

.msg-content :deep(p) { margin: 0 0 8px; font-size: 0.9rem; }
.msg-content :deep(p:last-child) { margin-bottom: 0; }
.msg-content :deep(code) {
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.82rem;
  background: var(--bg-0);
  padding: 1px 5px;
  border-radius: 3px;
}
.msg-content :deep(pre) {
  background: var(--bg-0);
  padding: 10px 12px;
  border-radius: 6px;
  overflow-x: auto;
  font-size: 0.82rem;
  margin: 8px 0;
}
.msg-content :deep(strong) { font-weight: 600; }

/* Search indicator */
.search-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.search-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid var(--text-2);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
  flex-shrink: 0;
}

.search-text {
  font-size: 0.85rem;
  color: var(--text-1);
  font-style: italic;
  animation: pulse 1.5s ease-in-out infinite;
}

/* File attachments */
.msg-files {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.file-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.78rem;
  background: var(--bg-3);
  border: 1px solid var(--border);
  padding: 3px 8px;
  border-radius: 4px;
  color: var(--text-1);
}
</style>
