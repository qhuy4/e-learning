#!/usr/bin/env bash
set -euo pipefail
sha=$1
[[ $sha =~ ^[a-f0-9]{40}$ ]]
cd /opt/e-learning-db
test -f compose.yaml
test -f compose.override.yaml
pending=$(mktemp ./release.XXXXXX.yaml)
trap 'rm -f "$pending"' EXIT
cat > "$pending" <<EOF
services:
  backend:
    image: ghcr.io/qhuy4/e-learning-be:$sha
    environment:
      RELEASE_SHA: $sha
  frontend:
    image: ghcr.io/qhuy4/e-learning-fe:$sha
    restart: unless-stopped
    ports:
      - "127.0.0.1:8088:80"
EOF
compose=(docker compose -f compose.yaml -f compose.override.yaml -f "$pending")
old=(docker compose -f compose.yaml -f compose.override.yaml -f compose.release.yaml)
have_old=0
if [[ -f compose.release.yaml ]]; then
  have_old=1
fi

# Rollback nội bộ: nếu pull/migrate/up/probe fail thì ghim container về
# đúng release cũ (compose.release.yaml vẫn còn là SHA cũ vì con trỏ chỉ
# đảo sau khi toàn bộ smoke test pass), rồi trả exit code != 0.
rollback_internal() {
  if (( have_old )); then
    echo "Deploy failed; pinning containers back to the previous release" >&2
    "${old[@]}" up -d --no-deps --wait --wait-timeout 120 backend frontend < /dev/null || true
  fi
}
trap rollback_internal ERR

# Moi lenh docker phai gan '< /dev/null': docker de no duyet het stdin cua
# chinh script (neu script van duoc chay kieu 'bash -s < deploy.sh').
"${compose[@]}" pull backend frontend < /dev/null

# Chạy SQL migration từ image MỚI trước khi đổi container.
# Ledger schema_migrations + baseline tự động (xem run-migrations.ts).
"${compose[@]}" run --rm --no-deps -T backend node dist/database/run-migrations.js < /dev/null

"${compose[@]}" up -d --no-deps --wait --wait-timeout 120 backend frontend < /dev/null

# Smoke test nội bộ: /health ping DB thật + API sống + release.txt đúng SHA.
curl -fsS --retry 5 --retry-connrefused 'http://127.0.0.1:3001/health' \
  | grep -q '"success":true'
curl -fsS --retry 5 --retry-connrefused 'http://127.0.0.1:3001/courses?limit=1' -o /dev/null
for host in piemind.tech admin.piemind.tech instructor.piemind.tech; do
  test "$(curl -fsS --retry 5 --retry-connrefused -H "Host: $host" http://127.0.0.1:8088/release.txt)" = "$sha"
done

# Deploy pass -> không rollback nửa chừng nữa, cho phép đảo con trỏ.
trap - ERR
if [[ -f compose.release.yaml ]]; then
  cp compose.release.yaml compose.previous.yaml
fi
mv "$pending" compose.release.yaml

# Migrate the three existing static sites once, after the new container is ready.
# Keep Certbot's TLS configuration and the existing storage/uploads locations.
# ONE-SHOT: chạy idempotent tới khi 3 site đã proxy vào :8088; sau đó block
# này là no-op và nên xoá, mọi sửa đổi nginx phải đi qua file trong repo.
python3 - <<'PY'
from pathlib import Path
import shutil
import subprocess
import tempfile

sites = Path("/etc/nginx/sites-available")
proxy = "proxy_pass http://127.0.0.1:8088;"
changes = {}
for host in ("piemind.tech", "admin.piemind.tech", "instructor.piemind.tech"):
    path = sites / host
    config = path.read_text()
    if config.count(proxy) == 2:
        continue
    for rule in ("try_files $uri =404;", "try_files $uri $uri/ /index.html;"):
        if config.count(rule) != 1:
            raise SystemExit(f"Expected static site rule missing in {path}: {rule}")
        config = config.replace(rule, proxy + "\n        proxy_set_header Host $host;")
    changes[path] = config

if changes:
    backup = Path(tempfile.mkdtemp(prefix="nginx-before-release-", dir="/opt/e-learning-db"))
    print(f"Saving original Nginx sites in {backup}", flush=True)
    for path in changes:
        shutil.copy2(path, backup / path.name)
    try:
        for path, config in changes.items():
            path.write_text(config)
        subprocess.run(["nginx", "-t"], check=True)
        subprocess.run(["systemctl", "reload", "nginx"], check=True)
    except Exception:
        for path, changes_config in changes.items():
            shutil.copy2(backup / path.name, path)
        raise
PY
