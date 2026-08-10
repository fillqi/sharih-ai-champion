import { promises as fs } from "node:fs";
import path from "node:path";
import { pcmToWaveBuffer } from "./audio-wave";
import { getGeminiClient } from "./gemini";
import { logger } from "./logger";

const DEFAULT_TTS_MODEL = "gemini-3.1-flash-tts-preview";
const DEFAULT_TTS_VOICE = "Sadaltager";
const DEFAULT_SAMPLE_RATE = 24_000;
const DEFAULT_CHANNELS = 1;
const MAX_NARRATION_CHARACTERS = 12_000;

export interface GeminiSpeechResult {
  provider: "gemini";
  model: string;
  voice: string;
  sampleRate: number;
  channels: number;
}

function normalizeNarrationText(text: string): string {
  return text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/(^|\s)[#*_`~>-]+(?=\s|$)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function buildVoicePrompt(transcript: string): string {
  const customProfile = process.env.SHARIH_VOICE_PROFILE?.trim();
  const audioProfile = customProfile || `
# AUDIO PROFILE: شارح
شارح معلّم سعودي شاب وواسع المعرفة. صوته دافئ وواثق وقريب من الطالب، من غير مبالغة أو نبرة إعلانية.

# THE SCENE
جلسة شرح فردية هادئة بين معلّم وطالب جامعي داخل مساحة تعلم حديثة. الهدف أن يفهم الطالب من أول مرة ويحس أن الشرح موجّه له.

# DIRECTOR'S NOTES
- تحدّث بعربية سعودية طبيعية بلكنة سعودية وسطية محايدة ومفهومة في كل مناطق المملكة.
- سرعة هادئة متوسطة، مع وقفات قصيرة بين الأفكار والجمل المهمة.
- وضوح قوي في مخارج الحروف والأرقام والمصطلحات، مع نبرة منخفضة ومريحة.
- كن ودودًا ومشجعًا، لكن تجنّب الحماس المبالغ فيه، التمثيل، الغناء، الضحك، والتمطيط.
- لا تنطق عناوين التعليمات أو الرموز. اقرأ نص الدرس فقط كما هو مكتوب.
  `.trim();

  return `${audioProfile}\n\n# TRANSCRIPT\n${transcript}`;
}

function hasWaveHeader(buffer: Buffer): boolean {
  return buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WAVE";
}

export async function generateGeminiSpeech(
  text: string,
  outputPath: string,
): Promise<GeminiSpeechResult> {
  const transcript = normalizeNarrationText(text);
  if (!transcript) throw new Error("لا يوجد نص صالح للتعليق الصوتي");
  if (transcript.length > MAX_NARRATION_CHARACTERS) {
    throw new Error("نص الدرس أطول من الحد المناسب للتعليق الصوتي");
  }

  const model = process.env.GEMINI_TTS_MODEL?.trim() || DEFAULT_TTS_MODEL;
  const voice = process.env.GEMINI_TTS_VOICE?.trim() || DEFAULT_TTS_VOICE;
  logger.info("Gemini_TTS", `Generating Sharih voice with ${model}/${voice}`);

  const interaction = await getGeminiClient().interactions.create({
    model,
    input: buildVoicePrompt(transcript),
    response_format: { type: "audio" },
    generation_config: {
      speech_config: [{ voice }],
    },
    store: false,
  });

  const outputAudio = interaction.output_audio;
  if (!outputAudio?.data) {
    throw new Error("Gemini TTS returned no audio data");
  }

  const decodedAudio = Buffer.from(outputAudio.data, "base64");
  if (decodedAudio.length === 0) {
    throw new Error("Gemini TTS returned empty audio data");
  }

  const sampleRate = outputAudio.sample_rate || DEFAULT_SAMPLE_RATE;
  const channels = outputAudio.channels || DEFAULT_CHANNELS;
  const waveBuffer = hasWaveHeader(decodedAudio)
    ? decodedAudio
    : pcmToWaveBuffer(decodedAudio, sampleRate, channels);

  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.writeFile(outputPath, waveBuffer);
  logger.info("Gemini_TTS", `Saved Sharih voice to ${outputPath}`);

  return { provider: "gemini", model, voice, sampleRate, channels };
}
