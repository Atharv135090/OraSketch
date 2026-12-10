"""Read-only image retrieval from Wikipedia and Wikimedia Commons."""
from urllib.parse import quote, urlparse

import httpx

HEADERS = {
    "User-Agent": "OraSketch/1.0 (https://example.org/orasketch; educational demo)"
}
BLOCKED_EXTENSIONS = (".svg", ".tif", ".tiff", ".gif")


def _is_usable(url: str) -> bool:
    if not url:
        return False
    path = urlparse(url).path.lower()
    return not path.endswith(BLOCKED_EXTENSIONS)


async def search_images(query: str, limit: int = 6) -> list[dict]:
    images: list[dict] = []
    lowered_query = query.lower()

    async with httpx.AsyncClient(
        timeout=25, headers=HEADERS, follow_redirects=True
    ) as client:
        try:
            wiki_url = (
                "https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*"
                "&generator=search"
                f"&gsrsearch={quote(query)}&gsrlimit=10"
                "&prop=pageimages|description&piprop=original|thumbnail&pithumbsize=1200"
            )
            response = await client.get(wiki_url)
            if response.status_code < 400:
                pages = response.json().get("query", {}).get("pages", {})
                for page in pages.values():
                    original = (page.get("original") or {}).get("source", "")
                    thumbnail = (page.get("thumbnail") or {}).get("source", "")
                    image_url = original or thumbnail
                    title = page.get("title", "Untitled")
                    if not _is_usable(image_url) or "disambiguation" in title.lower():
                        continue
                    images.append(
                        {
                            "id": f"wiki-{page.get('pageid', len(images))}",
                            "title": title,
                            "description": page.get("description")
                            or f"Reference image related to {title}.",
                            "url": image_url,
                            "source": "Wikipedia / Wikimedia",
                            "score": 10 if lowered_query in title.lower() else 2,
                        }
                    )
        except Exception:
            pass

        if len(images) < limit:
            try:
                commons_url = (
                    "https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*"
                    "&generator=search"
                    f"&gsrsearch={quote(query + ' filetype:bitmap')}"
                    "&gsrnamespace=6&gsrlimit=12"
                    "&prop=imageinfo&iiprop=url|thumburl|mime|size&iiurlwidth=1600"
                )
                response = await client.get(commons_url)
                if response.status_code < 400:
                    pages = response.json().get("query", {}).get("pages", {})
                    for page in pages.values():
                        info = (page.get("imageinfo") or [{}])[0]
                        # Prefer the original bitmap when it is small enough to
                        # serve unmodified; otherwise use a high-resolution thumb.
                        mime = info.get("mime", "")
                        byte_size = info.get("size") or 0
                        original = info.get("url") or ""
                        thumbnail = info.get("thumburl") or ""
                        if mime in {"image/jpeg", "image/png", "image/webp"} and byte_size <= 8 * 1024 * 1024:
                            image_url = original or thumbnail
                        else:
                            image_url = thumbnail or original
                        if not _is_usable(image_url):
                            continue
                        if any(existing["url"] == image_url for existing in images):
                            continue
                        title = (
                            page.get("title", "Untitled")
                            .replace("File:", "")
                            .rsplit(".", 1)[0]
                            .replace("_", " ")
                        )
                        images.append(
                            {
                                "id": f"commons-{page.get('pageid', len(images))}",
                                "title": title,
                                "description": f"Photographic archive image related to {query}.",
                                "url": image_url,
                                "source": "Wikimedia Commons",
                                "score": 8 if lowered_query in title.lower() else 1,
                            }
                        )
            except Exception:
                pass

    images.sort(key=lambda item: item.get("score", 0), reverse=True)
    deduped = []
    seen = set()
    for image in images:
        if image["url"] in seen:
            continue
        seen.add(image["url"])
        deduped.append(image)
    return deduped[:limit]
