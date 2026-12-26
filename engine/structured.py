import json
import re


def minify(text: str) -> str:
    if not text.lstrip().startswith(("[", "{")):
        return text
    try:
        json.loads(text)
    except (ValueError, RecursionError):
        return text
    # Drop only insignificant whitespace. Keep duplicate keys and number spellings.
    return re.sub(
        r'"(?:\\.|[^"\\])*"|[ \n\t\r]+',
        lambda m: m[0] if m[0].startswith('"') else "",
        text,
    )
