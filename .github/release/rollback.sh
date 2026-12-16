#!/usr/bin/env bash
# ============================================================
# Rollback công khai: chạy khi deploy.sh đã commit thành công nhưng
# smoke test PHÍA RUNNER (public HTTPS) phát hiện release hỏng.
#
# Đưa container về đúng SHA trong compose.previous.yaml, verify lại,
# rồi đảo con trỏ: release = SHA good, bản hỏng lưu ở compose.failed.yaml.
#
# Lưu ý: migration của bản hỏng đã chạy trước đó. Schema mới phải
# backward-compatible với code cũ (policy expand/backfill/contract —
# xem deploy/PIPELINE.md), nên rollback không cần revert schema.
# ============================================================
set -euo pipefail
cd /opt/e-learning-db
test -f compose.yaml
test -f compose.override.yaml
test -f compose.previous.yaml

sha=$(sed -nE 's/.*e-learning-be:([0-9a-f]{40})[[:space:]]*$/\1/p' compose.previous.yaml | head -n1)
[[ $sha =~ ^[0-9a-f]{40}$ ]]

compose=(docker compose -f compose.yaml -f compose.override.yaml -f compose.previous.yaml)
"${compose[@]}" pull backend frontend < /dev/null
"${compose[@]}" up -d --no-deps --wait --wait-timeout 120 backend frontend < /dev/null

# Verify đúng bản good: backend healthy + 3 site FE đúng SHA cũ.
curl -fsS --retry 5 --retry-connrefused 'http://127.0.0.1:3001/health' \
  | grep -q '"success":true'
for host in piemind.tech admin.piemind.tech instructor.piemind.tech; do
  test "$(curl -fsS --retry 5 --retry-connrefused -H "Host: $host" http://127.0.0.1:8088/release.txt)" = "$sha"
done

# Ghi nhận audit trail rồi đảo con trỏ: bản vừa fail thành previous,
# bản good quay lại làm release hiện hành.
cp compose.release.yaml compose.failed.yaml
cp compose.previous.yaml compose.release.yaml
echo "Rolled back to $sha"
