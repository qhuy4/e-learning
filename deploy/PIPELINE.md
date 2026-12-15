# PIPELINE — CI/CD & Deploy PieMind (flow hoàn chỉnh)

Tài liệu này mô tả toàn bộ pipeline production: từ PR đến smoke test,
rollback tự động và cảnh báo. Deploy thủ công bằng ảnh trong repo này.

## 1. Flow tổng thể

```
PR -> production (PR phai pass CI)
  ├─ "Security Scan" (security-ci.yml): Gitleaks + npm audit (gate PR)
  └─ push production triggers "Release PieMind" (production.yml)
       ├─ backend-ci.yml / frontend-ci.yml   lint + unit test + build
       ├─ publish                           buildx + GHA cache -> GHCR tag $GITHUB_SHA
       │    ├─ cache: type=gha (build lan tiep <= 2ph khi chi doi code)
       │    └─ validate: docker run fe-image nginx -t
       ├─ security (parallel voi deploy)    Trivy scan 2 image -> SARIF Code Scanning
       └─ deploy (environment: production)
            ├─ SSH -> VPS: deploy.sh $GITHUB_SHA
            │    ├─ docker compose pull (2 image tag SHA)
            │    ├─ migration runner (ledger schema_migrations)
            │    ├─ docker compose up -d --wait (healthcheck HTTP /health)
            │    ├─ smoke test NOI BO (127.0.0.1:3001 /health, /courses,
            │    │                    127.0.0.1:8088 release.txt)
            │    ├─ fail -> rollback NOI BO (ghim lai SHA cu) + exit != 0
            │    └─ pass -> dao con tro release/previous + nginx one-shot
            ├─ smoke test NGOAI (public HTTPS)
            │    ├─ GET https://api.piemind.tech/health   (success == true)
            │    ├─ GET https://api.piemind.tech/courses  (success == true)
            │    └─ GET https://<fe host>/release.txt      (== $GITHUB_SHA)
            ├─ fail -> SSH -> rollback.sh (ve SHA trong compose.previous.yaml)
            ├─ Release timing summary -> Job Summary (commit -> deploy <= 15ph)
            └─ notify Telegram (dung/do + link run)

Runtime monitor (ngoai pipeline): Uptime Kuma + Loki/Grafana tren VPS (§12)
```

## 2. Artefact & tag bat bien

- Backend: `ghcr.io/qhuy4/e-learning-be:<git_sha>`
- Frontend: `ghcr.io/qhuy4/e-learning-fe:<git_sha>`
- VPS **khong build** — chi `pull` dung SHA. SHA la ban nhat tri (any audit).
- FE bake bien VITE_* luc build => doi domain phai build lai image (da ghi trong Dockerfile.prod).

## 3. Bien moi truong (GitHub Secrets) bat buoc

