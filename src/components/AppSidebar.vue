<template>
  <aside class="sidebar">
    <!-- Logo + Theme -->
    <div class="sidebar-head">
      <div class="logo">
        <span class="logo-icon">📝</span>
        <span>Research Forge</span>
      </div>
      <button
        class="theme-btn"
        @click="ws.toggleTheme"
        :title="ws.theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'"
      >
        {{ ws.theme === 'dark' ? '☀️' : '🌙' }}
      </button>
    </div>

    <!-- New Chat -->
    <div class="sidebar-new">
      <button class="new-chat-btn" @click="ws.createChat">
        <span class="plus">＋</span>
        New Chat
      </button>
    </div>

    <!-- Scrollable nav area -->
    <nav class="sidebar-nav">

      <!-- Views -->
      <div class="nav-group">
        <p class="nav-label">Views</p>
        <button
          class="nav-item"
          :class="{ active: ws.view === 'editor' }"
          @click="ws.view = 'editor'"
        >
          <span class="nav-icon">📄</span>
          <span class="nav-text">Editor</span>
        </button>
        <button
          class="nav-item"
          :class="{ active: ws.view === 'chat' }"
          @click="ws.view = 'chat'"
        >
          <span class="nav-icon">💬</span>
          <span class="nav-text">Chat Only</span>
        </button>
        <button
          class="nav-item"
          :class="{ active: ws.view === 'versions' }"
          @click="ws.view = 'versions'"
        >
          <span class="nav-icon">🕒</span>
          <span class="nav-text">Version History</span>
        </button>
      </div>

      <!-- Chat History -->
      <div class="nav-group">
        <p class="nav-label">Chat History</p>
        <TransitionGroup name="histlist" tag="div">
          <button
            v-for="chat in ws.chatHistory"
            :key="chat.id"
            class="nav-item history-item"
            :class="{ active: ws.currentChatId === chat.id }"
            @click="ws.openChat(chat.id)"
          >
            <span class="history-icon">💬</span>
            <span class="history-body">
              <span class="history-title">{{ chat.title }}</span>
              <span class="history-date">{{ fmtDate(chat.created_at) }}</span>
            </span>
            <span
              class="history-delete"
              @click.stop="deleteChat(chat.id)"
              title="Delete chat"
            >✕</span>
          </button>
        </TransitionGroup>
        <p v-if="!ws.chatHistory.length" class="nav-empty">No chats yet</p>
      </div>
    </nav>

    <!-- Bottom actions -->
    <div class="sidebar-foot">
      <p class="nav-label" style="padding: 8px 16px 4px;">Actions</p>
      <button class="nav-item" @click="ws.showSettings = true">
        <span class="nav-icon">⚙️</span>
        <span class="nav-text">Settings</span>
      </button>
      <button class="nav-item" @click="doExport('pdf')">
        <span class="nav-icon">📤</span>
        <span class="nav-text">Export PDF</span>
      </button>
      <button class="nav-item" @click="doExport('html')">
        <span class="nav-icon">🌐</span>
        <span class="nav-text">Export HTML</span>
      </button>
      <button class="nav-item" @click="doExport('md')">
        <span class="nav-icon">📋</span>
        <span class="nav-text">Export MD</span>
      </button>
    </div>
  </aside>
</template>

<script setup>
import { useWorkspaceStore } from '@/stores/workspace'
import { exportPdf, exportHtml, exportMarkdown } from '@/services/export'

const ws = useWorkspaceStore()

