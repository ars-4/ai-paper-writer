<template>
  <div class="chat-view">
    <div class="chat-scroll" ref="scrollEl">
      <div v-if="!ws.messages.length" class="chat-empty">
        <div class="empty-icon">🤖</div>
        <h3>Chat with Research Forge</h3>
        <p>Ask questions, request changes, or generate content. Attach .txt files for context.</p>
      </div>
      <ChatMessage
        v-for="(msg, i) in ws.messages"
        :key="i"
        :msg="msg"
      />
    </div>
    <div class="input-wrap">
      <ChatInput />
    </div>
  </div>
</template>

<script setup>
import { ref, watch, nextTick } from 'vue'
import { useWorkspaceStore } from '@/stores/workspace'
import ChatMessage from '@/components/ChatMessage.vue'
import ChatInput from '@/components/ChatInput.vue'

const ws = useWorkspaceStore()
const scrollEl = ref(null)

watch(() => ws.messages.length, () => {
  nextTick(() => {
    if (scrollEl.value) scrollEl.value.scrollTop = scrollEl.value.scrollHeight
  })
})
</script>

<style scoped>
.chat-view {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--bg-0);
  width: 100% !important;
}

.chat-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 24px;
  /* max-width: 820px; */
  width: 100%;
  /* margin: 0 auto; */
}

.input-wrap {
  /* max-width: 820px; */
  width: 100%;
  /* margin: 0 auto; */
  padding: 0 24px 8px;
}

.chat-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 50vh;
  text-align: center;
  gap: 12px;
  color: var(--text-1);
}

.empty-icon { font-size: 3rem; }
h3 { font-family: 'Instrument Serif', serif; font-size: 1.6rem; font-weight: normal; }
p  { font-size: 0.9rem; color: var(--text-2); max-width: 380px; line-height: 1.5; }
</style>
