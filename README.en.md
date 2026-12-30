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

**KnowNexus Desktop** is built for deep readers, technical learners, researchers, and long-term personal knowledge maintainers. It brings scattered PDFs, DOCX files, Markdown documents, web articles, video subtitles, and notes into a single local SQLite database (with unified full-object FTS5 indexing) and content-addressed file store, forming a calm, reliable desktop loop: **Explore Home → Deep Reader & AI Companion → Notes Studio → Spatial Clue Board → Concept Galaxy**.

> 📖 For a full visual walkthrough, see **[Visual Feature Showcase (docs/FEATURE_SHOWCASE.en.md)](docs/FEATURE_SHOWCASE.en.md)**.

---

## Screenshots

![Explore Home (Day/Night Watercolor Hero & Floating Ring Cards)](docs/images/home-explore.png)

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

### 1. Native Liquid Glass Desktop Shell, Watercolor Explore Home & Zero-Data-Loss Reliability
- **Unified 4-Tier Liquid Glass Architecture**: All 12 routes and the frameless Tauri v2 desktop shell share a unified 4-tier material hierarchy (stage, serene paper, persistent navigation glass, and transient refractive glass) featuring a floating monochrome glass sidebar with a spring-gliding active pill, symmetrically centered single-row grouped pill toolbars (0px shift across tab switches), 3D frosted glass folders, pointer-release-hardened refractive segmented tabs, a liquid-morphing reader dock, and pure-React reactive teardrop menus, plus platform-native shortcuts (`Ctrl+K` / `Ctrl+Shift+N` on Windows, `⌘K` / `⌘⇧N` on macOS) and accessible keyboard/UIA menu navigation.
- **Frameless Tauri v2 Desktop Experience**: Custom window controls (with split-pane corner clearance in detached windows), system tray mode (`Quit` or `Stay in Tray`), global Quick Inspiration Capsule over any window, detached multi-window reading, OS file associations, drag-and-drop import, and adaptive layouts scaling cleanly from 1360×860 to 2560px displays.
- **Day/Night Watercolor Home & Radial Depth-Fog Star Ring**: Dynamic dawn/afternoon/dusk/night watercolor atmosphere paired with a four-sided **radial depth-fog star ring** of miniature book covers and quote cards (soft inner-ring depth fade, crisp outer ring, 70%+ open whitespace, gentle radial breathing + layered parallax, hover-to-focus, and collision-free layout), alongside a one-click **Continue Reading + Recent AI Companion** resume card and optical search capsule.
- **Unified Full-Object SQLite FTS5 Paginated Search & Deep Cleaning**: Indexes document bodies, standalone notes, highlights, spatial whiteboards, and spaces in `workspace_search_fts` with CJK bigram tokenization, BM25 title boosting, space/time-range/title-only filters, `offset + limit` **Load More** pagination, and dual backend/frontend cleaning that strips truncated percent-encoded URLs, trailing `###`, callout tokens, and duplicate sentences while preserving exact `<mark>` highlights.
- **Saving across windows and recovering backups**. Quit, restore and storage changes wait for each window to confirm its writes. A timeout or write failure cancels the operation. Concurrent note edits use field-level checks and preserve conflicting changes in a separate copy. Startup checks for interrupted restores before opening the library. Save your work and quit older versions before upgrading.
- **Customizable Storage Locations & Self-Healing Verified Backups**: Customize your **Data Directory**, **Log Directory**, and **Backup Directory** in *Settings → Data & Backups* (with native folder picker, atomic-cleanup non-destructive migration, and reset to defaults), plus SHA-256 joint backups, config-preserving offline restore with automatic startup-failure rollback, zero external CDNs, Fernet-encrypted local API keys, and credential-redacted diagnostic exports.

