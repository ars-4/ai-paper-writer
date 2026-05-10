import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useDbStore = defineStore('db', () => {
  const db = ref(null)
  const ready = ref(false)

  async function getSQL() {
    if (typeof window.initSqlJs === 'undefined') {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/sql.js@1.10.3/dist/sql-asm.js';
      document.head.appendChild(script);

      await new Promise((resolve) => {
        script.onload = resolve;
      });
    }

    const SQL = await window.initSqlJs({
      locateFile: f => `https://cdn.jsdelivr.net/npm/sql.js@1.10.3/dist/${f}`
    });

    return SQL;
  }

  async function init() {
    const SQL = await getSQL();

    const saved = localStorage.getItem('rf_db')
    if (saved) {
      db.value = new SQL.Database(new Uint8Array(JSON.parse(saved)))
    } else {
      db.value = new SQL.Database()
      db.value.run(`
        CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT);
        CREATE TABLE chats (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          title TEXT DEFAULT 'New Chat',
          created_at TEXT,
          branch TEXT DEFAULT 'main'
        );
        CREATE TABLE pages (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          chat_id INTEGER,
          page_index INTEGER,
          content TEXT
        );
        CREATE TABLE messages (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          chat_id INTEGER,
          role TEXT,
          content TEXT,
          model TEXT,
          files TEXT DEFAULT '[]',
          created_at TEXT
        );
        CREATE TABLE versions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          chat_id INTEGER,
          branch TEXT,
          snapshot TEXT,
          message TEXT,
          created_at TEXT
        );
      `)
    }
    ready.value = true
  }

  function persist() {
    const data = db.value.export()
    localStorage.setItem('rf_db', JSON.stringify(Array.from(data)))
  }

  function getSetting(key, fallback = null) {
    const r = db.value.exec('SELECT value FROM settings WHERE key=?', [key])
    if (!r.length || !r[0].values.length) return fallback
    try { return JSON.parse(r[0].values[0][0]) } catch { return r[0].values[0][0] }
  }

  function setSetting(key, value) {
    db.value.run('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)', [key, JSON.stringify(value)])
    persist()
  }

  function getAllSettings() {
    const r = db.value.exec('SELECT key,value FROM settings')
    const out = {}
    if (r.length) {
      r[0].values.forEach(([k, v]) => {
        try { out[k] = JSON.parse(v) } catch { out[k] = v }
      })
    }
    return out
  }

  function getChats() {
    const r = db.value.exec('SELECT id,title,created_at,branch FROM chats ORDER BY id DESC')
    if (!r.length) return []
    return r[0].values.map(([id, title, created_at, branch]) => ({ id, title, created_at, branch }))
  }

  function createChat(title = 'New Chat') {
    const now = new Date().toISOString()
    db.value.run('INSERT INTO chats(title,created_at,branch) VALUES(?,?,?)', [title, now, 'main'])
    const id = db.value.exec('SELECT last_insert_rowid()')[0].values[0][0]
    // Insert first blank page
    db.value.run('INSERT INTO pages(chat_id,page_index,content) VALUES(?,?,?)', [
      id, 0,
      '<h1>Untitled Document</h1><p>Start writing or use <strong>Generate Paper</strong> to get started.</p>'
    ])
    persist()
    return id
  }

  function updateChatTitle(chatId, title) {
    db.value.run('UPDATE chats SET title=? WHERE id=?', [title, chatId])
    persist()
  }

  function getPages(chatId) {
    const r = db.value.exec('SELECT page_index,content FROM pages WHERE chat_id=? ORDER BY page_index', [chatId])
    if (!r.length) return [{ content: '' }]
    return r[0].values.map(([i, c]) => ({ index: i, content: c }))
  }

  function savePages(chatId, pages) {
    db.value.run('DELETE FROM pages WHERE chat_id=?', [chatId])
    pages.forEach((p, i) => {
      db.value.run('INSERT INTO pages(chat_id,page_index,content) VALUES(?,?,?)', [chatId, i, p.content])
    })
    persist()
  }

  function getMessages(chatId) {
    const r = db.value.exec(
      'SELECT role,content,model,files,created_at FROM messages WHERE chat_id=? ORDER BY id',
      [chatId]
    )
    if (!r.length) return []
    return r[0].values.map(([role, content, model, files, created_at]) => ({
      role, content, model,
      files: JSON.parse(files || '[]'),
      created_at
    }))
  }

  function insertMessage(chatId, { role, content, model = '', files = [] }) {
    const now = new Date().toISOString()
    db.value.run(
      'INSERT INTO messages(chat_id,role,content,model,files,created_at) VALUES(?,?,?,?,?,?)',
      [chatId, role, content, model, JSON.stringify(files), now]
    )
    persist()
  }

  function getVersions(chatId) {
    const r = db.value.exec(
      'SELECT id,branch,snapshot,message,created_at FROM versions WHERE chat_id=? ORDER BY id DESC',
      [chatId]
    )
    if (!r.length) return []
    return r[0].values.map(([id, branch, snapshot, message, created_at]) => ({
      id, branch, snapshot: JSON.parse(snapshot), message, created_at
    }))
  }

  function saveVersion(chatId, { branch, pages, message }) {
    const now = new Date().toISOString()
    db.value.run(
      'INSERT INTO versions(chat_id,branch,snapshot,message,created_at) VALUES(?,?,?,?,?)',
      [chatId, branch, JSON.stringify(pages), message, now]
    )
    persist()
  }

  function deleteChat(chatId) {
    db.value.run('DELETE FROM messages WHERE chat_id=?', [chatId])
    db.value.run('DELETE FROM pages WHERE chat_id=?', [chatId])
    db.value.run('DELETE FROM versions WHERE chat_id=?', [chatId])
    db.value.run('DELETE FROM chats WHERE id=?', [chatId])
    persist()
  }

  return {
    db, ready,
    init, persist,
    getSetting, setSetting, getAllSettings,
    getChats, createChat, updateChatTitle,
    getPages, savePages,
    getMessages, insertMessage,
    getVersions, saveVersion, deleteChat
  }
})
