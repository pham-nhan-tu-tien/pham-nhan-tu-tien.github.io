#!/usr/bin/env bash
# Shared Pages build: both PNTT hostnames publish the same game tree.
set -euo pipefail
source_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
cd "$source_dir"
BUILD_ID=$(git rev-parse HEAD)
BUILD_TIME=$(git show -s --format=%ct HEAD)
OUT=${1:-public}
[[ "$OUT" = /* ]] || OUT="$source_dir/$OUT"
: "${RUNNER_TEMP:?RUNNER_TEMP must point to a writable temp directory}"
if [[ -e "$OUT" && ! -d "$OUT" ]] || [[ -d "$OUT" && -n "$(ls -A "$OUT")" ]]; then
  printf 'Build output must be an empty directory: %s\n' "$OUT" >&2
  exit 1
fi
mkdir -p "$OUT/choi"
curl --fail --silent --show-error --location --retry 3 https://github.com/HcmusKHTN/HcmusKHTN.github.io/releases/download/web-base-1/Pham_Nhan_Web_Assets.zip --output "$RUNNER_TEMP/game.zip"
echo "fb798868a8166f8cabcdf916f7f4dc4e303bab5b0dc404f339ddd0f2818010ef  $RUNNER_TEMP/game.zip" | sha256sum -c -
unzip -tq "$RUNNER_TEMP/game.zip"
# Keep the native renderer assets, but do not publish the retired Phàm Giới atlas.
unzip -q "$RUNNER_TEMP/game.zip" -x 'core/canh-gioi/ui/dia-do-10x/pham.png' 'core/canh-gioi/ui/dia-do-10x/pham.json' 'core/canh-gioi/ui/hoa-do-giam*' -d "$OUT"
cp home.html "$OUT/index.html"
cp home.html "$OUT/doc-lo-home.html"
cp play.html "$OUT/choi/index.html"
cp play.html "$OUT/choi.html"
cp tam-gioi.js "$OUT/core/canh-gioi/main.js"
cp game-ui.js "$OUT/assets/index-DM5DgIrd.js"
cp cap-nhat.js "$OUT/pham-nhan-updates.js"
cp royal-trial.js "$OUT/royal-trial.js"
if test -d web; then cp -a web/. "$OUT/"; fi
python3 rename-brand.py "$OUT"
if test -f cinematics-assets.sha256; then
  curl --fail --silent --show-error --location --retry 3 https://github.com/HcmusKHTN/HcmusKHTN.github.io/releases/download/canh-tien-cap-v1/Canh_Tien_Cap_v1.zip --output "$RUNNER_TEMP/Canh_Tien_Cap_v1.zip"
  (cd "$RUNNER_TEMP" && sha256sum -c "$source_dir/cinematics-assets.sha256")
  unzip -tq "$RUNNER_TEMP/Canh_Tien_Cap_v1.zip"
  mkdir -p "$OUT/choi/media/canh-tien-cap/v1"
  unzip -qo "$RUNNER_TEMP/Canh_Tien_Cap_v1.zip" -d "$OUT/choi/media/canh-tien-cap/v1"
  sha256sum -c phi-thang-story.sha256
  cp h-10-do-kiep-phi-thang-ngang.mp4 h-10-do-kiep-phi-thang-doc.mp4 "$OUT/choi/media/canh-tien-cap/v1/"
  test "$(find "$OUT/choi/media/canh-tien-cap/v1" -name '*.mp4' | wc -l)" -eq 80
fi
python3 - "$BUILD_ID" "$BUILD_TIME" "$OUT/choi.html" "$OUT/choi/index.html" <<'PYTHON'
from pathlib import Path
import sys
version, timestamp, *pages = sys.argv[1:]
for page in map(Path, pages):
    source = page.read_bytes()
    asset = b"index-DM5DgIrd.js"
    if asset not in source:
        raise SystemExit(f"Entrypoint asset missing: {page}")
    build = b"PNTT_BUILD_ID_PLACEHOLDER"
    time = b"PNTT_BUILD_TIME_PLACEHOLDER"
    if source.count(build) != 1 or source.count(time) != 1:
        raise SystemExit(f"Missing PNTT version markers: {page}")
    page.write_bytes(source.replace(asset, asset + b"?rev=" + version.encode("ascii"))
                          .replace(build, version.encode("ascii"))
                          .replace(time, timestamp.encode("ascii")))
PYTHON
touch "$OUT/.nojekyll"
printf '%s\n' "${BUILD_ID}" > "$OUT/build-id.txt"
printf '{"build":"%s","time":%s}\n' "$BUILD_ID" "$BUILD_TIME" > "$OUT/build-info.json"
