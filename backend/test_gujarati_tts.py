
import os
import sys

MODEL_PATH = os.path.abspath(
    "models/indic-tiny-tts-gujarati"
)

# Add downloaded model package to Python import path
sys.path.insert(0, MODEL_PATH)

from indic_tiny_tts import TinyTTSOnnx

print("Loading Gujarati TTS model...")

tts = TinyTTSOnnx.from_pretrained(MODEL_PATH)

text = "નમસ્તે! સ્વાસ્થ્યવાણીમાં આપનું સ્વાગત છે. તમારી દવા સમયસર લેવાનું યાદ રાખો."

print("Generating Gujarati speech...")

wav = tts.synthesize(text, voice="female")

output_file = "gujarati_test.wav"
tts.save_wav(wav, output_file)

print(f"SUCCESS! Audio generated: {output_file}")
