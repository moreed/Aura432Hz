type ExportFormat = 'wav' | 'mp3';

interface InitMessage {
  type: 'init';
  format: ExportFormat;
  sampleRate: number;
  channels: number;
  totalSamples: number;
  segmentSamples: number;
  overlapSamples: number;
}

interface SegmentMessage {
  type: 'segment';
  left: Float32Array;
  right: Float32Array;
  samplesToAppend: number;
  isLast: boolean;
}

interface FinishMessage {
  type: 'finish';
}

interface AbortMessage {
  type: 'abort';
}

type WorkerInMessage = InitMessage | SegmentMessage | FinishMessage | AbortMessage;

interface LameEncoder {
  encodeBuffer: (left: Int16Array, right?: Int16Array) => Uint8Array | Int8Array;
  flush: () => Uint8Array | Int8Array;
}

const BLOCK_SIZE = 36864;

const workerScope = self as unknown as {
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
  onmessage: ((event: MessageEvent<WorkerInMessage>) => void) | null;
};

let jobFormat: ExportFormat = 'mp3';
let jobSampleRate = 44100;
let jobChannels = 2;
let jobTotalSamples = 0;
let jobOverlapSamples = 0;
let samplesDone = 0;
let isInitialized = false;
let isAborted = false;

let mp3Encoder: LameEncoder | null = null;
let tailLeft: Float32Array | null = null;
let tailRight: Float32Array | null = null;
let blockLeft: Int16Array | null = null;
let blockRight: Int16Array | null = null;

function resetState(): void {
  isInitialized = false;
  mp3Encoder = null;
  tailLeft = null;
  tailRight = null;
  blockLeft = null;
  blockRight = null;
  samplesDone = 0;
  jobTotalSamples = 0;
  jobOverlapSamples = 0;
}

function postError(err: unknown): void {
  const message =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
      ? err
      : 'Worker encoding failed';
  resetState();
  workerScope.postMessage({ type: 'error', message });
}

function floatToInt16Sample(value: number): number {
  const clamped = value < -1 ? -1 : value > 1 ? 1 : value;
  return clamped < 0 ? (clamped * 32768) | 0 : (clamped * 32767) | 0;
}

function copyChunk(chunk: Uint8Array | Int8Array): Uint8Array {
  const copy = new Uint8Array(chunk.length);
  copy.set(new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength));
  return copy;
}

