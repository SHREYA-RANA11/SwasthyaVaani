import sys
from pathlib import Path

MODEL_PATH = (
    Path(__file__).resolve().parents[2]
    / "models"
    / "indic-tiny-tts-gujarati"
)

_tts = None


def get_tts():
    global _tts

    if _tts is None:
        if not MODEL_PATH.exists():
            raise FileNotFoundError(
                f"Gujarati TTS model not found: {MODEL_PATH}"
            )

        model_directory = str(MODEL_PATH.resolve())

        if model_directory not in sys.path:
            sys.path.insert(0, model_directory)

        from indic_tiny_tts import TinyTTSOnnx

        print("Loading Gujarati TTS model...")

        _tts = TinyTTSOnnx.from_pretrained(model_directory)

        print("Gujarati TTS model loaded successfully.")

    return _tts


def generate_gujarati_audio(text: str, output_path: str):
    if not text or not text.strip():
        raise ValueError("Text cannot be empty.")

    tts = get_tts()

    audio = tts.synthesize(
        text.strip(),
        voice="female",
    )

    tts.save_wav(audio, output_path)

    return output_path
