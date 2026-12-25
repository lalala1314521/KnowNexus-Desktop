# KnowNexus Desktop — Visual Feature Showcase

> [简体中文](FEATURE_SHOWCASE.md) | **English** · [Back to English README](../README.en.md)

This visual guide walks through the nine core workspaces of **KnowNexus Desktop** with application screenshots and workflow diagrams.

> Note: Every screenshot below was captured against a clean, 100% synthetic demonstration dataset containing zero personal data or real API keys.

---

## End-to-End Reading & Knowledge Workflow

```mermaid
flowchart LR
    A["Multi-Format Import\nPDF / DOCX / MD / TXT / Web / Subtitles"] --> B["60fps Reader & Compare\nPDF Original · ScrollSpy · Compare Cards · Radar"]
    B --> C["AI Companion Workbench\nSection Focus · Citation Context · Reasoning · Card Split"]
    B --> D["Three-Pane Notes Studio\nIME Guard · Native Undo · Rich Paste · Backlinks"]
    C --> D
    D --> E["Spatial Clue Board\nDecluttered Dock · Smooth Ink · 1px Nudge · Note Export"]
    E --> F["Concept Galaxy & Ex-Libris Album\nCross-Source Hubs · Timelapse · Watercolor Posters"]
```

---

## 1. Explore Home: Watercolor Atmosphere, Radial Depth-Fog Star Ring & Instant Resume

Launch into a calm watercolor hero that shifts subtly with your local time of day (dawn, afternoon, dusk, night), framed by a four-sided **radial depth-fog star ring** of miniature book covers and quote cards (70%+ open whitespace, soft inner depth fade, hover-to-focus, and zero overlap against the hero or resume card). Center stage features a smooth-reveal optical search dock, a **Continue Reading + Recent AI Companion** instant resume card, and unified plain-text summary cleaning across home, search, and trash views.

![Explore Home](images/home-explore.png)

- Press `Ctrl+K` anywhere to open the command palette and **unified full-object SQLite FTS5 search** across documents, standalone notes, annotations, whiteboards, and spaces (with space, time-range, and title-only filters plus clean highlighted snippets).
- Press `Alt+Space` or `Ctrl+Shift+N` globally on desktop to summon the frosted Quick Inspiration Capsule over any app and archive notes in one keypress.

---

## 2. Library Bookshelf: Batch Organization, Ex-Libris Seals & Archived-Only View

Browse your entire library in Book Cover Gallery or compact list views. Documents finished in the reader earn a crimson **Stamped (已落印)** Ex-Libris badge and 1-line reflection on their cover, alongside **Archived-Only** filtering and full Markdown rendering in Serendipity.

![Library Bookshelf](images/library-bookshelf.png)

- **Custom Titles & Covers**: Customize any document's display title, low-saturation cover palette, custom hex color, or local cover image.
- **Batch Organization**: Select multiple sources to batch-assign/remove spaces (including inline space creation) or batch-archive.
- **Ex-Libris & Archived Filters**: Filter cleanly by **Stamped** or **Archived Only** without cluttering the main shelf.

---

## 3. 60fps Deep Reader, Dual-Document Compare & PDF Original Polish

The reader isolates long-document Markdown rendering (`MemoizedDocumentBody`) from selection toolbars and popovers so 50,000-character documents scroll and highlight at 60fps, while seamlessly switching between **PDF.js Original Viewer** (damped `50%–250%` discrete zoom, crisp text selection, and exact per-source page restoration) and smart-typeset Markdown.

![Deep Reader](images/reader-workspace.png)

- **ScrollSpy TOC & Viewport-Clamped Popovers**: The outline follows reading position automatically, and selection/annotation popovers stay cleanly inside viewport bounds.
- **Dual-Document Compare & One-Click Comparison Cards**: Compare any two documents side-by-side with independent scrolling and synthesize selected left/right excerpts into a structured **Comparison Card** sent straight to Whiteboard or Notes.
- **Association Radar & Drag-to-Board**: Local FTS5 surfaces cross-document overlap automatically; drag text selections or article images directly onto the Spatial Whiteboard.
- **Seamless Float ↔ Dock Persistence & Panel Isolation**: Docking the AI Companion to the right split pane preserves live streaming output, reasoning traces, and citations intact; panel-scoped `ErrorBoundary` wrappers isolate document or PDF errors with one-click local recovery.

---

## 4. AI Companion Workbench: Focus Scope, In-Place Citation Context & Card Split

The standalone AI Companion workbench and docked reader island share the same transparent retrieval and reasoning engine.

![AI Companion Workbench](images/ai-companion-workbench.png)

- **4-Tier Reasoning Effort + Current Section / Selection Focus**: Tune retrieval depth (`Off / Low / Medium / High`) and toggle focus on the active reading section or highlight to sharpen answers and cut token overhead.
- **In-Place Citation Micro-Preview**: Hover citation chips to inspect surrounding source context right in place without losing your scroll spot, or click to jump directly to the passage.
- **Structured Tool Trace, Reasoning Chain & Context Ring**: Inspect query planning, FTS5 chunks, annotations, graph nodes, and web search timings alongside collapsible reasoning chains and live token breakdowns.
- **Session Management & Split into Whiteboard Cards**: Rename, pin, and search threads; archive an entire thread to Notes or split key takeaways into a connected whiteboard card group in one click.