| Secret | Dung luc gi |
|---|---|
| `VPS_HOST` / `VPS_USER` | SSH deploy vao VPS |
| `VPS_SSH_KEY` | Khoa SSH ed25519 cua deploy user |
| `VPS_KNOWN_HOSTS` | Pin known_hosts (chong MITM) |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` | Notify ket qua release (thieu thi bo qua) |

### Login GHCR phia VPS (lam 1 lan thu cong)

1. Tao **fine-grained PAT** chi cap `read:packages` cho 2 package nay.
2. Tren VPS: `docker login ghcr.io -u <user>` (dán PAT). Credential luu trong
   `~/.docker/config.json`, cac buoc `compose pull` ve sau dung lai.

## 4. Health contract

- `GET /health` (backend): 200 => `{"success":true,"data":{"status":"ok","db":"up",...}}`;
  DB khong tra loi trong 3s => 503 (Docker healthcheck fail => compose `--wait` fail).
- `HEALTHCHECK` trong `be/Dockerfile.prod`: HTTP fetch `/health`, timeout 4s.
- Frontend: `release.txt` (moi app client/admin/instructor) tra dung SHA cua image dang phuc vu.

## 5. Migration chinh sach

- Runner: `be/src/database/run-migrations.js` — ledger `schema_migrations`,
  moi file `.sql` trong `be/src/database/migrate/` chay DUNG 1 LAN trong 1 transaction.
- **Baseline tu dong**: ledger trong + DB da co schema (cot `users`) =>
  ghi nhận toàn bộ file cũ là đã chạy. Chạy lần đầu trên VPS hiện hữu sẽ đi nhánh này.
- Policy **expand/backfill/contract**: migration phai backward-compatible
  voi code dang chạy. Drop cot/bang lam 2 dot (lan 1 thêm, lan 2 bo) de rollback an toàn.
- **Cam** `CREATE INDEX CONCURRENTLY` trong file migration (ngoai transaction).
- Rollback khong revert schema: code cu phai song duoc voi schema moi.

## 6. Rollback runbook

| Tinh huong | Xu ly |
|---|---|
| deploy.sh fail (pull/migrate/up/smoke noi bo) | **Rollback noi bo** tu dong: container ve SHA cu, workflow do |
| Smoke test public fail sau khi deploy xong | Workflow chay **rollback.sh**: ve SHA trong `compose.previous.yaml`, doi con tro |
| Rollback thu cong | SSH VPS: `bash -s -- <sha_cu> < deploy.sh` (deploy.sh nhan SHA bat ky) |
| File con tro | `compose.release.yaml` = dang chay, `compose.previous.yaml` = ke truoc, `compose.failed.yaml` = ban bi rollback |

## 7. Nginx edge

- 3 site (client/admin/instructor) proxy vo `127.0.0.1:8088` (container FE).
- Block Python trong `deploy.sh` la **one-shot** idempotent de migrate site static
  sang proxy; khi 3 site da pass, block nay la no-op va **nen xoa** — moi sua doi
  nginx sau nay phai di qua file trong repo (`deploy/nginx/`).

## 8. Roadmap (khong bat buoc cho dot nay)

- Retention GHCR: workflow don tag cu (giu N release gan nhat).
- Tach image backend runtime slim (bo devDeps + src) + migration/seed bang one-off job.

## 9. Đối chiếu tiêu chí đánh giá CI/CD

Pipeline hiện có **đủ 7 chặng** (build → lint/tĩnh → test → security → package → deploy → monitor):

| # | Chặng | Workflow / công cụ | Gate |
|---|---|---|---|
| 1 | Build | `backend-ci.yml` (nest build), `frontend-ci.yml` (vite build) | fail build là fail PR |
| 2 | Lint / phân tích tĩnh | BE `eslint`; FE `lint-ratchet.mjs` (baseline 310 lỗi cũ, **chặn lỗi mới**) | PR fail khi vượt baseline |
| 3 | Test | BE `jest --runInBand` (unit + integration) | fail test là fail PR |
| 4 | Security / dependency | `security-ci.yml` (Gitleaks + `npm audit`), `production.yml/security` (Trivy image → SARIF Code Scanning) | secret/CVE critical chặn |
| 5 | Đóng gói Docker | buildx multi-stage → GHCR tag `$GITHUB_SHA` + GHA cache | validate nginx -t |
| 6 | Deploy tự động | `deploy.sh` (pull → migrate → up → smoke nội bộ) | smoke fail → rollback |
| 7 | Monitor / alert | `/health`, Loki+Grafana (log tập trung), Uptime Kuma + Telegram notify | health fail → restart + cảnh báo |

## 10. Quản lý secret — theo cơ chế nền tảng

| Secret | Nơi quản trị | Ghi chú |
|---|---|---|
| `VPS_SSH_KEY`/`VPS_HOST`/`VPS_USER`/`VPS_KNOWN_HOSTS` | GitHub Secrets/Environments | SSH deploy + pin known_hosts |
| `TELEGRAM_BOT_TOKEN`/`TELEGRAM_CHAT_ID` | GitHub Secrets | notify release |
| GHCR read PAT | `~/.docker/config.json` trên VPS (login 1 lần) | chỉ `read:packages` |
| `GRAFANA_ADMIN_PASSWORD` | `deploy/monitoring/.env` (không commit) | Grafana UI |
| App env (DB/JWT/Stripe...) | `.env` trên VPS, ngoài repo | compose `env_file` |

## 11. Thu thập minh chứng cho báo cáo

```bash
# Bảng deploy + green rate + thời gian (cần gh CLI + đã login):
./deploy/scripts/release-metrics.sh 30
```

- Mỗi release in bảng **"Release timing (commit → deploy xong)"** vào Job Summary
  → nguồn số liệu trực tiếp cho chỉ tiêu **≤ 15 phút**.
- Đủ **≥ 10 deploy trải đều**: mỗi PR merge vào `production` là 1 deploy —
  nhịp 2 PR/tuần thì ~6 tuần là đủ 10+ lần; không dồn nhiều release 1 ngày.
- Đủ **green ≥ 90%**: lấy từ cột conclusion của `release-metrics.sh`; khi fail,
  rollback tự động giữ production xanh, lần kế tiếp pass cân bằng lại tỉ lệ.

## 12. Vận hành monitoring (setup 1 lần)

```bash
# Trên VPS:
mkdir -p /opt/e-learning-monitoring && cd /opt/e-learning-monitoring
# copy nội dung deploy/monitoring/ từ repo sang đây, rồi:
docker compose up -d
```

- Grafana (3002) / Uptime Kuma (3003) / Loki (3100) chỉ bind `127.0.0.1`;
  truy cập qua SSH tunnel:
  `ssh -L 3002:127.0.0.1:3002 -L 3003:127.0.0.1:3003 <user>@<vps>`
- Uptime Kuma: tạo monitor `https://api.piemind.tech/health`
  (expected `"success":true`) + 3 FE host; nối notification Telegram →
  **alert khi site/API chết ngoài giờ deploy**.
- Grafana Explore: query log mọi container theo label `service`/`stack`
  (đây chính là "log tập trung").

## 13. Còn lại trong roadmap (không bắt buộc)

- Build cache Docker: **đã làm** (buildx + `cache-from: type=gha`).
- Retention GHCR: workflow dọn tag cũ.
- Tách image backend runtime slim (bỏ devDeps + src) + migration/seed one-off.
