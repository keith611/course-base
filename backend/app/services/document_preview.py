class DocumentPreviewError(ValueError):
    pass


def render_pdf_page(file_bytes: bytes, page_number: int = 1) -> bytes:
    import pymupdf

    try:
        with pymupdf.open(stream=file_bytes, filetype="pdf") as document:
            if document.page_count == 0:
                raise DocumentPreviewError("The uploaded PDF has no pages")
            if page_number < 1 or page_number > document.page_count:
                raise DocumentPreviewError(
                    f"Cover page must be between 1 and {document.page_count}"
                )
            page = document.load_page(page_number - 1)
            image = page.get_pixmap(
                matrix=pymupdf.Matrix(1.5, 1.5), alpha=False)
            return image.tobytes("jpeg")
    except DocumentPreviewError:
        raise
    except Exception as error:
        raise DocumentPreviewError(
            "Could not render the selected page of this PDF") from error
