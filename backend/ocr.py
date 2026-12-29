"""English OCR for image-only pages inside the limited PDF worker."""

from io import BytesIO
import os, shutil, subprocess


def recognize(data, missing):
    if len(missing) > 8:
        raise ValueError("Split the scan into at most 8 pages for OCR.")
    if not shutil.which("tesseract"):
        raise ValueError("Scanned PDF requires Tesseract OCR on this host.")
    import pypdfium2 as pdfium

    text = {}
    with pdfium.PdfDocument(data) as doc:
        for index in missing:
            page = doc[index]
            width, height = page.get_size()
            if not (0 < width <= 10000 and 0 < height <= 10000):
                raise ValueError("Unsupported OCR page size")
            bitmap = page.render(scale=min(2.5, 1800 / max(width, height)))
            buf = BytesIO()
            bitmap.to_pil().save(buf, format="PNG")
            bitmap.close()
            page.close()
            try:
                result = subprocess.run(
                    ["tesseract", "stdin", "stdout", "-l", "eng", "--psm", "6"],
                    input=buf.getvalue(),
                    stdout=subprocess.PIPE,
                    stderr=subprocess.DEVNULL,
                    timeout=6,
                    check=True,
                    env={**os.environ, "OMP_THREAD_LIMIT": "1"},
                )
            except subprocess.SubprocessError as exc:
                raise ValueError("OCR could not process this page") from exc
            text[index] = result.stdout.decode()
    return text
