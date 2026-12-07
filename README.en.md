# KnowNexus Desktop

<p align="center">
  <a href="README.md">简体中文</a> | <strong>English</strong>
</p>

<p align="center">
  <strong>A Local-First Native Desktop Knowledge Library, Three-Pane Notes Studio, Spatial Clue Board &amp; AI Deep-Reading Workspace</strong>
</p>

<p align="center">
  <img alt="Tauri v2" src="https://img.shields.io/badge/Tauri-v2%20(Rust)-24C8DB?style=flat-square&logo=tauri&logoColor=white" />
  <img alt="React 19" src="https://img.shields.io/badge/React-19%20%2B%20TypeScript%205.9-61DAFB?style=flat-square&logo=react&logoColor=black" />
  <img alt="Python 3.13" src="https://img.shields.io/badge/Python-3.13%20FastAPI%20%2B%20LangGraph-3776AB?style=flat-square&logo=python&logoColor=white" />
  <img alt="Local-First SQLite" src="https://img.shields.io/badge/Storage-Local--First%20SQLite-003B57?style=flat-square&logo=sqlite&logoColor=white" />
  <img alt="License Apache-2.0" src="https://img.shields.io/badge/License-Apache%202.0-blue?style=flat-square" />
</p>

**KnowNexus Desktop** is built for students, researchers, and knowledge workers. It brings scattered PDFs, DOCX files, Markdown documents, web articles, video subtitles, and fleeting notes into a single local SQLite database with content-addressed file storage, forming a complete learning loop: **Explore Home → Deep Reader & AI Companion → Notes Studio → Spatial Clue Board → Concept Galaxy**.

> 📖 For a full visual walkthrough, see **[Visual Feature Showcase (docs/FEATURE_SHOWCASE.en.md)](docs/FEATURE_SHOWCASE.en.md)**.

---

## Screenshots

![Explore Home (Day/Night Watercolor Hero & Orbital Cards)](docs/images/home-explore.png)

| Library Bookshelf & Ex-Libris Stamps | Deep Reader & Docked AI Companion |
| :---: | :---: |
| ![Library Bookshelf](docs/images/library-bookshelf.png) | ![Deep Reader](docs/images/reader-workspace.png) |

| AI Companion Workbench (Tool Chain · Reasoning · Effort · Context) | Three-Pane Notes Studio (Split Preview & Math) |
| :---: | :---: |
| ![AI Companion Workbench](docs/images/ai-companion-workbench.png) | ![Notes Studio](docs/images/notes-studio.png) |

| Spatial Clue Board (Freeform Canvas & Evidence Drawer) | Full-Library WebGL Concept Galaxy (Clusters & Timelapse) |
| :---: | :---: |
| ![Spatial Clue Board](docs/images/spatial-board.png) | ![Concept Galaxy](docs/images/concept-galaxy.png) |

| Weekly Report Milestones & Ex-Libris Album | 15 AI Model Presets & Dual-Protocol Hub |
| :---: | :---: |
| ![Weekly Report & Ex-Libris Album](docs/images/report-exlibris.png) | ![AI Model Presets](docs/images/settings-models.png) |

---

## Key Features

### 1. Native Desktop Shell, Watercolor Explore Home & Local Data Ownership
- **Frameless Tauri v2 Desktop Experience**: Custom window controls, system tray mode (`Quit` or `Stay in Tray`), global Quick Inspiration Capsule (`Alt+Space` / `Ctrl+Shift+N` over any window), detached multi-window reading, OS file associations, and drag-and-drop import.
- **Day/Night Watercolor Home & Full-Field Search**: Dynamic dawn/afternoon/dusk/night watercolor atmosphere paired with 3D tactile orbital cards; unified exact + fuzzy search across filenames, paths, content chunks, notes, highlights, and whiteboards.
- **Customizable Storage Locations & Verified Backups**: Customize your **Data Directory**, **Log Directory**, and **Backup Directory** directly in *Settings → Data & Backups* (with native folder picker, non-destructive data migration when moving the data directory, and one-click reset to defaults). Built-in SHA-256 joint backups support integrity verification and safe offline restoration.
- **Zero External CDNs**: Everything runs locally with SQLite persistence, content-addressed original objects, bundled KaTeX fonts, and Fernet-encrypted API keys stored solely on your machine.

