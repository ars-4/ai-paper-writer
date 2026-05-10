# Research Forge

An AI-powered research paper generator built with Vue 3 + Pinia + SQLite, using Ollama as the local LLM backend.

---

## Features

- **Dual-model workflow** — a Planning model generates the outline/roadmap, a Generation model writes each section
- **A4 canvas editor** — real 210×297mm pages with fixed height, automatic overflow pagination, and page numbers
- **Mermaid diagrams** — AI auto-generates flowcharts, system designs, and sequence diagrams; click any diagram to edit the syntax
- **Chat panel** — side-by-side canvas + chat; modify, rephrase, or extend the document conversationally
- **File context** — attach `.txt` files directly in chat for offline/local context
- **Local links** — add local URLs (e.g. `192.168.0.100:8080/book.html`) with titles in Settings for offline reference
- **Version control** — git-style snapshots and branches with full restore
- **Chat history** — all chats persisted in SQLite, switchable from the sidebar
- **Dark / Light mode** — toggle in sidebar, persisted to localStorage
- **Export** — PDF (html2pdf.js), HTML (standalone), Markdown

---

## Tech Stack

| Layer | Library |
|---|---|
| UI Framework | Vue 3 (Composition API) |
| State Management | Pinia |
| Database | sql.js (SQLite in-browser) |
| LLM Backend | Ollama (local) |
| Markdown Parsing | marked |
| Diagrams | Mermaid.js |
| PDF Export | html2pdf.js |
| Build Tool | Vite 5 |

---

## Project Structure

```
research-forge/
├── index.html
├── package.json
├── vite.config.js
└── src/
    ├── main.js                  # App entry point, Pinia setup
    ├── App.vue                  # Root component, layout, resize handler
    ├── assets/
    │   └── main.css             # Global design tokens (dark/light vars), shared utilities
    ├── stores/
    │   ├── db.js                # SQLite CRUD — chats, pages, messages, versions, settings
    │   ├── settings.js          # App settings store with defaults and persistence
    │   └── workspace.js         # Core state — pages, messages, theme, panels, branches
    ├── services/
    │   ├── ollama.js            # Ollama API calls (streaming + non-streaming), model listing
    │   ├── generation.js        # Two-model paper generation (sequential / iterative)
    │   ├── markdown.js          # marked integration + Mermaid injection and rendering
    │   └── export.js            # PDF, HTML, Markdown export
    ├── components/
    │   ├── AppSidebar.vue       # Sidebar — logo, theme toggle, new chat, history, exports
    │   ├── AppTopBar.vue        # Top bar — branch badge, snapshot, generate paper dialog
    │   ├── CanvasPage.vue       # Single A4 page — editable, overflow detection, mermaid modal
    │   ├── ChatMessage.vue      # Individual message bubble (user / assistant / system)
    │   ├── ChatInput.vue        # Message input — textarea, file attach, search status
    │   └── SettingsModal.vue    # Tabbed settings — General, Document, Resources
    └── views/
        ├── EditorView.vue       # Split view — A4 canvas (left) + chat panel (right), resizable
        ├── ChatView.vue         # Full-width chat-only view
        └── VersionsView.vue     # Version history — snapshot cards with restore
```

---

## Prerequisites

- **Node.js** 18 or higher
- **Ollama** running locally — [ollama.com](https://ollama.com)

Pull at least one model before starting:

```bash
ollama pull llama3.2
```

---

## Getting Started

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

Open [http://localhost:5173](http://localhost:5173)

---

## Configuration (Settings Panel)

Open **Settings** from the sidebar.

| Setting | Description | Default |
|---|---|---|
| Your Name | Author name | Researcher |
| Ollama URL | Base URL of your Ollama instance | `http://localhost:11434` |
| Planning Model | Model used to generate the outline/roadmap | `llama3.2:latest` |
| Generation Model | Model used to write each section | `llama3.2:latest` |
| Workflow Mode | `sequential` or `iterative` | `sequential` |
| System Prompt | Injected at the start of every Ollama call | (academic writing prompt) |
| Max Pages | Target page count hint sent to planning model | `20` |
| Max Tokens | `num_predict` per Ollama call | `2000` |
| Local Links | Offline URLs with titles injected as context | — |

---

## Workflow Modes

### Sequential
1. Planning model generates the full outline in one call.
2. Generation model writes all sections one after another.

### Iterative
1. Planning model generates the full outline.
2. For each section: planning model creates a mini-outline, then generation model writes the full section.

---

## Offline / Local Usage

1. Add local resource URLs in **Settings → Resources** (e.g. `The Book — 192.168.0.100:8080/book.html`).
2. Attach `.txt` files directly in the chat input using the 📎 button — their content is injected as context for that message.
3. Web search and Wikipedia lookups are skipped automatically when the request fails (no error shown).

---

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl + Enter` | Send chat message |
| `Tab` | Insert 4 spaces in canvas |
| `Backspace` at page start | Merge page with previous |

---

## Data Storage

All data is stored in **browser localStorage** as a serialised SQLite database (`rf_db`). No data leaves the browser. Clearing localStorage will erase all chats and settings.

Tables: `chats`, `pages`, `messages`, `versions`, `settings`

---

## Export Formats

| Format | Notes |
|---|---|
| **PDF** | Uses html2pdf.js, A4 portrait, 15mm margins |
| **HTML** | Standalone file with inline styles, Mermaid CDN |
| **Markdown** | Basic HTML-to-MD conversion, no diagrams |