function concatUint8Arrays(chunks: Uint8Array[]): Uint8Array {
  let total = 0;
  for (let i = 0; i < chunks.length; i++) {
    total += chunks[i].byteLength;
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (let i = 0; i < chunks.length; i++) {
    out.set(chunks[i], offset);
    offset += chunks[i].byteLength;
  }
  return out;
}

async function handleInit(msg: InitMessage): Promise<void> {
  resetState();
  isAborted = false;
  jobFormat = msg.format === 'wav' ? 'wav' : 'mp3';
  jobSampleRate = msg.sampleRate > 0 ? Math.round(msg.sampleRate) : 44100;
  jobChannels = msg.channels === 1 ? 1 : 2;
  jobTotalSamples = Math.max(0, Math.round(msg.totalSamples || 0));
  jobOverlapSamples = Math.max(0, Math.round(msg.overlapSamples || 0));
  samplesDone = 0;

  blockLeft = new Int16Array(BLOCK_SIZE);
  blockRight = new Int16Array(BLOCK_SIZE);

  if (jobFormat === 'mp3') {
    const lameModule = await import('@breezystack/lamejs');
    if (isAborted) return;
    const Mp3Encoder =
      lameModule.Mp3Encoder ||
      (lameModule as unknown as { default?: { Mp3Encoder?: unknown } }).default?.Mp3Encoder ||
      (lameModule as unknown as { default?: unknown }).default;
    if (typeof Mp3Encoder !== 'function') {
      throw new Error('MP3 encoder could not be initialized in worker.');
    }
    mp3Encoder = new (Mp3Encoder as new (ch: number, sr: number, kbps: number) => LameEncoder)(
      jobChannels,
      jobSampleRate,
      128
    );
  }

  isInitialized = true;
  workerScope.postMessage({ type: 'ready' });
}

function handleSegment(msg: SegmentMessage): void {
  if (isAborted) return;
  if (!isInitialized || !blockLeft || !blockRight) {
    throw new Error('Encoder worker received segment before initialization.');
  }

  const left = msg.left instanceof Float32Array ? msg.left : new Float32Array(msg.left);
  const right =
    msg.right instanceof Float32Array
      ? msg.right
      : msg.right
      ? new Float32Array(msg.right)
      : left;

  const appendCount = Math.max(
    0,
    Math.min(
      Math.round(msg.samplesToAppend || 0),
      left.length,
      jobTotalSamples > 0 ? Math.max(0, jobTotalSamples - samplesDone) : left.length
    )
  );

  // Linearly crossfade the previous segment's overlap tail into this segment's head
  if (tailLeft && tailRight && tailLeft.length > 0 && appendCount > 0) {
    const crossfadeLen = Math.min(tailLeft.length, appendCount, left.length);
    for (let i = 0; i < crossfadeLen; i++) {
      const w = i / crossfadeLen;
      const invW = 1 - w;
      left[i] = tailLeft[i] * invW + left[i] * w;
      right[i] = tailRight[i] * invW + right[i] * w;
    }
  }

  // Save this segment's trailing overlap region for the next segment before dropping segment PCM
  if (!msg.isLast && jobOverlapSamples > 0 && left.length > appendCount) {
    const availableTail = Math.min(jobOverlapSamples, left.length - appendCount);
    tailLeft = left.slice(appendCount, appendCount + availableTail);
    tailRight = right.slice(appendCount, appendCount + availableTail);
  } else {
    tailLeft = null;
    tailRight = null;
  }

  let outBytes: Uint8Array;

  if (jobFormat === 'mp3') {
    if (!mp3Encoder) {
      throw new Error('MP3 encoder state is missing.');
    }
    const encodedChunks: Uint8Array[] = [];
    let offset = 0;

    while (offset < appendCount) {
      if (isAborted) return;
      const count = Math.min(BLOCK_SIZE, appendCount - offset);
      for (let i = 0; i < count; i++) {
        blockLeft[i] = floatToInt16Sample(left[offset + i]);
        if (jobChannels > 1) {
          blockRight[i] = floatToInt16Sample(right[offset + i]);
        }
      }

      const subL = blockLeft.subarray(0, count);
      const mp3Buf =
        jobChannels === 1
          ? mp3Encoder.encodeBuffer(subL)
          : mp3Encoder.encodeBuffer(subL, blockRight.subarray(0, count));

      if (mp3Buf && mp3Buf.length > 0) {
        encodedChunks.push(copyChunk(mp3Buf));
      }
      offset += count;
    }

    outBytes = concatUint8Arrays(encodedChunks);
  } else {
    // Interleaved 16-bit little-endian PCM bytes for streaming WAV
    const bytesPerSampleFrame = jobChannels * 2;
    outBytes = new Uint8Array(appendCount * bytesPerSampleFrame);
    const view = new DataView(outBytes.buffer, outBytes.byteOffset, outBytes.byteLength);
    let offset = 0;
    let bytePos = 0;

    while (offset < appendCount) {
      if (isAborted) return;
      const count = Math.min(BLOCK_SIZE, appendCount - offset);
      for (let i = 0; i < count; i++) {
        blockLeft[i] = floatToInt16Sample(left[offset + i]);
        if (jobChannels > 1) {
          blockRight[i] = floatToInt16Sample(right[offset + i]);
        }
      }
      for (let i = 0; i < count; i++) {
        view.setInt16(bytePos, blockLeft[i], true);
        bytePos += 2;
        if (jobChannels > 1) {
          view.setInt16(bytePos, blockRight[i], true);
          bytePos += 2;
        }
      }
      offset += count;
    }
  }

  samplesDone += appendCount;
  workerScope.postMessage(
    { type: 'encoded', bytes: outBytes, samplesDone },
    [outBytes.buffer]
  );
}

function handleFinish(): void {
  if (isAborted) return;
  if (!isInitialized) {
    throw new Error('Encoder worker received finish before initialization.');
  }

  let finalBytes: Uint8Array;
  if (jobFormat === 'mp3' && mp3Encoder) {
    const flushed = mp3Encoder.flush();
    finalBytes = flushed && flushed.length > 0 ? copyChunk(flushed) : new Uint8Array(0);
  } else {
    finalBytes = new Uint8Array(0);
  }

  const finalSamplesDone = samplesDone;
  resetState();
  workerScope.postMessage(
    { type: 'finished', bytes: finalBytes, samplesDone: finalSamplesDone },
    [finalBytes.buffer]
  );
}

workerScope.onmessage = (event: MessageEvent<WorkerInMessage>) => {
  const msg = event.data;
  if (!msg || typeof msg.type !== 'string') return;

  if (msg.type === 'abort') {
    isAborted = true;
    resetState();
    workerScope.postMessage({ type: 'aborted' });
    return;
  }

  if (isAborted && msg.type !== 'init') {
    return;
  }

  if (msg.type === 'init') {
    handleInit(msg).catch(postError);
    return;
  }

  try {
    if (msg.type === 'segment') {
      handleSegment(msg);
    } else if (msg.type === 'finish') {
      handleFinish();
    }
  } catch (err) {
    postError(err);
  }
};
