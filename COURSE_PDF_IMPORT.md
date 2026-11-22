# HORIZON — Independent Course PDF Text Extraction

## Why this step is required

Do not rely solely on an automated summary or single-pass PDF read for academic requirements. Create a complete, page-marked text extraction in `references/COURSE_NOTES_EXTRACTED.txt`, then have the agent verify it page-by-page against the original PDF in Phase 0.

## 1. Workspace files

Place the original course PDF at:

```text
references/Game_Development_Course_and_Finals_Project_Notes.pdf
```

Create the extracted text file at:

```text
references/COURSE_NOTES_EXTRACTED.txt
```

Keep the original PDF unchanged.

## 2. Extraction methods (Windows / PowerShell)

### Option A — Poppler `pdftotext` (preferred if installed)

Run from the project root in PowerShell:

```powershell
pdftotext -layout -enc UTF-8 "references/Game_Development_Course_and_Finals_Project_Notes.pdf" "references/COURSE_NOTES_EXTRACTED.txt"
```

Optionally check page count with:

```powershell
pdfinfo "references/Game_Development_Course_and_Finals_Project_Notes.pdf"
```

### Option B — Python page-marked extraction (if `pdftotext` is not installed on Windows)

If Python with `pypdf` or `pymupdf` (`fitz`) is available, extract every page with explicit `[PDF PAGE N]` markers:

```powershell
python -c "import pypdf, pathlib; reader = pypdf.PdfReader('references/Game_Development_Course_and_Finals_Project_Notes.pdf'); out = '\n\n'.join(f'[PDF PAGE {i+1}]\n' + (p.extract_text() or '[IMAGE-ONLY OR EMPTY PAGE — INSPECT VISUALLY]') for i, p in enumerate(reader.pages)); pathlib.Path('references/COURSE_NOTES_EXTRACTED.txt').write_text(out, encoding='utf-8')"
```

### Option C — Verified manual transcription

Copy the full text page-by-page from your PDF viewer into `references/COURSE_NOTES_EXTRACTED.txt`, inserting `[PDF PAGE 1]`, `[PDF PAGE 2]`, etc., before each page. Never use an abridged summary in place of the actual page text.

## 3. Validate the extraction before Phase 0

1. Confirm `references/COURSE_NOTES_EXTRACTED.txt` exists and is non-empty.
2. Confirm headings and content appear across all pages from start to finish.
3. Ensure page boundaries (`[PDF PAGE 1]`, `[PDF PAGE 2]`, ...) or form-feed markers are preserved in original page order.
4. Mark any scanned, diagram-only, or garbled page for direct visual inspection against the PDF.
5. Keep original course wording intact; do not silently rewrite terminology.

## 4. Phase 0 verification checklist for the agent

Once both files are present in `references/`, Phase 0 must:

- Compare `references/COURSE_NOTES_EXTRACTED.txt` against `references/Game_Development_Course_and_Finals_Project_Notes.pdf` page by page.
- Record the exact PDF filename, total page count, extraction method, and any visual-only/diagram pages.
- Separate Handouts 01–06 and the earlier 6-part, 60-point Game Concept Activity from the actual **Module 07 Finals** section.
- Extract exact finals deliverables, grading rubric, deadline, permitted engine/platform, team size, and AI/tool rules with page citations.
- If the PDF contains only a Module 07 heading without detailed finals instructions, mark those items `NEEDS CLARIFICATION` and draft concise questions for the instructor.
- Map every confirmed requirement with page citations in `REQUIREMENT_TRACEABILITY.md`.
