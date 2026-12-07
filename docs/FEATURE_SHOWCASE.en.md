# KnowNexus Desktop — Visual Feature Showcase

> [简体中文](FEATURE_SHOWCASE.md) | **English** · [Back to English README](../README.en.md)

This visual guide walks through the nine core workspaces of **KnowNexus Desktop** with real application screenshots and workflow diagrams.

> Note: Every screenshot below was captured against a clean, 100% synthetic demonstration dataset containing zero personal data or real API keys.

---

## End-to-End Learning Workflow

```mermaid
flowchart LR
    A["Multi-Format Import\nPDF / DOCX / MD / TXT / Web / Subtitles"] --> B["Deep Reading & Compare\nDual PDF View · Side-by-Side · Radar · Ex-Libris"]
    B --> C["AI Companion Workbench\nReasoning Effort · Tool Trace · Thinking · Context"]
    B --> D["Three-Pane Notes Studio\n/ Slash Commands · [[Wiki Links]] · Paste Images"]
    C --> D
    D --> E["Spatial Clue Board\nFreeform Grouping · Tethers · Evidence · Poster Export"]
    E --> F["Concept Galaxy & Ex-Libris Album\nClusters · Growth Timelapse · Milestone Seals"]
```

---

## 1. Explore Home: Day/Night Watercolor Atmosphere & Orbital Cards

Launch into a calm watercolor hero that shifts subtly with your local time of day (dawn, afternoon, dusk, night), surrounded by 3D tactile orbital reading cards and unified exact + fuzzy search across filenames, paths, content chunks, notes, and whiteboards.

![Explore Home](images/home-explore.png)

- Press `Ctrl+K` anywhere to open the command palette and unified search across all entity types.
- Press `Alt+Space` or `Ctrl+Shift+N` globally on desktop to summon the frosted Quick Inspiration Capsule over any app and archive notes in one keypress.

---

## 2. Library Bookshelf: Batch Management, Custom Covers & Ex-Libris Seals

Browse your entire library in Book Cover Gallery or compact list views. Documents finished in the reader automatically earn a crimson **Stamped (已落印)** Ex-Libris badge and 1-line reflection right on their cover, with a dedicated **Stamped** filter tab.

![Library Bookshelf](images/library-bookshelf.png)

- **Custom Titles & Covers**: Customize any document's display title, low-saturation cover palette, custom hex color, or local cover image.
- **Batch Organization**: Select multiple sources to batch-assign/remove spaces (including inline space creation) or batch-archive.
- **Ex-Libris Filter**: Filter by **Stamped** to revisit completed readings and reflections at a glance.

---

## 3. Deep Reader, Side-by-Side Compare & Docked AI Companion

The reader pairs high-fidelity PDF/DOCX/Markdown rendering with a floating/docked plugin ecosystem — seamlessly switching between floating glass islands and right-docked split panes for AI Companion, Dual-Document Compare, In-Library Association Radar, and Parallel Spatial Whiteboard.

![Deep Reader](images/reader-workspace.png)

- **Dual-Document Compare**: Choose any document from a complete folder-grouped, fuzzy-searchable library picker (with Radar recommendations at the top) to compare side-by-side with independent scrolling and one-click swap.
- **Association Radar & Bézier Gravitational Tether**: Local FTS5 silently surfaces cross-document overlap; send passages directly to the Spatial Whiteboard or drag a selection to the right edge to auto-wake the board with an animated Bézier tether.
- **Seamless Float ↔ Dock Persistence**: Docking the AI Companion to the right split pane preserves live streaming output, reasoning traces, and citations without interruption.
- **Auto Ex-Libris Stamp & Zen Mode**: Reaching the end of a document triggers a watercolor ink-bloom Ex-Libris stamp with a quick reflection bar; includes Zen Focus mode (`Esc`), edge-drag column width adjustment, and `Ctrl+F` find.

---

## 4. AI Companion Workbench: Effort, Tool Chain, Reasoning Chain & Context Gauge

