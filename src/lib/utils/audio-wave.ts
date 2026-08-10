const DEFAULT_SAMPLE_RATE = 24_000;
const DEFAULT_CHANNELS = 1;
const PCM_SAMPLE_WIDTH_BYTES = 2;

/** Wraps signed 16-bit little-endian PCM output in a standard WAV container. */
export function pcmToWaveBuffer(
  pcmData: Buffer,
  sampleRate = DEFAULT_SAMPLE_RATE,
  channels = DEFAULT_CHANNELS,
): Buffer {
  if (!Number.isInteger(sampleRate) || sampleRate <= 0) {
    throw new Error("Invalid audio sample rate");
  }
  if (!Number.isInteger(channels) || channels <= 0) {
    throw new Error("Invalid audio channel count");
  }

  const header = Buffer.alloc(44);
  const bitsPerSample = PCM_SAMPLE_WIDTH_BYTES * 8;
  const byteRate = sampleRate * channels * PCM_SAMPLE_WIDTH_BYTES;
  const blockAlign = channels * PCM_SAMPLE_WIDTH_BYTES;

  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + pcmData.length, 4);
  header.write("WAVE", 8, "ascii");
  header.write("fmt ", 12, "ascii");
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(pcmData.length, 40);

  return Buffer.concat([header, pcmData]);
}
