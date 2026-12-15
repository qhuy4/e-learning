#!/usr/bin/env bash
# ============================================================
# Thống kê release production cho bảng "minh chứng CI/CD" trong báo cáo:
số lần deploy, tỉ lệ build xanh, thời gian commit->deploy trung bình.
#
# Cần gh CLI + đã login (gh auth login):
#   ./deploy/scripts/release-metrics.sh [limit]
# Mặc định lấy 30 run gần nhất của workflow "Release PieMind".
# ============================================================
set -euo pipefail
limit="${1:-30}"

json="$(mktemp)"
trap 'rm -f "$json"' EXIT

gh run list --workflow "Release PieMind" --branch production --limit "$limit" \
  --json databaseId,displayTitle,createdAt,updatedAt,conclusion > "$json"

total=$(jq 'length' "$json")
finished=$(jq '[.[] | select(.conclusion != null)] | length' "$json")
success=$(jq '[.[] | select(.conclusion == "success")] | length' "$json")
green=0
if (( finished > 0 )); then
  green=$(( success * 100 / finished ))
fi

echo "finished runs: $finished / fetched: $total"
echo "green rate: ${green}% (${success}/${finished})"
echo
echo "| Run | Commit | Deploy xong | Thoi gian | Ket qua |"
echo "|---|---|---|---|---|"
jq -r '
  .[]
  | select(.conclusion != null)
  | "| \(.databaseId) | \(.displayTitle[0:40]) | \(.updatedAt) | \(((.updatedAt|fromdateiso8601) - (.createdAt|fromdateiso8601)) / 60 | floor) min | \(.conclusion) |"
' "$json"