The standalone AI Companion workbench and docked reader island share the same transparent retrieval and reasoning engine.

![AI Companion Workbench](images/ai-companion-workbench.png)

- **4-Tier Reasoning Effort (`Off / Low / Medium / High`)**: Dynamically tunes retrieval depth and model reasoning budget across DeepSeek, Anthropic Claude, Moonshot, and `<think>`-enabled endpoints.
- **Structured Tool-Call Trace & Collapsible Reasoning Chain**: Inspect every retrieval step (query planning, FTS5 chunks, annotations, graph nodes, web search) with hit badges, timings, and token counts alongside collapsible model thinking chains.
- **Live Context Window Ring**: Monitor percentage used and prompt/evidence/reasoning/output token breakdowns directly in the composer.

---

## 5. Three-Pane Notes Studio: Structured Authoring

Write and review notes with a nested tag sidebar, pinned note list, Markdown editor, and side-by-side preview featuring bundled KaTeX math, GitHub callouts, and interactive `[[source]]` pills.

![Notes Studio](images/notes-studio.png)

- **`/` Slash Commands & 14 Formatting Presets**: Type `/` to insert headings, code blocks, math formulas, tables, callouts, checklists, or 4 structured templates.
- **Clipboard Image Paste**: Press `Ctrl+V` to save pasted screenshots locally (SHA-256 content-addressed) with authenticated rendering across Web and Tauri Desktop modes.
- **`[[` Bi-Directional Links & `Ctrl+F` Find**: Link sources, concepts, and other notes inline with live autocomplete.

---

## 6. Spatial Clue Board: Visual Reasoning, Evidence Drawer & Poster Export

Arrange concept cards freely on an infinite 2D canvas, organize clusters inside group frames, draw labeled semantic edges, and slide open the original document drawer to verify highlighted evidence side-by-side. Export any board as a print-ready watercolor PNG via the built-in preview dialog and native OS Save As picker.

![Spatial Clue Board](images/spatial-board.png)

---

## 7. WebGL Concept Galaxy: Cross-Document Clusters & Growth Timelapse

Explore every concept across your library in a Sigma WebGL force-directed galaxy colored by domain, sized by mention/link centrality, with zoom-adaptive labels, shortest-path discovery, and chronological **Growth Timelapse** playback.

![Concept Galaxy](images/concept-galaxy.png)

---

## 8. Weekly Report Milestones & Ex-Libris Album

Track reading activity, domain momentum, automatically stamped learning milestones, and your personal **Ex-Libris Album** — complete with editable 1-line reflections, individual Ex-Libris PNG exports, and watercolor weekly report posters with native Save As & Reveal in Folder.

![Weekly Report Milestones & Ex-Libris Album](images/report-exlibris.png)

---

## 9. Multi-Protocol AI Model Hub & Custom Storage Directories

Configure cloud or local LLMs and customize where your database, logs, and backups live — all from *Settings*.

![AI Model Presets](images/settings-models.png)

- **Universal Protocol Support**: Native support for **OpenAI-compatible (`/chat/completions`)**, **Anthropic-compatible (`/messages`)**, DeepSeek, and Moonshot endpoints.
- **15 Built-In Presets**: One-click setup for **OpenCode Go / Zen**, DeepSeek, OpenAI, Anthropic Claude, Google Gemini, OpenRouter, SiliconFlow, DashScope (Qwen), Zhipu GLM, Volcano Ark, and keyless local **Ollama / LM Studio**.
- **Live Model Fetching & Connection Test**: Automatically strips accidental `/chat/completions` or `/messages` suffixes, fetches available models from `/models`, tests real latency, and suggests switching between OpenAI/Anthropic protocols when a gateway routes models across both.
- **Customizable Storage Locations**: Change your **Data Directory**, **Log Directory**, and **Backup Directory** anytime (with non-destructive data migration and one-click reset to OS defaults).
