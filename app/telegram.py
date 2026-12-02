"""Optional Telegram Bot webhook handler for Roshni (photo, voice, text)."""
from __future__ import annotations

from typing import Any
import httpx
from fastapi import APIRouter, Header, HTTPException

from app.agents.advocate import stream_advocate_chat
from app.config import get_settings

router = APIRouter(prefix="/telegram", tags=["telegram"])


async def _send_telegram_message(chat_id: int, text: str) -> None:
    settings = get_settings()
    if not settings.telegram_token:
        return
    url = f"https://api.telegram.org/bot{settings.telegram_token}/sendMessage"
    async with httpx.AsyncClient(timeout=15) as client:
        await client.post(url, json={"chat_id": chat_id, "text": text})


@router.post("/webhook")
async def telegram_webhook(
    update: dict[str, Any],
    x_telegram_bot_api_secret_token: str | None = Header(default=None),
) -> dict[str, Any]:
    settings = get_settings()
    if settings.telegram_webhook_secret and x_telegram_bot_api_secret_token != settings.telegram_webhook_secret:
        raise HTTPException(status_code=403, detail="Invalid Telegram webhook secret")

    msg = update.get("message") or {}
    chat = msg.get("chat") or {}
    chat_id = chat.get("id")
    text = msg.get("text") or "Yeh bill itna kyun aaya?"

    if not chat_id:
        return {"ok": True}

    reply = ""
    async for evt in stream_advocate_chat("demo-house-1", text):
        if evt.get("type") == "message":
            reply = evt.get("text", "")

    if reply:
        await _send_telegram_message(chat_id, reply)
    return {"ok": True}
