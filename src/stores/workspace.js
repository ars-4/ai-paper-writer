import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { useDbStore } from './db'

let _pageIdCounter = 1
function newPageId() { return `page-${Date.now()}-${_pageIdCounter++}` }
function ensureId(page) {
  if (!page._id) page._id = newPageId()
  return page
}

export const useWorkspaceStore = defineStore('workspace', () => {
  const db = useDbStore()

  // ─── State ───────────────────────────────────────
  const theme = ref(localStorage.getItem('rf_theme') || 'dark')
  const view = ref('editor')
  const currentChatId = ref(null)
  const chatHistory = ref([])
  const pages = ref([])
  const messages = ref([])
  const versions = ref([])
  const currentBranch = ref('main')
  const panelRatio = ref(55)
  const isResizing = ref(false)
  const generating = ref(false)
  const searchStatus = ref(null)
  const attachedFiles = ref([])
  const showSettings = ref(false)

  const pageCount = computed(() => pages.value.length)

  // ─── Theme ───────────────────────────────────────
  function toggleTheme() {
    theme.value = theme.value === 'dark' ? 'light' : 'dark'
    localStorage.setItem('rf_theme', theme.value)
  }

  // ─── Chat management ─────────────────────────────
  function loadHistory() {
    chatHistory.value = db.getChats()
  }

  function createChat() {
    const id = db.createChat()
    currentChatId.value = id
    pages.value = db.getPages(id).map(ensureId)
    messages.value = []
    versions.value = []
    currentBranch.value = 'main'
    attachedFiles.value = []
    loadHistory()
    view.value = 'editor'
    return id
  }

  function openChat(id) {
    currentChatId.value = id
    pages.value = db.getPages(id).map(ensureId)
    messages.value = db.getMessages(id)
    versions.value = db.getVersions(id)
    loadHistory()
    view.value = 'editor'
  }

  // ─── Messages ─────────────────────────────────────
  function pushMessage(role, content, model = '', files = []) {
    const msg = { role, content, model, files, created_at: new Date().toISOString() }
    messages.value.push(msg)
    if (currentChatId.value) {
      db.insertMessage(currentChatId.value, msg)
      if (role === 'user' && messages.value.filter(m => m.role === 'user').length === 1) {
        const title = content.slice(0, 60) + (content.length > 60 ? '…' : '')
        db.updateChatTitle(currentChatId.value, title)
        loadHistory()
      }
    }
  }

  // ─── Pages ────────────────────────────────────────

  function updatePage(index, content) {
    if (!pages.value[index]) return
    pages.value[index] = { ...pages.value[index], content }
    _persist()
  }

  /** Insert a blank page immediately AFTER index */
  function insertPageAfter(index) {
    const blank = ensureId({ content: '' })
    pages.value.splice(index + 1, 0, blank)
    _persist()
  }

  /** Append a blank page at the end */
  function addPage() {
    pages.value.push(ensureId({ content: '' }))
    _persist()
  }

  /** Delete page at index (only if totalPages > 1) */
  function deletePage(index) {
    if (pages.value.length <= 1) return
    pages.value.splice(index, 1)
    _persist()
  }

  /** Append HTML to the last page */
  function appendToCanvas(html) {
    const last = pages.value.length - 1
    const cur = pages.value[last].content
    pages.value[last] = { ...pages.value[last], content: cur + html }
    _persist()
  }

  /** Reset to one blank page */
  function clearCanvas() {
    pages.value = [ensureId({ content: '' })]
    _persist()
  }

  function _persist() {
    db.savePages(currentChatId.value, pages.value)
  }

  // ─── Versions ─────────────────────────────────────
  function saveSnapshot(label) {
    const message = label || `Snapshot · ${new Date().toLocaleString()}`
    db.saveVersion(currentChatId.value, {
      branch: currentBranch.value,
      pages: pages.value,
      message
    })
    versions.value = db.getVersions(currentChatId.value)
    pushMessage('system', `💾 ${message}`)
  }

  function restoreVersion(versionId) {
    const v = versions.value.find(x => x.id === versionId)
    if (!v) return
    saveSnapshot('Auto-save before restore')
    pages.value = v.snapshot.map(ensureId)
    _persist()
    currentBranch.value = v.branch
    pushMessage('system', `↩️ Restored version from ${v.created_at}`)
  }

  function createBranch(name) {
    currentBranch.value = name
    saveSnapshot(`Branch "${name}" created`)
  }

  function deleteChat(chatId) {
    db.deleteChat(chatId)
    loadHistory()
    if (currentChatId.value === chatId) {
      if (chatHistory.value.length) openChat(chatHistory.value[0].id)
      else createChat()
    }
  }

  // ─── Resize ───────────────────────────────────────
  function startResize() { isResizing.value = true }
  function stopResize() { isResizing.value = false }
  function handleMouseMove(clientX) {
    if (!isResizing.value) return
    const sidebarW = 268
    const available = window.innerWidth - sidebarW
    const pct = ((clientX - sidebarW) / available) * 100
    panelRatio.value = Math.min(75, Math.max(30, pct))
  }

  return {
    theme, view, currentChatId, chatHistory,
    pages, messages, versions, currentBranch,
    panelRatio, isResizing, generating,
    searchStatus, attachedFiles, showSettings,
    pageCount,
    toggleTheme,
    loadHistory, createChat, openChat,
    pushMessage,
    updatePage, insertPageAfter, addPage, deletePage,
    appendToCanvas, clearCanvas,
    saveSnapshot, restoreVersion, createBranch,
    startResize, stopResize, handleMouseMove, deleteChat
  }
})