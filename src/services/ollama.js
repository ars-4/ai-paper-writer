import { useSettingsStore } from '@/stores/settings'

/**
 * Stream a response from Ollama, calling onChunk for each token.
 */
export async function streamOllama(prompt, model, onChunk, signal) {
  const settings = useSettingsStore()
  const { ollamaUrl, systemPrompt, maxTokens, localLinks } = settings.data

  let ctx = systemPrompt + '\n\n'
  if (localLinks?.length) {
    ctx += 'Available local resources:\n'
    localLinks.forEach(l => { ctx += `- ${l.title}: ${l.url}\n` })
    ctx += '\n'
  }

  const res = await fetch(`${ollamaUrl}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      model,
      prompt: ctx + prompt,
      stream: true,
      options: { num_predict: maxTokens }
    })
  })

  if (!res.ok) throw new Error(`Ollama: ${res.status} ${res.statusText}`)

  const reader = res.body.getReader()
  const dec = new TextDecoder()
  let full = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    const text = dec.decode(value)
    const lines = text.split('\n').filter(Boolean)
    for (const line of lines) {
      try {
        const json = JSON.parse(line)
        if (json.response) {
          full += json.response
          onChunk(json.response, full)
        }
      } catch {}
    }
  }

  return full
}

/**
 * Non-streaming call – returns full response string.
 */
export async function callOllama(prompt, model, extraContext = '') {
  const settings = useSettingsStore()
  const { ollamaUrl, systemPrompt, maxTokens, localLinks } = settings.data

  let ctx = systemPrompt + '\n\n'
  if (extraContext) ctx += extraContext + '\n\n'
  if (localLinks?.length) {
    ctx += 'Available local resources:\n'
    localLinks.forEach(l => { ctx += `- ${l.title}: ${l.url}\n` })
  }

  const res = await fetch(`${ollamaUrl}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      prompt: ctx + '\n\nUser: ' + prompt,
      stream: false,
      options: { num_predict: maxTokens }
    })
  })

  if (!res.ok) throw new Error(`Ollama: ${res.status} ${res.statusText}`)
  const data = await res.json()
  return data.response || ''
}

/**
 * List available models from Ollama.
 */
export async function listModels() {
  const settings = useSettingsStore()
  try {
    const res = await fetch(`${settings.data.ollamaUrl}/api/tags`)
    if (!res.ok) return []
    const data = await res.json()
    return (data.models || []).map(m => m.name)
  } catch {
    return []
  }
}
