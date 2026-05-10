<template>
  <div class="versions-view">
    <div class="versions-head">
      <h2>Version History</h2>
      <button class="btn btn-primary btn-sm" @click="ws.saveSnapshot()">
        💾 Save snapshot now
      </button>
    </div>

    <div class="versions-list">
      <div v-if="!ws.versions.length" class="empty">
        <p>🕒 No snapshots yet.</p>
        <p class="sub">Click "Save snapshot" in the top bar or here to create your first version.</p>
      </div>

      <TransitionGroup name="version-list" tag="div">
        <div
          v-for="v in ws.versions"
          :key="v.id"
          class="version-card"
        >
          <div class="vc-left">
            <div class="vc-branch">🌿 {{ v.branch }}</div>
            <div class="vc-message">{{ v.message }}</div>
            <div class="vc-time">{{ fmtDateFull(v.created_at) }}</div>
          </div>
          <div class="vc-right">
            <div class="vc-pages">{{ v.snapshot?.length ?? 0 }} page{{ v.snapshot?.length !== 1 ? 's' : '' }}</div>
            <button class="btn btn-sm" @click="restore(v.id)">↩️ Restore</button>
          </div>
        </div>
      </TransitionGroup>
    </div>
  </div>
</template>

<script setup>
import { useWorkspaceStore } from '@/stores/workspace'

const ws = useWorkspaceStore()

function fmtDateFull(iso) {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit'
  })
}

function restore(id) {
  if (confirm('Restore this version? Your current document will be saved as a snapshot first.')) {
    ws.restoreVersion(id)
  }
}
</script>

<style scoped>
.versions-view {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--bg-0);
}

.versions-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24px 32px 0;
}

.versions-head h2 {
  font-family: 'Instrument Serif', serif;
  font-size: 1.6rem;
  font-weight: normal;
}

.versions-list {
  flex: 1;
  overflow-y: auto;
  padding: 20px 32px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  /* max-width: 900px; */
  width: 100%;
}

.empty {
  color: var(--text-2);
  padding: 48px 0;
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.empty p { font-size: 1rem; }
.empty .sub { font-size: 0.85rem; opacity: 0.7; }

/* Version card */
.version-card {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  background: var(--bg-1);
  border: 1px solid var(--border);
  border-left: 4px solid var(--accent);
  border-radius: 8px;
  padding: 16px 20px;
  transition: box-shadow 0.15s;
}

.version-card:hover { box-shadow: 0 2px 12px rgba(0,0,0,0.08); }

.vc-left { display: flex; flex-direction: column; gap: 4px; }

.vc-branch {
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--accent);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.vc-message {
  font-size: 0.95rem;
  color: var(--text-0);
  font-weight: 500;
}

.vc-time {
  font-size: 0.78rem;
  color: var(--text-2);
}

.vc-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  flex-shrink: 0;
}

.vc-pages {
  font-size: 0.78rem;
  color: var(--text-2);
}

/* Transition */
.version-list-enter-active, .version-list-leave-active { transition: all 0.2s; }
.version-list-enter-from, .version-list-leave-to { opacity: 0; transform: translateY(-8px); }
</style>
