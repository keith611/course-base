from slugify import slugify as _slugify


def make_slug(*parts: str | None) -> str:
    return _slugify(" ".join(p for p in parts if p))