### 2. High-Fidelity DOCX / PDF Parsing, Side-by-Side Compare & Deep Reading
- **Enhanced DOCX & PDF Adaptation**: DOCX deduplicates merged cells and expands long multi-paragraph layout/form tables cleanly; PDF reconstructs visual reading order via coordinate matrices, opens in crisp **PDF.js Original Viewer** by default, and supports one-click **Reparse**.
- **Dual-Document Compare & In-Library Association Radar**: Open any two documents side-by-side from a full folder-grouped, fuzzy-searchable picker; local FTS5 **Association Radar** surfaces cross-document overlap automatically so you can compare in split view or pull excerpts straight into the Spatial Whiteboard with animated Bézier gravitational tethers (and right-edge drag auto-wake).
- **Ex-Libris Auto-Stamping & Zen Focus Mode**: Finishing a document triggers a watercolor ink-bloom Ex-Libris stamp with an optional 1-line reflection, persisted into the Library **Stamped** filter and **Ex-Libris Album**; includes one-click Zen Focus mode (`Esc`), edge-drag column width adjustment, and `Ctrl+F` floating find.

### 3. Three-Pane Notes Studio & Bi-Directional Linking
- **Structured Authoring**: Supports `/` slash command palette, 14 formatting actions, 4 structured templates, paper presets, `[[source/concept/note]]` live wiki-links, nested `#parent/child#` tags, and side-by-side KaTeX preview.
- **Local Clipboard Image Paste**: Paste screenshots (`Ctrl+V`) directly into notes; images are content-hashed, saved locally, and rendered securely in both Web and authenticated Tauri Sidecar modes.

### 4. Streaming AI Companion Workbench & Universal Multi-Protocol Model Hub
- **Reasoning Effort, Tool-Call Trace, Reasoning Chain & Context Gauge**: Choose from four reasoning effort tiers (**Off / Low / Medium / High**) to scale retrieval budget and reasoning depth; inspect real-time structured **tool-call steps** (planning, FTS5 chunks, annotations, graph, web search), collapsible **model reasoning chains**, and a live **context window ring gauge** with token breakdown.
- **Seamless Float ↔ Dock-Right Persistence**: Docking or undocking the reader AI island preserves in-flight streaming responses, reasoning traces, and citations without interruption; supports citation jump-to-source, inline edit-and-resend, and one-click saving of an entire thread as a structured note.
- **Universal Compatibility & 15 Built-In Presets**: Supports **OpenAI-compatible (`/chat/completions`)**, **Anthropic-compatible (`/messages`)**, DeepSeek native, and Moonshot native protocols across 15 presets (**OpenCode Go / Zen**, DeepSeek, OpenAI, Anthropic Claude, Google Gemini, OpenRouter, SiliconFlow, DashScope, Zhipu GLM, Volcano Ark, local **Ollama / LM Studio**) with one-click **Fetch Models** and **Connection Testing**.

### 5. Spatial Clue Board, Concept Galaxy Timelapse & Watercolor Poster Export
- **Spatial Clue Board**: Infinite 2D canvas with double-click card creation, grouping frames, semantic relation edges, and a slide-out source reader drawer for side-by-side evidence verification.
- **Concept Galaxy & Timelapse**: Sigma WebGL graph visualizing cross-document concept clusters, zoom-adaptive labels, shortest-path discovery, and chronological **Growth Timelapse** playback.
- **HD PNG Poster & Ex-Libris Export**: Render Spatial Boards, Weekly Reports, or individual Ex-Libris cards as print-ready watercolor PNGs with a built-in preview dialog, clipboard image copy, native OS **Save As** path picker, exact saved-path confirmation, and one-click **Open Folder**.

---

## System Architecture

```mermaid
flowchart LR
    subgraph Desktop["Tauri v2 Native Shell (Rust)"]
        Win["Multi-Window / Tray / Global Shortcuts"]
        Prefs["Storage Paths & Close Preferences"]
        Guard["Sidecar Lifecycle & Safe Restore"]
    end

    subgraph Frontend["Workspace UI (React 19 + TS 5.9 + Vite 7)"]
        UI["Home / Library / Reader / Notes / Board / Galaxy"]
        Bridge["desktopBridge + X-KnowNexus-Token"]
    end

    subgraph Sidecar["Local Python Sidecar (FastAPI + LangGraph)"]
        Parser["DOCX / PDF / MD / RST / HTML Parsers"]
        RAG["FTS5 Full-Text Index + Streaming Ask + Graph Gen"]
        LLM["Multi-Protocol LLM Gateway (OpenAI / Anthropic / Native)"]
    end

    subgraph Storage["Local User Data Directory (Customizable)"]
        DB[("SQLite Database\n(Sources / Annotations / Notes / Boards / Concepts)")]
        Obj["source_objects / note_attachments"]
        Vault["secrets/vault.key (Fernet Encrypted)"]
        Bak["Isolated SHA-256 Joint Backups"]
    end

    Desktop <--> Frontend
    Frontend <-->|"HTTP + Sidecar Token"| Sidecar
    Sidecar <--> Storage
```

