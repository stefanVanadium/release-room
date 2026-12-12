import { HttpError } from './services.js';

export const MAX_AUDIO_BYTES = 25 * 1024 * 1024;

function isWav(buffer: Buffer): boolean {
  if (buffer.length < 12 || buffer.toString('latin1', 0, 4) !== 'RIFF' || buffer.toString('latin1', 8, 12) !== 'WAVE') return false;
  const end = buffer.readUInt32LE(4) + 8;
  if (end !== buffer.length) return false;
  let fmt = false;
  let data = false;
  for (let offset = 12; offset < end;) {
    if (offset + 8 > end) return false;
    const size = buffer.readUInt32LE(offset + 4);
    const start = offset + 8;
    const next = start + size + (size & 1);
    if (next > end) return false;
    const type = buffer.toString('latin1', offset, offset + 4);
    if (type === 'fmt ') {
      if (size < 16 || !buffer.readUInt16LE(start) || !buffer.readUInt16LE(start + 2) ||
          !buffer.readUInt32LE(start + 4) || !buffer.readUInt32LE(start + 8) || !buffer.readUInt16LE(start + 12)) return false;
      fmt = true;
    }
    if (type === 'data' && size > 0) data = true;
    offset = next;
  }
  return fmt && data;
}

function mp3Frame(buffer: Buffer, offset: number): { length: number; version: number; rate: number } | null {
  if (offset + 4 > buffer.length) return null;
  const header = buffer.readUInt32BE(offset);
  // MPEG sync, version and layer III; bitrate and sample-rate indices cannot be reserved.
  const version = (header >>> 19) & 3;
  const layer = (header >>> 17) & 3;
  const bitrateIndex = (header >>> 12) & 15;
  const rateIndex = (header >>> 10) & 3;
  if ((header >>> 21) !== 0x7ff || version === 1 || layer !== 1 || bitrateIndex === 0 || bitrateIndex === 15 || rateIndex === 3) return null;
  const rates = [44100, 48000, 32000];
  const rate = rates[rateIndex] / (version === 3 ? 1 : version === 2 ? 2 : 4);
  const bitrates = version === 3
    ? [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]
    : [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
  const length = Math.floor((version === 3 ? 144 : 72) * bitrates[bitrateIndex] * 1000 / rate) + ((header >>> 9) & 1);
  return offset + length <= buffer.length ? { length, version, rate } : null;
}

function isMp3(buffer: Buffer): boolean {
  let offset = 0;
  if (buffer.toString('latin1', 0, 3) === 'ID3') {
    if (buffer.length < 10 || buffer[3] < 2 || buffer[3] > 4 || buffer[4] === 255 ||
        buffer.subarray(6, 10).some(byte => byte & 0x80)) return false;
    // ID3v2 stores its payload length as four synchsafe bytes; v2.4 may add a footer.
    const size = (buffer[6] << 21) | (buffer[7] << 14) | (buffer[8] << 7) | buffer[9];
    offset = 10 + size + (buffer[3] === 4 && (buffer[5] & 0x10) ? 10 : 0);
    if (offset > buffer.length) return false;
  }
  const first = mp3Frame(buffer, offset);
  if (!first) return false;
  offset += first.length;
  if (offset === buffer.length || (buffer.length - offset === 128 && buffer.toString('latin1', offset, offset + 3) === 'TAG')) return true;
  const next = mp3Frame(buffer, offset);
  return !!next && next.version === first.version && next.rate === first.rate;
}

export function validateAudioUpload(buffer: Buffer): 'audio/wav' | 'audio/mpeg' {
  if (buffer.length > MAX_AUDIO_BYTES) throw new HttpError(413, 'audio file is too large');
  if (!buffer.length) throw new HttpError(400, 'audio file is empty');
  if (isWav(buffer)) return 'audio/wav';
  if (isMp3(buffer)) return 'audio/mpeg';
  throw new HttpError(415, 'unsupported or malformed audio file');
}
