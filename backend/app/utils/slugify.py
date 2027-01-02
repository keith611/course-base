from hashlib import sha256

from slugify import slugify as _slugify


def make_slug(*parts: str | None) -> str:
    return _slugify(" ".join(p for p in parts if p))


def make_document_slug(*parts: str | None) -> str:
    """Keep document slugs within the indexed column limit."""
    slug = make_slug(*parts)
    if len(slug) <= 300:
        return slug
    suffix = sha256(slug.encode("utf-8")).hexdigest()[:12]
    return f"{slug[:287].rstrip('-')}-{suffix}"
