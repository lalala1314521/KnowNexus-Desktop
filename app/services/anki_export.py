"""Anki .apkg export through the optional genanki library."""

from html import escape


def build_apkg_bytes() -> bytes:
    try:
        import genanki
    except ImportError:
        raise RuntimeError(
            "genanki 未安装，请先执行 uv sync --extra v2 后重试"
        )
    from io import BytesIO

    model = genanki.Model(
        1607392319,
        "Learning Context Agent",
        fields=[
            {"name": "Front"},
            {"name": "Back"},
        ],
        templates=[
            {
                "name": "Card 1",
                "qfmt": "{{Front}}",
                "afmt": "{{FrontSide}}<hr id=answer>{{Back}}",
            },
        ],
    )
    deck = genanki.Deck(2059400110, "Learning Context Agent")
    concepts = _concept_export_records()
    for concept_id, label, summary in concepts:
        front = (
            f"{_anki_html_text(label)}"
            f"<br><small>概念 ID：{_anki_html_text(concept_id)}</small>"
        )
        back = _anki_html_text(summary or label)
        deck.add_note(genanki.Note(
            model=model,
            fields=[front, back],
            guid=genanki.guid_for("knownexus-concept/v1", concept_id),
        ))
    package = genanki.Package(deck)
    buffer = BytesIO()
    package.write_to_file(buffer)
    return buffer.getvalue()


def _concept_export_records() -> list[tuple[str, str, str]]:
    from app.memory import repository

    records = []
    for concept in repository.list_concepts(limit=500):
        raw_concept_id = concept.get("id")
        if not isinstance(raw_concept_id, str) or not raw_concept_id.strip():
            raise ValueError("Anki export requires every concept to have a non-empty ID")
        concept_id = raw_concept_id
        label = str(concept.get("canonical_label") or "")
        summary = str(concept.get("summary") or label)
        records.append((concept_id, label, summary))
    return records


def _anki_html_text(value: str) -> str:
    normalized = value.replace("\r\n", "\n").replace("\r", "\n")
    return escape(normalized, quote=True).replace("\n", "<br>")
