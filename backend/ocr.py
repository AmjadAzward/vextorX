"""English OCR for image-only pages inside the limited PDF worker."""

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
            bitmap = page.render(
                scale=min(2.5, 1800 / max(width, height)), grayscale=True
            )
            # Tesseract accepts raw PGM, so no intermediate image codec is needed.
            header = f"P5\n{bitmap.width} {bitmap.height}\n255\n".encode("ascii")
            pixels = bitmap.to_numpy().tobytes()
            bitmap.close()
            page.close()
            try:
                result = subprocess.run(
                    ["tesseract", "stdin", "stdout", "-l", "eng", "--psm", "6"],
                    input=header + pixels,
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