### 2. 60fps Long-Document Reader, Side-by-Side Compare & PDF Original Polish
- **Enhanced DOCX & PDF Original Experience**: DOCX deduplicates merged cells and expands long multi-paragraph tables cleanly; PDF reconstructs visual reading order via coordinate matrices, opens in crisp **PDF.js Original Viewer** with damped discrete zoom (`50%–250%`), accurate text selection, exact per-source page persistence, and one-click **Reparse**.
- **60fps Long-Text Fluency, ScrollSpy TOC & Viewport-Clamped Popovers**: Isolated `MemoizedDocumentBody` prevents selection, highlight, or popover interactions from re-rendering tens of thousands of characters; automatic ScrollSpy TOC tracking, viewport-clamped selection toolbars, archived-only Library filtering, Ex-Libris auto-stamping, Zen Focus (`Esc`), and `Ctrl+F` floating find.
- **Dual-Document Compare, Parallel Whiteboard & Liquid Reader Dock**: The right-edge floating reader dock expands and collapses with unified liquid-glass morphing alongside the compare picker; open any two documents side-by-side (with level single-row headers and detached-window control clearance) to synthesize left/right selections into a **Comparison Card**, or dock a parallel Spatial Whiteboard and local FTS5 **Association Radar** (with automatic dock clearance for floating islands and drag-to-board excerpts/images).

### 3. Three-Pane Notes Studio, Zero-Misfire CJK IME & Nested Tag Network
- **Refined Writing Experience & Native Undo Stack**: Tracks IME composition state so `/`, `[[`, `#`, and shortcuts never misfire while typing CJK; preserves native `Ctrl+Z` undo across slash commands, wiki-links, and image resizing; displays a quiet **Saving / Saved / Retry** status pill.
- **Smart Rich Paste, Synced Split Scroll & Local Images**: Automatically converts pasted rich HTML/code blocks into clean Markdown; pastes clipboard screenshots (`Ctrl+V`) into content-hashed local attachments with free drag-to-resize width; syncs edit/preview scrolling and persists active note & view modes across navigation.
- **Bi-Directional Links, Backlinks & Right-Click Nested Tags**: Live `[[source/concept/note]]` embeds (with table-safe pipe escaping), automatic **Backlinks** panel in the info drawer, and nested `#parent/child` tag management via both note right-click menu and header controls.

### 4. Autonomous AI Companion, Cross-Workspace Transactions & Tiered Generation
- **Unified Workspace AI Companion & Cross-Restart Task Resume**: The standalone AI Companion, reader popover, and right-docked pane share one autonomous assistant that can start directly from a source, note, annotation, space, whiteboard, or Galaxy concept—supporting adaptive planning, on-demand workspace lookup, mid-task steering or stopping, and resuming interrupted long tasks after restart.
- **Single-Prompt Cross-Workspace Atomic Writes & Multi-Window Batch Undo**: Combine multi-step workspace edits in a single request (such as updating a note, creating a space, adding membership, or editing whiteboard cards—up to 16 changes in one pre-verified transaction) with verifiable action receipts and synchronized multi-window batch undo in operation history (field-level conflict checks protect concurrent window edits; set `KNOWNEXUS_AGENT_WRITES=0` to enforce read-only mode).
- **Reasoning Effort, Tool Trace, Focus Scope & Context Gauge**: Four reasoning effort tiers (**Off / Low / Medium / High**), a lightweight **Focus Current Section / Selection** toggle to sharpen long-document answers and lower token usage, real-time structured **tool-call traces**, collapsible **reasoning chains**, and a live **context window ring gauge**.
- **Collapsible Clean Citations & Full-Width History Sidebar**: Answer citations collapse into a single clean pill by default with Markdown-free cleaned excerpts (inline `[1]` chips retain in-place context micro-previews and direct jump-to-source); history actions appear as a hover overlay so titles use 100% row width, alongside float ↔ dock streaming persistence, thread-to-note archiving, and one-click **Split Answer into Whiteboard Card Group**.
- **Model-Tiered Single-Contract Generation & Paragraph Verification**: Automatically distinguishes `compact` local models and `standard` capable models (`LLM_CAPABILITY_TIER` override supported); renders Markdown/Mermaid deterministically in Python from a single JSON contract to eliminate 2,048-token truncation, with zero-based index normalization, placeholder guards, and long-document qualifier preservation; `standard` models enable independent grounded relation extraction and per-paragraph semantic + numeric verification with local failure isolation.
- **Universal Compatibility & 15 Built-In Presets**: Supports **OpenAI-compatible (`/chat/completions`)**, **Anthropic-compatible (`/messages`)**, DeepSeek native, and Moonshot native protocols across 15 presets (**OpenCode Go / Zen**, DeepSeek, OpenAI, Anthropic Claude, Google Gemini, OpenRouter, SiliconFlow, DashScope, Zhipu GLM, Volcano Ark, local **Ollama / LM Studio**) with one-click **Fetch Models** and **Connection Testing**.

