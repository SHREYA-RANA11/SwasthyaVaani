import io
import sys
import threading
from pathlib import Path
import traceback
import numpy as np
import soundfile as sf
from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent
MODEL_DIR = BASE_DIR / "mithi-tiny"

sys.path.insert(0, str(MODEL_DIR))
from run import Mithi

SAMPLE_RATE = 24000
VOICE = "satvik"

app = FastAPI(title="SwasthyaVaani Mithi TTS")

tts = None
tts_lock = threading.Lock()


class SpeechRequest(BaseModel):
    text: str = Field(min_length=1, max_length=3000)
    language: str = Field(default="en", pattern="^(en|hi|gu)$")


@app.on_event("startup")
def load_model():
    global tts
    print("Loading Mithi Tiny model...")
    tts = Mithi(model_dir=str(MODEL_DIR), device="cpu")
    print("Mithi Tiny loaded successfully. Voice: Satvik")


@app.get("/health")
def health():
    return {
        "status": "ok",
        "model_loaded": tts is not None,
        "voice": VOICE,
        "sample_rate": SAMPLE_RATE,
    }


@app.post("/synthesize")
def synthesize(request: SpeechRequest):
    if tts is None:
        raise HTTPException(status_code=503, detail="TTS model is not ready")

    text = request.text.strip()
    if not text:
        raise HTTPException(status_code=400, detail="Text cannot be empty")

    try:
        with tts_lock:
            audio = tts.synthesize(
                text,
                lang=request.language,
                voice=VOICE,
            )

        buffer = io.BytesIO()
        sf.write(buffer, np.asarray(audio), SAMPLE_RATE, format="WAV", subtype="PCM_16")
        buffer.seek(0)

        return StreamingResponse(
            buffer,
            media_type="audio/wav",
            headers={
                "Content-Disposition": 'inline; filename="vaani-response.wav"',
                "Cache-Control": "no-store",
            },
        )
    except Exception as error:
        print(f"\nTTS generation error: {error}")
        traceback.print_exception(
            type(error),
            error,
            error.__traceback__
        )
        raise HTTPException(
            status_code=500,
            detail="Unable to generate speech",
        )