---

## Languages & Tech Stack

| Layer | Primary Language | Core Stack & Responsibilities |
| :--- | :--- | :--- |
| **Native Desktop Shell** (`src-tauri/`) | **Rust** | Tauri v2, multi-window & tray lifecycle, global shortcuts, custom storage directories, Sidecar orchestration |
| **Frontend Workspace** (`frontend/`) | **TypeScript / React / CSS** | React 19, Vite 7, Tailwind CSS 4, React Flow, Sigma WebGL, PDF.js, local KaTeX |
| **Local AI Sidecar** (`app/`) | **Python 3.13** | FastAPI, LangGraph / LangChain, multi-protocol LLM gateway (OpenAI / Anthropic / Native), DOCX/PDF parsers, SQLite FTS5 |

---

## Quick Start

### Option 1: Download Release Installer (Recommended)

Download the latest installer from the **[Releases](https://github.com/lalala1314521/KnowNexus-Desktop/releases)** page and run it directly.

### Option 2: Build & Run from Source

#### Prerequisites
- **Python** `>= 3.13` + [`uv`](https://docs.astral.sh/uv/)
- **Node.js** `>= 20` + `npm`
- **Rust** toolchain (`cargo`) & system WebView (Edge WebView2 Runtime on Windows)

#### 1. Install Dependencies & Build Frontend
```powershell
# Install Python Sidecar dependencies
uv sync

# Install frontend dependencies and build desktop bundle (outputs to src-tauri/dist)
cd frontend
npm ci
npm run build:desktop
cd ..
```

#### 2. Run Desktop App
```powershell
cd src-tauri
cargo run
```

> **Tip**: Open *Settings → AI Models → Add Model* inside the app to pick a preset (**OpenCode Go, DeepSeek, Claude, Gemini, Ollama**, etc.) — API keys are encrypted locally with zero `.env` editing required.
>
> To run in browser Web mode, run `npm --prefix frontend run build` followed by `uv run python -m app.main`.

#### 3. Build Release Installer
```powershell
# Build Windows NSIS installer via Tauri CLI v2
npx --yes @tauri-apps/cli@2 build --bundles nsis
```

---

## Repository Layout

```text
KnowNexus-Desktop/
├── src-tauri/                  # Tauri v2 Rust desktop shell
├── frontend/                   # React 19 + TypeScript 5.9 + Vite 7 desktop UI & V2 tests
├── app/                        # Local Python Sidecar backend (FastAPI / LangGraph / SQLite)
├── tests/                      # Backend unit tests (parsers, model protocols, config, auth, persistence)
├── docs/                       # User-facing showcase & guide
│   ├── FEATURE_SHOWCASE.md     # Illustrated Feature Showcase (简体中文)
│   ├── FEATURE_SHOWCASE.en.md  # Illustrated Feature Showcase (English)
│   ├── USER_GUIDE.md           # User Guide (简体中文)
│   └── images/                 # Synthetic demo screenshots (zero personal data)
├── data/                       # Local runtime data directory (gitignored, keeps .gitkeep only)
├── .github/workflows/          # Automated GitHub Release workflow
├── pyproject.toml              # Python dependencies
└── uv.lock                     # Locked Python dependency graph
```

---

## Verification Commands

```powershell
# Frontend strict typecheck & dual builds
cd frontend
npx tsc -b --pretty false
npm run build
npm run build:desktop

# Frontend V2 contract, logic & bundle budget tests (Entry JS < 500 KiB, CSS < 60 KiB)
npm run test:v2
cd ..

# Rust desktop shell check & unit tests
cd src-tauri
cargo check --all-targets
cargo test --lib
cd ..

# Python backend unit tests
uv run python -m unittest tests.test_ask_reasoning_telemetry tests.test_search tests.test_model_profiles tests.test_doc_parser_and_models tests.test_desktop_config tests.test_sidecar_auth tests.test_workspace_persistence -v
```

---

## Documentation

- **[Visual Feature Showcase (English)](docs/FEATURE_SHOWCASE.en.md)** | **[项目图文功能导览（简体中文）](docs/FEATURE_SHOWCASE.md)**
- **[User Guide (简体中文)](docs/USER_GUIDE.md)**
- **[简体中文 README](README.md)**

---

## License

Released under the [Apache License 2.0](LICENSE).
