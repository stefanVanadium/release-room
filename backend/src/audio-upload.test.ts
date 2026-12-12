import { describe, expect, it } from 'vitest';
import { MAX_AUDIO_BYTES, validateAudioUpload } from './audio-upload.js';

function chunk(name: string, data: Buffer): Buffer {
  const header = Buffer.alloc(8);
  header.write(name);
  header.writeUInt32LE(data.length, 4);
  return Buffer.concat([header, data, Buffer.alloc(data.length & 1)]);
}

function wav(): Buffer {
  const fmt = Buffer.alloc(16);
  fmt.writeUInt16LE(1, 0);
  fmt.writeUInt16LE(1, 2);
  fmt.writeUInt32LE(44100, 4);
  fmt.writeUInt32LE(88200, 8);
  fmt.writeUInt16LE(2, 12);
  fmt.writeUInt16LE(16, 14);
  const contents = Buffer.concat([Buffer.from('WAVE'), chunk('JUNK', Buffer.from([1])), chunk('fmt ', fmt), chunk('data', Buffer.from([1, 2]))]);
  const header = Buffer.alloc(8);
  header.write('RIFF');
  header.writeUInt32LE(contents.length, 4);
  return Buffer.concat([header, contents]);
}

function mp3(): Buffer {
  // MPEG-1 layer III, 128 kbps, 44.1 kHz: 417 bytes per frame.
  const frame = Buffer.alloc(417);
  frame.set([0xff, 0xfb, 0x90, 0x00]);
  return Buffer.concat([frame, frame]);
}

describe('validateAudioUpload', () => {
  it('accepts WAV with padded optional chunks', () => {
    expect(validateAudioUpload(wav())).toBe('audio/wav');
  });
  it('accepts bare and tagged MP3 frames', () => {
    expect(validateAudioUpload(mp3())).toBe('audio/mpeg');
    const tag = Buffer.from([0x49, 0x44, 0x33, 4, 0, 0x10, 0, 0, 0, 3, 1, 2, 3]);
    expect(validateAudioUpload(Buffer.concat([tag, Buffer.alloc(10), mp3()]))).toBe('audio/mpeg');
  });
  it('rejects empty and oversized inputs', () => {
    expect(() => validateAudioUpload(Buffer.alloc(0))).toThrow(expect.objectContaining({ status: 400 }));
    expect(() => validateAudioUpload(Buffer.alloc(MAX_AUDIO_BYTES + 1))).toThrow(expect.objectContaining({ status: 413 }));
  });
  it('rejects spoofed, malformed and truncated audio', () => {
    const brokenWav = wav();
    brokenWav.writeUInt32LE(0xffffffff, 16);
    const brokenMp3 = mp3();
    brokenMp3[417] = 0;
    for (const input of [Buffer.from('RIFFxxxxWAVE'), brokenWav, wav().subarray(0, -1), Buffer.from('ID3random bytes'), mp3().subarray(0, 200), brokenMp3]) {
      expect(() => validateAudioUpload(input)).toThrow(expect.objectContaining({ status: 415 }));
    }
  });
});