function fmtDate(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function deleteChat(id) {
  if (confirm('Delete this chat?')) ws.deleteChat(id)
}

function doExport(fmt) {
  if (fmt === 'pdf')  exportPdf(ws.pages)
  if (fmt === 'html') exportHtml(ws.pages)
  if (fmt === 'md')   exportMarkdown(ws.pages)
}
</script>

<style scoped>
/* ─── Sidebar shell ──────────────────────────────── */
.sidebar {
  width: var(--sidebar-w, 268px);
  min-width: var(--sidebar-w, 268px);
  max-width: var(--sidebar-w, 268px);
  background: var(--bg-1, #141416);
  border-right: 1px solid var(--border, #28282e);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* ─── Head ───────────────────────────────────────── */
.sidebar-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 14px 14px;
  border-bottom: 1px solid var(--border, #28282e);
  flex-shrink: 0;
}

.logo {
  font-family: 'Instrument Serif', serif;
  font-size: 1.25rem;
  color: var(--accent, #ff6b35);
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: normal;
  white-space: nowrap;
}

.logo-icon { font-size: 1.1rem; }

.theme-btn {
  background: none;
  border: 1px solid var(--border, #28282e);
  border-radius: 6px;
  padding: 5px 8px;
  cursor: pointer;
  font-size: 1rem;
  line-height: 1;
  color: var(--text-1, #a8a8b0);
  transition: background 0.15s, border-color 0.15s;
  flex-shrink: 0;
}
.theme-btn:hover {
  background: var(--bg-3, #242428);
  border-color: var(--text-2, #606068);
}

/* ─── New Chat ───────────────────────────────────── */
.sidebar-new {
  padding: 10px 12px;
  flex-shrink: 0;
}

.new-chat-btn {
  width: 100%;
  padding: 9px 14px;
  background: var(--accent, #ff6b35);
  color: #fff;
  border: none;
  border-radius: 8px;
  font-family: inherit;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  transition: background 0.15s, transform 0.1s;
  box-sizing: border-box;
}
.new-chat-btn:hover { background: #ff5722; }
.new-chat-btn:active { transform: scale(0.98); }
.plus { font-size: 1.1rem; line-height: 1; }

/* ─── Nav (scrollable) ───────────────────────────── */
.sidebar-nav {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 6px 0;
}

.nav-group {
  margin-bottom: 6px;
}

.nav-label {
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-2, #606068);
  padding: 8px 16px 4px;
  margin: 0;
  white-space: nowrap;
}

/* ─── Nav item — FULL WIDTH ──────────────────────── */
.nav-item {
  /* Reset button defaults */
  appearance: none;
  -webkit-appearance: none;
  background: none;
  border: none;
  border-radius: 0;
  font-family: inherit;
  font-size: 0.9rem;
  cursor: pointer;
  text-align: left;

  /* Full width, flex row */
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-width: 0;           /* allow children to shrink */
  padding: 9px 16px;
  color: var(--text-1, #a8a8b0);
  border-left: 3px solid transparent;
  transition: background 0.12s, color 0.12s, border-color 0.12s;
  box-sizing: border-box;
}

.nav-item:hover {
  background: var(--bg-2, #1c1c20);
  color: var(--text-0, #f0f0f2);
}

.nav-item.active {
  background: var(--accent-soft, rgba(255,107,53,0.12));
  border-left-color: var(--accent, #ff6b35);
  color: var(--accent, #ff6b35);
}

.nav-icon {
  width: 20px;
  text-align: center;
  flex-shrink: 0;
  font-size: 1rem;
}

.nav-text {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
  min-width: 0;
}

/* ─── History items ──────────────────────────────── */
.history-item {
  align-items: flex-start;
  padding: 9px 16px;
  gap: 8px;
}

.history-icon {
  font-size: 0.85rem;
  margin-top: 2px;
  flex-shrink: 0;
}

.history-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.history-title {
  display: block;
  font-size: 0.875rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  width: 100%;
  color: inherit;
  line-height: 1.3;
}

.history-delete {
  font-size: 0.75rem;
  color: var(--text-2, #606068);
  padding: 2px 4px;
  border-radius: 3px;
  opacity: 0;
  flex-shrink: 0;
  line-height: 1;
  cursor: pointer;
  transition: opacity 0.15s, color 0.15s;
}
.history-item:hover .history-delete { opacity: 1; }
.history-delete:hover { color: #dc2626; }

.history-date {
  display: block;
  font-size: 0.72rem;
  color: var(--text-2, #606068);
  line-height: 1;
}

.nav-empty {
  padding: 10px 16px;
  color: var(--text-2, #606068);
  font-size: 0.82rem;
  font-style: italic;
  margin: 0;
}

/* ─── Footer ─────────────────────────────────────── */
.sidebar-foot {
  border-top: 1px solid var(--border, #28282e);
  padding: 4px 0 8px;
  flex-shrink: 0;
}

/* ─── Transition ─────────────────────────────────── */
.histlist-enter-active,
.histlist-leave-active { transition: all 0.18s ease; }
.histlist-enter-from,
.histlist-leave-to { opacity: 0; transform: translateX(-8px); }
</style>