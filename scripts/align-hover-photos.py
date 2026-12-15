"""Register white-background photos to original launch photo canvases.

Offline asset preparation only: python -m pip install opencv-python numpy
Run from the repository root: python scripts/align-hover-photos.py
The supplied source photographs remain untouched.
"""
import hashlib
import json
from pathlib import Path

import cv2 as cv
import numpy as np

ROOT = Path("public/photos/launch-2026")
MANIFEST = Path("src/content/launchSets.ts")
DEST = ROOT / "hover" / "aligned"
SIFT = cv.SIFT_create(nfeatures=6000, contrastThreshold=.015)

def register(source, target):
    original = cv.imread(str(target))
    white = cv.imread(str(source))
    height, width = original.shape[:2]
    ref = cv.resize(original, (1280, round(height * 1280 / width)))
    mask = (np.min(white, axis=2) < 220).astype("uint8") * 255
    mask = cv.erode(mask, np.ones((9, 9), np.uint8))
    gray = lambda image: cv.cvtColor(image, cv.COLOR_BGR2GRAY)
    keys, desc = SIFT.detectAndCompute(gray(white), mask)
    ref_keys, ref_desc = SIFT.detectAndCompute(gray(ref), None)
    pairs = [m for m, n in cv.BFMatcher().knnMatch(desc, ref_desc, k=2)
             if m.distance < .74 * n.distance]
    points = np.float32([keys[m.queryIdx].pt for m in pairs])
    targets = np.float32([ref_keys[m.trainIdx].pt for m in pairs])
    H, inliers = cv.findHomography(points, targets, cv.RANSAC, 4,
                                  maxIters=10000, confidence=.999)
    if H is None or inliers.sum() < 50:
        raise ValueError(f"{source}: insufficient reliable correspondences")
    residual = np.linalg.norm(cv.perspectiveTransform(points[None], H)[0] - targets, axis=1)
    p95 = float(np.percentile(residual[inliers.ravel() > 0], 95))
    if p95 > 4:
        raise ValueError(f"{source}: registration error {p95:.2f}px")
    sy, sx = height / ref.shape[0], width / ref.shape[1]
    scale = np.array([[sx, 0, (sx-1)/2], [0, sy, (sy-1)/2], [0, 0, 1]])
    output = cv.warpPerspective(white, scale @ H, (width, height),
                                flags=cv.INTER_CUBIC, borderMode=cv.BORDER_CONSTANT,
                                borderValue=(255, 255, 255))
    path = DEST / source.name
    if not cv.imwrite(str(path), output, [cv.IMWRITE_JPEG_QUALITY, 94]):
        raise IOError(path)
    print(f"{source.stem}: {int(inliers.sum())} inliers; p95={p95:.2f}px at reference width 1280")
    return {"src": "/" + path.relative_to("public").as_posix(), "width": width,
            "height": height, "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}

def main():
    DEST.mkdir(parents=True, exist_ok=True)
    prefix = "export const launchSetHoverPhotos: readonly LaunchSetHoverPhoto[] = "
    before, data = MANIFEST.read_text(encoding="utf-8").split(prefix, 1)
    entries = json.loads(data.strip().removesuffix(";"))
    for entry in entries:
        source = Path("public") / entry["src"].lstrip("/")
        entry["registered"] = register(source, ROOT / (entry["setId"] + ".jpg"))
    MANIFEST.write_text(before + prefix + json.dumps(entries, indent=2, ensure_ascii=False) + ";\n",
                        encoding="utf-8")

if __name__ == "__main__":
    main()
