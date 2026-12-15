#!/usr/bin/env bash
# ============================================================
# Backup DB + file upload của e-learning
# Chạy trên VPS: bash deploy/scripts/backup.sh
# Cron gợi ý (2h sáng mỗi ngày):
#   0 2 * * * cd /opt/e-learning && bash deploy/scripts/backup.sh >> /var/log/elearning-backup.log 2>&1
# ============================================================
set -euo pipefail

DEPLOY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$DEPLOY_DIR"

# shellcheck disable=SC1091
set -a; source .env; set +a

BACKUP_DIR="${BACKUP_DIR:-$DEPLOY_DIR/backups}"
KEEP_DAYS="${KEEP_DAYS:-7}"
STAMP="$(date +%Y%m%d-%H%M%S)"

mkdir -p "$BACKUP_DIR"

echo "[$(date '+%F %T')] Backup database..."
docker compose exec -T db pg_dump -U "$DB_USERNAME" -d "$DB_DATABASE" \
  | gzip > "$BACKUP_DIR/db-$STAMP.sql.gz"

echo "[$(date '+%F %T')] Backup uploads/storage..."
tar -czf "$BACKUP_DIR/files-$STAMP.tar.gz" -C "$DEPLOY_DIR/data" uploads storage

echo "[$(date '+%F %T')] Xoá backup cũ hơn $KEEP_DAYS ngày..."
find "$BACKUP_DIR" -type f -mtime +"$KEEP_DAYS" -delete

echo "[$(date '+%F %T')] Xong: $BACKUP_DIR"
ls -lh "$BACKUP_DIR" | tail -n 5