---

## 5. Three-Pane Notes Studio: IME Guard, Native Undo & Nested Tags

Write and review notes in a modular three-pane studio (`NoteListPane`, editorial paper, and synced split preview) with bundled KaTeX math, callouts, interactive `[[source]]` embeds, and persisted view modes across route changes.

![Notes Studio](images/notes-studio.png)

- **Zero-Misfire CJK IME & Native `Ctrl+Z` Preservation**: Composition guards stop `/`, `[[`, `#`, and formatting shortcuts from misfiring while typing Chinese; minimal-diff edits preserve native `Ctrl+Z` undo across slash commands, wiki-links, and image resizing, paired with a quiet **Saving / Saved / Retry** status pill.
- **Smart Rich Paste & Resizable Local Images**: Pasted web HTML/code converts cleanly into Markdown; clipboard screenshots (`Ctrl+V`) save locally (SHA-256 content-addressed) with drag-to-resize width.
- **Bi-Directional Links, Backlinks & Right-Click Nested Tags**: Autocomplete `[[` links (with table-safe pipe escaping), inspect automatic **Backlinks** in the info drawer, and organize `#parent/child` tag trees via both the note right-click menu and header controls.

---

## 6. Spatial Clue Board: Visual Subtraction, Smooth Ink & Precision Controls

The Spatial Clue Board trims visual noise down to a 6-tool primary dock + **More Tools** popover, a compact color dot trigger, and progressive disclosure of drawing and selection bars — keeping 85%+ of the canvas open for thinking.

![Spatial Clue Board](images/spatial-board.png)

- **Precision Manipulation & Atomic Undo**: Unified atomic `Ctrl+Z / Ctrl+Y` (respecting focused inputs), hold-`Space` hand panning, exact `1px` / `Shift+10px` arrow nudging, and live `6px` smart alignment snap guides.
- **Smooth Freehand Ink & Spatial Elements**: Zoom-adaptive streamline sampling + Gaussian denoising + Chaikin subdivision + convex-hull B-spline Bézier curves keep freehand strokes crisp even at 60% zoom; includes group frames, card stacks, section dividers, image cards, batch recoloring, and a slide-out evidence drawer.
- **Board-to-Markdown Synthesis & HD Posters**: Export the entire canvas (dividers → groups → stacks/cards) into a structured Markdown note, or render text cards, image cards, and freehand strokes into a print-ready watercolor PNG poster.

---

## 7. WebGL Concept Galaxy: Deep-Reader Hub Insights & Growth Timelapse

Explore every concept across your library in a Sigma WebGL graph colored by domain, sized by centrality, with zoom-adaptive labels, shortest-path discovery, and chronological **Growth Timelapse** playback.

![Concept Galaxy](images/concept-galaxy.png)

- **Deep-Reader Dimensions**: Surfaces **Cross-Source Hubs** (bridge concepts recurring across multiple documents), **Settled** status (referenced in notes or whiteboards), **Collected** concepts, cross-source mention frequency, and graph degree.

---

## 8. Weekly Report Milestones & Ex-Libris Album

Track reading activity, domain momentum, automatically stamped learning milestones, and your personal **Ex-Libris Album** — complete with editable 1-line reflections, individual Ex-Libris PNG exports, watercolor weekly report posters with native Save As & Reveal in Folder, and Markdown/CSV/JSON data exports.

![Weekly Report Milestones & Ex-Libris Album](images/report-exlibris.png)

---

## 9. Multi-Protocol AI Model Hub, Custom Storage & Flush-on-Exit Reliability

Configure cloud or local LLMs and customize where your database, logs, and backups live — all from *Settings*.

![AI Model Presets](images/settings-models.png)

- **Universal Protocol Support & 15 Built-In Presets**: Native support for **OpenAI-compatible (`/chat/completions`)**, **Anthropic-compatible (`/messages`)**, DeepSeek, and Moonshot across 15 presets (**OpenCode Go / Zen**, DeepSeek, OpenAI, Anthropic Claude, Google Gemini, OpenRouter, SiliconFlow, DashScope, Zhipu GLM, Volcano Ark, and keyless local **Ollama / LM Studio**) with live **Fetch Models** and **Connection Testing**.
- **Flush-on-Exit & Zero Silent Write Failures**: Before closing windows or quitting, Tauri's Rust `CloseCoordinator` and frontend `flushRegistry` flush pending notes, whiteboard changes, and reading progress to SQLite (keeping tray minimize instant), while any write failure surfaces an explicit retryable notice.
- **Customizable Storage & SHA-256 Backups**: Change your **Data Directory**, **Log Directory**, and **Backup Directory** anytime (with non-destructive migration and reset to OS defaults), backed by isolated SHA-256 verified joint backups.
