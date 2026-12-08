"""Shared HTTP and image validation helpers for Gun-Smith Studio reference scrapers."""
import json
import urllib.request

DEFAULT_UA = "GunSmithStudioRefBot/1.0 (+https://distantvision85-svg.github.io/gun-smith-studio/)"

def is_valid_image_bytes(data: bytes) -> bool:
    if not data or len(data) < 512:
        return False
    return (
        data.startswith(b"\xff\xd8\xff") or
        data.startswith(b"\x89PNG\r\n\x1a\n") or
        (data[:4] == b"RIFF" and data[8:12] == b"WEBP") or
        data.startswith(b"GIF8")
    )

def http_json(url: str, timeout: int = 15, user_agent: str = DEFAULT_UA) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": user_agent})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))

def download_image(url: str, timeout: int = 20, user_agent: str = DEFAULT_UA) -> bytes | None:
    req = urllib.request.Request(url, headers={"User-Agent": user_agent})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        data = resp.read()
    return data if is_valid_image_bytes(data) else None
