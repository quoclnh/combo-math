---
name: kangaroo-pdf-importer
description: Parses any Kangaroo (Grades 5–6 Benjamin) math exam PDF regardless of layout, crops every question diagram using PyMuPDF and Pillow, visually verifies each crop, embeds compact inline base64 data URIs (WebP/PNG), and outputs a self-contained validated JSON file ready for /admin → Kangaroo → Nhập JSON (no Netlify redeploy required).
---

# Kangaroo PDF Importer

Use this skill whenever the user supplies a Kangaroo math exam PDF (any format or layout) and wants it converted into a ready-to-import JSON file with cropped diagram images.

## Inputs
- `pdf_path`: absolute or repo-relative path to the PDF file.
- `exam_id`: URL-safe slug (e.g., `kangaroo-de-luyen-tap-so-1`).

## Output Location
- **Self-contained validated JSON:** `kangaroo-imports/<exam-id>.json` (with cropped diagrams embedded directly as compact `data:image/webp;base64,...` or `data:image/png;base64,...` URIs — zero Netlify redeploy needed!).

## Procedure

1. **Render every PDF page to PNG** into a temporary scratch folder (not inside `public/` or `src/`) at 200 DPI using Python `pymupdf` (never `fitz`, which is deprecated):
   ```python
   import pymupdf, os
   doc = pymupdf.open(pdf_path)
   os.makedirs(tmp_dir, exist_ok=True)
   for i, page in enumerate(doc):
       pix = page.get_pixmap(dpi=200)
       pix.save(os.path.join(tmp_dir, f"page_{i+1}.png"))
   ```
2. **Visually inspect every page** using `read_file` on each rendered PNG (or PDF page window). Do NOT rely solely on OCR — read visually so you handle any layout, multi-column arrangement, inline symbols, watermarks, or answer tables accurately.
3. **Identify every illustration/diagram** and record its exact bounding box (in normalized fractions `0..1` of page width/height: `(x0, y0, x1, y1)`).
4. **Crop each diagram cleanly** with Pillow into the scratch folder (`q<N>.png`), then encode to the smaller of optimized **WebP (`quality=88, method=6`)** or **PNG** as an inline base64 data URI:
   - Include a small clean padding around the diagram border.
   - Exclude question text, option labels (`A. ... E. ...`), and page headers/footers.
   - Verify each encoded data URI stays well under Convex's 1 MB document limit (typically 10–60 KB per diagram).
5. **Visually inspect cropped diagrams** using `read_file` to verify no edges, labels, or choices are cut off. Re-crop any imperfect image immediately.
6. **Build `kangaroo-imports/<exam-id>.json`** matching the exact app schema:
   ```json
   {
     "exam": {
       "id": "<exam-id>",
       "title": "<Exam Title>",
       "year": 2026,
       "durationMinutes": 75,
       "description": "<Short source note>"
     },
     "questions": [
       {
         "id": "k-<exam-id>-1",
         "number": 1,
         "textVi": "<Vietnamese question text>",
         "textEn": "<English question text (omit if monolingual)>",
         "image": "data:image/webp;base64,...",
         "options": ["<A>", "<B>", "<C>", "<D>", "<E>"],
         "answer": "A"
       }
     ]
   }
   ```
   - `number`: integer `1..30` (the app auto-assigns `3`/`4`/`5` points).
   - `options`: **exact array of 5 strings** (strip leading `"A. "`, `"B. "`, etc. prefixes).
   - `answer`: **single uppercase letter** `"A" | "B" | "C" | "D" | "E"`, cross-checked against the PDF's answer key page.
   - `image`: compact `data:image/...;base64,...` URI if the question has a diagram, or `""` / omitted if not.
7. **Validate the JSON with Python** before finishing:
   - Parse succeeds cleanly.
   - Every question has non-empty `textVi`, `number` in `1..30` (no duplicates), `options` length `== 5` (all non-empty), `answer` in `{"A","B","C","D","E"}`.
   - Every `image` data URI is valid base64 and well below Convex's 1 MB per-document limit.
8. **Clean up** temporary full-page and crop PNGs in the scratch folder.
9. Report a concise summary: total questions, list of cropped diagrams with sizes, and any ambiguous OCR/symbols/missing answers to double-check.