### 5. Spatial Clue Board, Concept Galaxy & Dual Export
- **Visual Subtraction, Verified Source Scroll & Precision Controls**: Decluttered 6-tool primary dock + **More Tools** popover and progressive disclosure of drawing/selection bars leaving 85%+ open canvas; evidence drawer uses verified container `scrollTop` tracking with layout/image retry guards so highlights land reliably inside the viewport; unified atomic `Ctrl+Z / Ctrl+Y` (respecting focused inputs), hold-`Space` hand panning, exact `1px` / `Shift+10px` arrow nudging, live `6px` smart alignment snap guides, grouping frames, card stacks, section dividers, image cards, and multi-select batch recoloring.
- **Smooth Freehand Curves & Board-to-Markdown Synthesis**: Zoom-adaptive streamline sampling + Gaussian denoising + Chaikin subdivision + convex-hull B-spline Bézier curves render silky-smooth ink even at 60% zoom; one-click **Export Board to Structured Markdown Note** aggregates dividers, groups, stacks, and cards into a clean draft.
- **Local-First Library Organization Proposal Inbox & Windowed Virtualization**: Built-in zero-cloud-cost Organization Proposal Inbox scans large libraries incrementally to suggest web-title cleanup, space assignment, note-to-source linking, duplicate comparison, and concept verification—complete with diff previews and atomic batch undo—backed by windowed virtual rendering for multi-thousand-item shelves and proposals.
- **AI Companion Version-Pinned Navigation, 4-Tier Permissions & Atomic Transactions**: Citations jump cleanly to exact historical document versions, side-by-side comparisons, originating whiteboards, and Concept Galaxy focus with one-click return; AI actions follow a 4-tier permission model (query / view sync / previewed creation / proposal inbox) with single-transaction cross-object writes (notes + whiteboard card groups + space membership) and batch undo history.
- **10k-Node Concept Galaxy (Merge/Undo & Relation Review) & HD Watercolor Posters**: Sigma WebGL graph visualizing cross-document concept clusters, quality-weighted communities, an embedded legend Core Concepts navigator, smooth 10k-node zooming with zero long frames, direct concept merge/undo preserving provenance supports, relation evidence review, shortest paths, and **Growth Timelapse**; exports full whiteboards (including freehand strokes & image cards), Weekly Reports, and Ex-Libris stamps to HD PNG with clipboard copy, native **Save As**, and **Open Folder**.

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

# Python backend unit tests (full 13-module CI suite)
uv run python -m unittest tests.test_generation_postprocess tests.test_search_snippets -v
uv run python -m unittest tests.test_long_doc_rag_and_galaxy tests.test_generation_frozen_and_web_search tests.test_audit_backend_fixes tests.test_web_fetcher_and_images tests.test_ask_reasoning_telemetry tests.test_search tests.test_doc_parser_and_models tests.test_model_profiles tests.test_desktop_config tests.test_sidecar_auth tests.test_workspace_persistence -v
```

---

## Documentation

- **[Visual Feature Showcase (English)](docs/FEATURE_SHOWCASE.en.md)** | **[项目图文功能导览（简体中文）](docs/FEATURE_SHOWCASE.md)**
- **[User Guide (简体中文)](docs/USER_GUIDE.md)**
- **[简体中文 README](README.md)**

---

## License

Copyright © 2026 lalala1314521. Released under the [Apache License 2.0](LICENSE); see [NOTICE](NOTICE) for attribution details.
