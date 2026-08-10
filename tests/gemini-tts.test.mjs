import assert from "node:assert/strict";
import test from "node:test";
import { pcmToWaveBuffer } from "../src/lib/utils/audio-wave.ts";

test("PCM audio is wrapped in a valid 24 kHz mono WAV container", () => {
  const pcm = Buffer.from([0x00, 0x00, 0xff, 0x7f, 0x00, 0x80]);
  const wave = pcmToWaveBuffer(pcm);

  assert.equal(wave.toString("ascii", 0, 4), "RIFF");
  assert.equal(wave.toString("ascii", 8, 12), "WAVE");
  assert.equal(wave.readUInt16LE(22), 1);
  assert.equal(wave.readUInt32LE(24), 24_000);
  assert.equal(wave.readUInt16LE(34), 16);
  assert.equal(wave.readUInt32LE(40), pcm.length);
  assert.deepEqual(wave.subarray(44), pcm);
});

test("invalid WAV configuration is rejected", () => {
  assert.throws(() => pcmToWaveBuffer(Buffer.alloc(2), 0, 1), /sample rate/i);
  assert.throws(() => pcmToWaveBuffer(Buffer.alloc(2), 24_000, 0), /channel count/i);
});
