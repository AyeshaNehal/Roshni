"""Cloud Text-to-Speech (Urdu ur-IN & English en-US) with SHA-256 disk/GCS caching.

Caches generated MP3s per (text, language) hash so demo verdicts start instantaneously.
Falls back gracefully to browser speechSynthesis signal when Cloud TTS credentials
are not configured locally.
"""
from __future__ import annotations

import hashlib
from typing import Optional

from app.config import get_settings
from app.store import get_store


def synthesize_speech(text: str, language: str = "ur") -> dict[str, Optional[str]]:
    """Return {'audio_url': '/api/files/...' or None, 'provider': 'google_cloud_tts' | 'browser_fallback', 'cached': bool}."""
    settings = get_settings()
    store = get_store()

    clean_text = (text or "").strip()
    if not clean_text:
        return {"audio_url": None, "provider": "none", "cached": False}

    lang_key = "ur" if language in ("ur", "roman") else "en"
    digest = hashlib.sha256(f"{lang_key}:{clean_text}".encode("utf-8")).hexdigest()[:20]
    rel_path = f"audio/{lang_key}_{digest}.mp3"

    # Check local audio cache first
    cache_file = settings.audio_cache_dir / f"{lang_key}_{digest}.mp3"
    if cache_file.exists():
        store.save_bytes(rel_path, cache_file.read_bytes(), content_type="audio/mpeg")
        return {"audio_url": store.get_file_url(rel_path), "provider": "google_cloud_tts", "cached": True}

    # Try Google Cloud Text-to-Speech
    if settings.google_cloud_project:
        try:
            from google.cloud import texttospeech  # type: ignore

            client = texttospeech.TextToSpeechClient()
            synthesis_input = texttospeech.SynthesisInput(text=clean_text)

            if lang_key == "ur":
                voice = texttospeech.VoiceSelectionParams(
                    language_code=settings.tts_urdu_language_code,
                    name=settings.tts_urdu_voice,
                )
            else:
                voice = texttospeech.VoiceSelectionParams(
                    language_code=settings.tts_english_language_code,
                    name=settings.tts_english_voice,
                )

            audio_config = texttospeech.AudioConfig(
                audio_encoding=texttospeech.AudioEncoding.MP3,
                speaking_rate=0.95,
            )
            response = client.synthesize_speech(
                input=synthesis_input, voice=voice, audio_config=audio_config
            )
            audio_bytes = response.audio_content
            cache_file.write_bytes(audio_bytes)
            stored = store.save_bytes(rel_path, audio_bytes, content_type="audio/mpeg")
            cost = len(clean_text) * 0.000016  # WaveNet ~$16 / 1M chars
            store.record_metric("tts_calls", 1, cost)
            return {
                "audio_url": store.get_file_url(stored),
                "provider": "google_cloud_tts",
                "cached": False,
            }
        except Exception as exc:
            print(f"[speech] Cloud TTS unavailable ({exc}); frontend will use Web Speech API fallback.")

    return {"audio_url": None, "provider": "browser_fallback", "cached": False}
