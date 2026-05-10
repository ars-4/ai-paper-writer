import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { useDbStore } from './db'

const DEFAULTS = {
  userName: 'Researcher',
  ollamaUrl: 'http://localhost:11434',
  planningModel: 'llama3.2:latest',
  generationModel: 'llama3.2:latest',
  workflowMode: 'sequential',
  systemPrompt:
    'You are an expert research assistant. Write comprehensive, well-structured academic content. ' +
    'When beneficial, include ```mermaid code blocks for flowcharts, system diagrams, or sequence diagrams. ' +
    'Always maintain academic tone and cite key concepts.',
  maxPages: 20,
  maxTokens: 2000,
  localLinks: [],
  webSearch: false,
  wikipedia: true
}

export const useSettingsStore = defineStore('settings', () => {
  const data = ref({ ...DEFAULTS })

  function load() {
    const db = useDbStore()
    const saved = db.getAllSettings()
    if (Object.keys(saved).length) {
      data.value = { ...DEFAULTS, ...saved }
    }
  }

  function save() {
    const db = useDbStore()
    Object.entries(data.value).forEach(([k, v]) => db.setSetting(k, v))
  }

  function reset() {
    data.value = { ...DEFAULTS }
    save()
  }

  return { data, load, save, reset }
})
