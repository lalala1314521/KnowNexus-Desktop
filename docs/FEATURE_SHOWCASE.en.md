# KnowNexus Desktop — Visual Feature Showcase

> [简体中文](FEATURE_SHOWCASE.md) | **English** · [Back to English README](../README.en.md)

This visual guide walks through the seven core workspaces of **KnowNexus Desktop** with real application screenshots and workflow diagrams.

> Note: Every screenshot below was captured against a clean, 100% synthetic demonstration dataset containing zero personal data or real API keys.

---

## End-to-End Learning Workflow

```mermaid
flowchart LR
    A["Multi-Format Import\nPDF / DOCX / MD / TXT / Web / Subtitles"] --> B["Deep Reading & Highlighting\nDual PDF View · Margin Notes · Ctrl+F"]
    B --> C["Streaming AI Companion\nScoped Retrieval · Edit-Resend · Save to Note"]
    B --> D["Three-Pane Notes Studio\n/ Slash Commands · [[Wiki Links]] · Paste Images"]
    C --> D
    D --> E["Spatial Clue Board\nFreeform Grouping · Semantic Edges · Evidence Drawer"]
    E --> F["WebGL Concept Galaxy\nCross-Document Clusters · Path Discovery"]
```

---

## 1. Explore Home: Spaces & Inspiration Recall

Launch straight into unified full-text search and your active knowledge spaces. The sidebar organizes documents and notes by thematic spaces and nested `#parent/child#` tags, while the hero stage surfaces recent reading items and highlights.

![Explore Home](images/home-explore.png)

- Press `Ctrl+K` anywhere to open the command palette and unified search across sources, notes, highlights, boards, and spaces.
- Press `Ctrl+Shift+N` globally on desktop to open Quick Capture without switching windows.

---

## 2. Library Bookshelf: Batch Management & Custom Covers

Browse your entire library in Book Cover Gallery or compact list views. Import single or bulk files, scan local folders with deduplication, paste prose, extract web articles, or pull video subtitles.

![Library Bookshelf](images/library-bookshelf.png)

- **Custom Titles & Covers**: Customize any document's display title, low-saturation cover palette, custom hex color, or local cover image.
- **Batch Organization**: Select multiple sources to batch-assign/remove spaces (including inline space creation) or batch-archive.
- **Persistent Import Preferences**: Remembers your auto-graph generation toggle, learning goal, and extraction depth.

---

## 3. Deep Reader & Margin Notes: DOCX & PDF Excellence

The reader combines clean typography with margin-note linking and supports switching seamlessly between the native **PDF.js Original Viewer** and **Smart Typeset Markdown**.

![Deep Reader](images/reader-workspace.png)

- **Upgraded DOCX & PDF Parsers**:
  - DOCX handles merged cells cleanly and expands long multi-paragraph layout/form tables into readable Markdown sections instead of cramped table boxes.
  - PDF reconstructs visual top-to-bottom / two-column reading order and font-size headings via coordinate matrices; PDFs with originals open in crisp native PDF view by default.
  - Click **Reparse** in the header to upgrade previously imported DOCX/PDF files using the latest parser and rebuild their lexical index.
- **Edge-Drag Width Controller & `Ctrl+F` Find**: Drag either margin of the centered reading column to tune line length (double-click to reset), and use `Ctrl+F` for floating in-page search that preserves reading highlights.
- **Double-Click Inline Rename**: Double-click the document title in the header to rename it in place.

---

## 4. Three-Pane Notes Studio: Structured Authoring

Write and review notes with a nested tag sidebar, pinned note list, Markdown editor, and side-by-side preview featuring bundled KaTeX math and callouts.

![Notes Studio](images/notes-studio.png)

- **`/` Slash Commands & 14 Formatting Presets**: Type `/` to insert headings, code blocks, math formulas, tables, callouts, checklists, or 4 structured templates.
- **Clipboard Image Paste**: Press `Ctrl+V` to save pasted screenshots locally (SHA-256 content-addressed) with authenticated rendering across Web and Tauri Desktop modes.
- **`[[` Bi-Directional Links & `Ctrl+F` Find**: Link sources, concepts, and other notes inline with live autocomplete.

---

## 5. Spatial Clue Board: Visual Reasoning & Evidence Drawer

Arrange concept cards freely on an infinite 2D canvas, organize clusters inside group frames, draw labeled semantic edges, and slide open the original document drawer to verify evidence side-by-side.

![Spatial Clue Board](images/spatial-board.png)

---

## 6. WebGL Concept Galaxy: Cross-Document Knowledge Network

Explore every concept across your library in a Sigma WebGL force-directed galaxy colored by domain, sized by mention/link centrality, with zoom-adaptive labels and shortest-path discovery.

![Concept Galaxy](images/concept-galaxy.png)

---

## 7. Multi-Protocol AI Model Hub & Custom Storage Directories

Configure cloud or local LLMs and customize where your database, logs, and backups live — all from *Settings*.

![AI Model Presets](images/settings-models.png)

- **Universal Protocol Support**: Native support for **OpenAI-compatible (`/chat/completions`)**, **Anthropic-compatible (`/messages`)**, DeepSeek, and Moonshot endpoints.
- **15 Built-In Presets**: One-click setup for **OpenCode Go / Zen**, DeepSeek, OpenAI, Anthropic Claude, Google Gemini, OpenRouter, SiliconFlow, DashScope (Qwen), Zhipu GLM, Volcano Ark, and keyless local **Ollama / LM Studio**.
- **Live Model Fetching & Connection Test**: Automatically strips accidental `/chat/completions` or `/messages` suffixes, fetches available models from `/models`, tests real latency, and suggests switching between OpenAI/Anthropic protocols when a gateway routes models across both.
- **Customizable Storage Locations**: Change your **Data Directory**, **Log Directory**, and **Backup Directory** anytime (with non-destructive data migration and one-click reset to OS defaults).
