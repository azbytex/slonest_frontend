"""Ekspor YOLOv8n ke ONNX untuk deteksi benda di browser (dokumen konsep §4.2A).

Jalankan sekali di mesin dev:
    npm run export:yolo -w @slonest/ai

Hasil (~12 MB) disalin ke apps/frontend/public/models/yolov8n.onnx agar
disajikan langsung oleh frontend dan dimuat oleh onnxruntime-web.
"""

import shutil
from pathlib import Path

from ultralytics import YOLO  # type: ignore[import-not-found]

ROOT = Path(__file__).resolve().parents[3]
TARGET = ROOT / "apps" / "frontend" / "public" / "models" / "yolov8n.onnx"
WORK_DIR = Path(__file__).resolve().parents[1] / "models"


def main() -> None:
    WORK_DIR.mkdir(exist_ok=True)
    model = YOLO(str(WORK_DIR / "yolov8n.pt"))
    exported = Path(model.export(format="onnx", imgsz=640, opset=12, simplify=True))
    TARGET.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(exported, TARGET)
    print(f"OK: {TARGET} ({TARGET.stat().st_size / 1_000_000:.1f} MB)")


if __name__ == "__main__":
    main()
