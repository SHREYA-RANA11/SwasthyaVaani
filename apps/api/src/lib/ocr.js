
import { FREQ_TIMES } from './schedule.js';

const MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';
const FREQUENCIES = Object.keys(FREQ_TIMES);

const LANGUAGES = {
  en: 'English',
  hi: 'Hindi',
  gu: 'Gujarati',
};

export const ocrEnabled = () => Boolean(process.env.OPENAI_API_KEY);
console.log(
  'OCR enabled:',
  Boolean(process.env.OPENAI_API_KEY),
  '| Model:',
  MODEL
);

const SYSTEM = `You are a careful prescription-reading and explanation assistant.

Read Indian medical prescriptions, including printed and handwritten text.
The prescription may contain English, Hindi, Gujarati, or mixed text.

The patient's preferred language is {{LANGUAGE}}.

Return ONLY valid JSON:
{
  "ocr_text": "Original text exactly as readable",
  "medicines": [
    {
      "name": "Medicine name exactly as written",
      "dose": "Strength and amount exactly as written, or empty string",
      "frequency": "Once a day | Twice a day | Three times a day | null",
      "days": 7,
      "instruction": "Original written instruction",
      "explanation": "Simple explanation in the patient's preferred language",
      "uncertain": false
    }
  ],
  "patient_message": "Overall explanation in the patient's preferred language",
  "warnings": ["Unclear text or missing information"],
  "confidence": 0.0
}

STRICT RULES:
- Preserve medicine names, strengths and numbers exactly as written.
- Never translate or modify medicine names or dosage values.
- Read English, Hindi and Gujarati.
- Keep original extracted text in ocr_text.
- Write explanations and patient_message in {{LANGUAGE}}.
- Explain only what the prescription actually says.
- OD/QD means Once a day.
- BD/BID means Twice a day.
- TDS/TID means Three times a day.
- Other frequencies, including SOS, must be null.
- If dose, frequency or duration is missing or unclear, use null or an empty string as appropriate.
- Never guess missing instructions.
- Do not add medical benefits, side effects, safety claims or new advice.
- Do not diagnose or recommend medicines.
- Mark uncertain true if any medicine detail is unclear.
- Put every unclear or missing detail in warnings.
- If the image is not a prescription, return no medicines and confidence 0.
- The explanation is for understanding the written prescription, not medical approval.`;

export async function extractPrescription(
  buffer,
  mimeType,
  language = 'en'
) {
  const preferredLanguage = LANGUAGES[language] || LANGUAGES.en;
  const systemPrompt = SYSTEM.replaceAll(
    '{{LANGUAGE}}',
    preferredLanguage
  );

  const res = await fetch(
    'https://api.openai.com/v1/chat/completions',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      signal: AbortSignal.timeout(60000),
      body: JSON.stringify({
        model: MODEL,
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: `Read this prescription and explain only its written instructions in ${preferredLanguage}.`,
              },
              {
                type: 'image_url',
                image_url: {
                  url: `data:${mimeType};base64,${buffer.toString('base64')}`,
                  detail: 'high',
                },
              },
            ],
          },
        ],
      }),
    }
  );

  if (!res.ok) {
    throw new Error(
      `OpenAI ${res.status}: ${(await res.text()).slice(0, 300)}`
    );
  }

  const content = (await res.json()).choices?.[0]?.message?.content;

  if (!content) {
    throw new Error('OpenAI returned no content');
  }

  return normalize(JSON.parse(content));
}

function normalize(raw) {
  const medicines = (
    Array.isArray(raw.medicines) ? raw.medicines : []
  ).map((m) => {
    const frequency = FREQUENCIES.includes(m.frequency)
      ? m.frequency
      : null;

    const days =
      Number.isInteger(m.days) && m.days >= 1 && m.days <= 90
        ? m.days
        : null;

    const name = String(m.name || '').trim().slice(0, 80);
    const dose = String(m.dose || '').trim().slice(0, 40);

    const instruction = String(m.instruction || '').slice(0, 300);
    const explanation = String(m.explanation || '').slice(0, 500);

    const uncertain =
      Boolean(m.uncertain) ||
      !name ||
      !dose ||
      !frequency ||
      days === null;

    return {
      name,
      dose,
      frequency,
      days,
      instruction,
      explanation,
      uncertain,
    };
  }).filter((m) => m.name);

  let confidence = Math.min(
    Math.max(Number(raw.confidence) || 0, 0),
    1
  );

  if (medicines.some((m) => m.uncertain)) {
    confidence = Math.min(confidence, 0.5);
  }

  return {
    ocrText: String(raw.ocr_text || '').slice(0, 5000),
    patientMessage: String(raw.patient_message || '').slice(0, 1000),
    warnings: Array.isArray(raw.warnings)
      ? raw.warnings.map((w) => String(w).slice(0, 200)).slice(0, 10)
      : [],
    medicines,
    confidence,
  };
}
