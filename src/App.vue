<template>
  <div id="rf-app" :data-theme="ws.theme" @mousemove="onMouseMove" @mouseup="ws.stopResize">
    <AppSidebar />
    <div class="rf-main">
      <AppTopBar ref="topBarRef" />
      <EditorView   v-show="ws.view === 'editor'"   ref="editorRef" />
      <ChatView     v-show="ws.view === 'chat'"      />
      <VersionsView v-show="ws.view === 'versions'"  />
    </div>
    <SettingsModal v-if="ws.showSettings" />
  </div>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue'
import { useDbStore }          from '@/stores/db'
import { useSettingsStore }    from '@/stores/settings'
import { useWorkspaceStore }   from '@/stores/workspace'
import { setEditorRef }        from '@/services/generation'
import AppSidebar    from '@/components/AppSidebar.vue'
import AppTopBar     from '@/components/AppTopBar.vue'
import EditorView    from '@/views/EditorView.vue'
import ChatView      from '@/views/ChatView.vue'
import VersionsView  from '@/views/VersionsView.vue'
import SettingsModal from '@/components/SettingsModal.vue'

const db       = useDbStore()
const settings = useSettingsStore()
const ws       = useWorkspaceStore()

const editorRef = ref(null)
const topBarRef = ref(null)

onMounted(async () => {
  await db.init()
  settings.load()
  ws.loadHistory()

  if (ws.chatHistory.length) {
    ws.openChat(ws.chatHistory[0].id)
  } else {
    ws.createChat()
  }
})

// Wire EditorView ref into generation service whenever it becomes available
watch(editorRef, (val) => {
  if (val) setEditorRef(val)
}, { immediate: true })

function onMouseMove(e) {
  ws.handleMouseMove(e.clientX)
}
</script>

<style scoped>
#rf-app {
  display: flex;
  height: 100vh;
  overflow: hidden;
  background: var(--bg-0);
  width: 100%;
}

.rf-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
</style>