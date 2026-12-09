from urllib.parse import urlparse

import httpx
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import Response

from ..services.svg_factory import build_svg
from ..services.wikimedia import search_images

router = APIRouter()


@router.get("/visuals")
async def visuals(
    q: str = Query(..., min_length=1, max_length=200),
    limit: int = Query(6, ge=1, le=12),
):
    images = await search_images(q, limit=limit)
    return {"query": q, "count": len(images), "images": images}


@router.get("/visual/svg")
def visual_svg(
    topic: str = Query(..., min_length=1, max_length=200),
    labels: str = "",
    visual_type: str = "",
    intent: str = "",
):
    label_list = [item.strip() for item in labels.split("|") if item.strip()]
    return build_svg(topic, label_list, visual_type, intent)


def _is_allowed_image_host(host: str) -> bool:
    return (
        host == "upload.wikimedia.org"
        or host.endswith(".wikipedia.org")
        or host.endswith(".wikimedia.org")
        or host == "images.unsplash.com"
    )


@router.get("/images/proxy")
async def image_proxy(url: str = Query(..., min_length=8)):
    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        raise HTTPException(status_code=400, detail="Invalid image URL")
    if not _is_allowed_image_host(parsed.hostname):
        raise HTTPException(status_code=400, detail="Image host is not allowed")

    try:
        async with httpx.AsyncClient(
            timeout=30, follow_redirects=True, headers={"User-Agent": "OraSketch/1.0"}
        ) as client:
            response = await client.get(url)
        if response.status_code >= 400:
            raise HTTPException(status_code=response.status_code, detail="Image fetch failed")
        if len(response.content) > 12 * 1024 * 1024:
            raise HTTPException(status_code=413, detail="Image is too large")
        return Response(
            content=response.content,
            media_type=response.headers.get("content-type", "image/jpeg"),
            headers={"Cache-Control": "public, max-age=86400"},
        )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Image proxy error: {exc}")
