import * as ort from 'onnxruntime-web';
import { cocoClassToIndonesian } from '@/lib/coco-id';

const MODEL_PATH = '/models/yolov8n.onnx';
const INPUT_SIZE = 640;
const SCORE_THRESHOLD = 0.45;
const NUM_ANCHORS = 8400;

export interface YoloDetectionResult {
  detected: boolean;
  label?: string;
  classIndex?: number;
  score?: number;
}

let sessionPromise: Promise<ort.InferenceSession | null> | null = null;

function configureOrtEnv(): void {
  if (typeof window === 'undefined') return;
  ort.env.wasm.wasmPaths = '/ort/';
  ort.env.wasm.numThreads = 1;
}

/**
 * Diam-diam memuat model YOLOv8n di latar belakang saat Fase 2 (Reda).
 * Tidak pernah melempar error ke UI.
 */
export function preloadYoloModel(): Promise<ort.InferenceSession | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (sessionPromise) return sessionPromise;

  configureOrtEnv();

  sessionPromise = fetch(MODEL_PATH, { method: 'HEAD' })
    .then(async (res) => {
      if (!res.ok) return null;
      return await ort.InferenceSession.create(MODEL_PATH, {
        executionProviders: ['wasm'],
        graphOptimizationLevel: 'all',
      });
    })
    .catch(() => null);

  return sessionPromise;
}

function preprocessToTensor(
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement
): ort.Tensor | null {
  const canvas = document.createElement('canvas');
  canvas.width = INPUT_SIZE;
  canvas.height = INPUT_SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(source, 0, 0, INPUT_SIZE, INPUT_SIZE);
  const { data } = ctx.getImageData(0, 0, INPUT_SIZE, INPUT_SIZE);

  const area = INPUT_SIZE * INPUT_SIZE;
  const floatData = new Float32Array(3 * area);

  for (let i = 0; i < area; i += 1) {
    const px = i * 4;
    floatData[i] = data[px] / 255.0; // R
    floatData[area + i] = data[px + 1] / 255.0; // G
    floatData[area * 2 + i] = data[px + 2] / 255.0; // B
  }

  return new ort.Tensor('float32', floatData, [1, 3, INPUT_SIZE, INPUT_SIZE]);
}

/**
 * Deteksi 1 benda paling dominan tanpa NMS:
 * Memindai hanya baris skor kelas 5..83 pada tensor [1, 84, 8400]
 * (melewati baris 4 / kelas 'person' agar tangan atau wajah anak tidak terdeteksi).
 */
export async function detectDominantObject(
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement
): Promise<YoloDetectionResult> {
  try {
    const session = await preloadYoloModel();
    if (!session) {
      return { detected: false };
    }

    const inputTensor = preprocessToTensor(source);
    if (!inputTensor) {
      return { detected: false };
    }

    const inputName = session.inputNames[0];
    const outputs = await session.run({ [inputName]: inputTensor });
    const outputName = session.outputNames[0];
    const outputTensor = outputs[outputName];

    if (!outputTensor || !(outputTensor.data instanceof Float32Array)) {
      return { detected: false };
    }

    const data = outputTensor.data;
    const dims = outputTensor.dims;
    const anchors = dims.length === 3 ? dims[2] : NUM_ANCHORS;

    let bestScore = SCORE_THRESHOLD;
    let bestRow = -1;

    // Pindai hanya baris 5..83 (melewati baris 0..3 bbox dan baris 4 = person)
    for (let row = 5; row < 84; row += 1) {
      const rowOffset = row * anchors;
      for (let col = 0; col < anchors; col += 1) {
        const score = data[rowOffset + col];
        if (score > bestScore) {
          bestScore = score;
          bestRow = row;
        }
      }
    }

    if (bestRow < 5) {
      return { detected: false };
    }

    const classIndex = bestRow - 4;
    return {
      detected: true,
      classIndex,
      label: cocoClassToIndonesian(classIndex),
      score: bestScore,
    };
  } catch {
    return { detected: false };
  }
}

