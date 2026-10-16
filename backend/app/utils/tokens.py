import secrets


def generate_secure_token(length_bytes: int = 32) -> str:
    """URL-safe random token used for access links and recovery links.
    Not guessable, and never derived from user-supplied data.
    """
    return secrets.token_urlsafe(length_bytes)
