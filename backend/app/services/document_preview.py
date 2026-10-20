import shutil
import subprocess
import tempfile
from pathlib import Path


PREVIEW_PAGE_LIMIT = 3


class DocumentPreviewError(ValueError):
    pass


def render_pdf_pages(file_bytes: bytes) -> list[bytes]:
    """Render up to the first three pages of a PDF as reasonably sized JPEGs."""
    import pymupdf

    try:
        with pymupdf.open(stream=file_bytes, filetype="pdf") as document:
            if document.page_count == 0:
                raise DocumentPreviewError("The uploaded document has no pages")

            rendered_pages = []
            for page_number in range(min(document.page_count, PREVIEW_PAGE_LIMIT)):
                page = document.load_page(page_number)
                largest_dimension = max(page.rect.width, page.rect.height, 1)
                scale = min(1.25, 1800 / largest_dimension)
                image = page.get_pixmap(
                    matrix=pymupdf.Matrix(scale, scale), alpha=False)
                rendered_pages.append(image.tobytes("jpeg"))
            return rendered_pages
    except DocumentPreviewError:
        raise
    except Exception as error:
        raise DocumentPreviewError(
            "Could not render the first pages of this document") from error


def convert_office_document_to_pdf(file_bytes: bytes, filename: str) -> bytes:
    """Convert DOC/DOCX to PDF with the system LibreOffice installation."""
    office_binary = shutil.which("libreoffice") or shutil.which("soffice")
    if not office_binary:
        raise DocumentPreviewError(
            "Automatic Word previews are unavailable because LibreOffice is not installed on the server")

    extension = Path(filename).suffix.lower()
    safe_stem = Path(filename.replace("\\", "/")).stem or "document"

    try:
        with tempfile.TemporaryDirectory(prefix="coursebase-preview-") as temporary_directory:
            root = Path(temporary_directory)
            input_directory = root / "input"
            output_directory = root / "output"
            profile_directory = root / "profile"
            input_directory.mkdir()
            output_directory.mkdir()

            source_path = input_directory / f"{safe_stem}{extension}"
            source_path.write_bytes(file_bytes)
            command = [
                office_binary,
                "--headless",
                "--nologo",
                "--nodefault",
                "--nolockcheck",
                "--norestore",
                f"-env:UserInstallation={profile_directory.as_uri()}",
                "--convert-to",
                "pdf",
                "--outdir",
                str(output_directory),
                str(source_path),
            ]
            result = subprocess.run(
                command,
                capture_output=True,
                text=True,
                check=False,
                timeout=90,
            )
            converted_path = output_directory / f"{safe_stem}.pdf"
            if result.returncode != 0 or not converted_path.is_file():
                raise DocumentPreviewError(
                    "Could not convert the uploaded Word document for preview")
            return converted_path.read_bytes()
    except DocumentPreviewError:
        raise
    except subprocess.TimeoutExpired as error:
        raise DocumentPreviewError(
            "Word document preview conversion took too long") from error
    except Exception as error:
        raise DocumentPreviewError(
            "Could not convert the uploaded Word document for preview") from error


def generate_document_previews(extension: str, file_bytes: bytes, filename: str) -> list[bytes]:
    """Return JPEG previews for the first one to three pages of an upload."""
    if extension == ".pdf":
        pdf_bytes = file_bytes
    elif extension in {".doc", ".docx"}:
        pdf_bytes = convert_office_document_to_pdf(file_bytes, filename)
    else:
        raise DocumentPreviewError("This document type cannot be previewed")
    return render_pdf_pages(pdf_bytes)
