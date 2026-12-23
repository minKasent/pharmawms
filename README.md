<p align="center">
  <img src="frontend/public/logo-banner.svg" alt="PharmaWMS · Quản lý kho thuốc và dự báo nhu cầu" width="100%" />
</p>

# PharmaWMS · Quản lý kho thuốc và dự báo nhu cầu

[![PharmaWMS CI/CD Pipeline](https://github.com/minKasent/pharmawms/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/minKasent/pharmawms/actions/workflows/ci-cd.yml)
[![Live Production](https://img.shields.io/badge/Production-https%3A%2F%2Fminkas.tech-0e8573)](https://minkas.tech)
[![Swagger OpenAPI 3.1](https://img.shields.io/badge/OpenAPI_3.1-Swagger_UI-2563eb)](https://minkas.tech/swagger-ui/index.html)

PharmaWMS theo dõi thuốc theo lô, hạn dùng và vị trí kệ. Khi xuất, hệ thống ưu tiên lô đủ điều kiện có hạn dùng gần nhất (FEFO). Khi lập kế hoạch mua, hệ thống kết hợp dự báo lượng xuất trong 28 ngày với lượng dự kiến dùng kịp và hàng đang về. Nhân viên mua hàng lập đơn, dược sĩ phụ trách duyệt.

Đồ án tham khảo hướng dẫn thực hành tốt bảo quản thuốc (GSP) trong Thông tư 36/2018/TT-BYT và các văn bản sửa đổi. Phần mềm đối chiếu điều kiện bảo quản đã khai báo với khu vực lưu trữ. Việc đo nhiệt độ và đánh giá cơ sở đạt GSP nằm ngoài phạm vi đồ án.

## Kiến trúc Hệ thống

```mermaid
flowchart LR
  User["Trình duyệt (Dược sĩ / Thủ kho / Mua hàng)"] -->|"HTTPS TLS 1.3"| Caddy["Caddy 2 Reverse Proxy (minkas.tech)"]
  Caddy -->|"HttpOnly Cookie Session"| NextBFF["Frontend + BFF (Next.js 16 · Port 3000)"]
  Caddy -->|"/swagger-ui · /api/v1"| Backend["Backend Modular Monolith (Spring Boot 4.1 · Java 21 · Port 8080)"]
  NextBFF -->|"Bearer JWT nội bộ"| Backend
  Backend -->|"JDBC + Flyway"| PG[("PostgreSQL 17 (Sổ cái bất biến)")]
  Backend -->|"Cache KPI"| Redis[("Redis 7")]
  Backend -->|"X-Internal-Api-Key"| AI["AI Service (FastAPI · LightGBM · SHAP · Port 8000)"]
```

| Thành phần | Công nghệ | Cổng |
|---|---|---|
| **Backend** | Spring Boot 4.1 / Java 21 / Spring Modulith / PostgreSQL 17 / Redis 7 | `8080` |
| **AI Service** | Python 3.12 / FastAPI / LightGBM (`tweedie`) / TreeSHAP | `8000` |
| **Frontend** | Next.js 16 (App Router, Cache Components, BFF Cookie Session) | `3000` |

Backend được thiết kế theo kiến trúc **Modular Monolith** (`IAM`, `Catalog`, `Inventory`, `Purchasing`, `Forecasting`) kiểm chứng biên giới mô-đun tự động bằng `ApplicationModules.verify()`. Frontend giao tiếp qua tầng BFF `/api/backend/...`, lưu JWT trong `HttpOnly` cookie và tự động xoay vòng Refresh Token.

## Mô phỏng 4 cách đặt hàng cho 56 mặt hàng trong 180 ngày

| Cách đặt hàng | Tỷ lệ đáp ứng | Số ngày thiếu cộng dồn theo mặt hàng | Giá trị loại khỏi tồn | Giá trị tồn bình quân |
|---|---:|---:|---:|---:|
| P0 · Ngưỡng cố định | 96,11% | 387 | 860.339.950 ₫ | 659.707.781 ₫ |
| P1 · Trung bình trượt | 98,04% | 173 | 269.926.120 ₫ | 481.872.503 ₫ |
| P2 · LightGBM | 98,63% | 109 | 113.511.900 ₫ | 471.734.424 ₫ |
| P3 · LightGBM và xét hạn dùng | 99,66% | 43 | 1.601.450 ₫ | 398.095.427 ₫ |

[Nguồn số liệu mô phỏng](scripts/simulation_results.json). Tỷ lệ đáp ứng bằng lượng đã cấp chia cho lượng yêu cầu. Mô phỏng loại các lô còn hạn dưới 90 ngày khỏi lượng có thể xuất. Trên web, mốc này chỉ dùng để cảnh báo. Các phương án còn khác nhau về khuyến mại và điều kiện nhận lô nên chưa thể tách riêng hiệu quả của mô hình dự báo.

## Chạy nhanh bằng Docker Compose

```bash
cd infra
cp .env.example .env   # chỉnh mật khẩu nếu cần
docker compose up --build
```

Sau khi healthy:

- Web: http://localhost:3000
- API: http://localhost:8080/actuator/health
- AI: http://localhost:8000/health
- OpenAPI: http://localhost:8080/swagger-ui.html

### Tài khoản demo

Mật khẩu mặc định: `Demo@123` (đổi bằng `DEMO_PASSWORD`).

| Username | Vai trò |
|---|---|
| `admin` | Quản trị hệ thống |
| `duocsi` | Dược sĩ phụ trách (duyệt đơn / duyệt kiểm kê) |
| `thukho` | Thủ kho (nhập / xuất / kiểm kê) |
| `muahang` | Nhân viên mua hàng (đơn mua / đề xuất nhập) |

Người lập không được tự duyệt đơn mua hoặc phiếu kiểm kê (tách nhiệm vụ).

## Chạy local (dev)

Cần: JDK 21, Maven 3.9+, Node 22+, Python 3.12+, Docker (Postgres + Redis).

```bash
# 1. Hạ tầng
cd infra && docker compose up -d postgres redis

# 2. Backend
cd ../backend
mvn spring-boot:run

# 3. AI (cần AI_API_KEY trùng backend)
cd ../ai-service
python -m venv .venv
# Windows: .\.venv\Scripts\Activate.ps1
source .venv/bin/activate
pip install -r requirements.txt
AI_API_KEY=dev-internal-key uvicorn app.main:app --port 8000

# 4. Frontend
cd ../frontend
cp .env.example .env.local
npm install
npm run dev
```

Biến môi trường quan trọng:

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `DB_URL` / `DB_PASSWORD` | localhost Postgres | Kết nối DB |
| `REDIS_HOST` | localhost | Cache |
| `AI_BASE_URL` / `AI_API_KEY` | `http://localhost:8000` / `dev-internal-key` | Gọi AI |
| `JWT_PRIVATE_KEY_PEM` / `JWT_PUBLIC_KEY_PEM` | (trống) | RSA cho JWT; trống = khóa tạm, mất khi restart |
| `BACKEND_URL` (frontend) | `http://localhost:8080` | BFF gọi backend |
| `DEMO_ENABLED` / `DEMO_PASSWORD` | true / `Demo@123` | Seed tài khoản demo |

## Dữ liệu giả lập + huấn luyện mô hình

```bash
# Reset DB rồi nạp ~24 tháng giao dịch (hỗ trợ --today YYYY-MM-DD để tái lập dữ liệu cố định)
cd scripts
python datagen/seed.py --reset --today 2026-10-12
python run_forecast.py

# Mô phỏng đối chứng 4 chính sách tồn kho (P0 Min/Max vs P1 MA vs P2 LightGBM vs P3 LightGBM + Expiry-Aware)
python simulate_policies.py
```

Sau khi huấn luyện, mở **Dự báo nhu cầu** để so sánh sai số giữa các phương pháp. Mở **Đề xuất nhập** để xem lượng cần mua và cách tính.

## Kiểm thử toàn hệ thống

```bash
# 1. Backend (Unit + Modulith + Testcontainers PostgreSQL & Redis)
cd backend && ./mvnw test

# 2. AI Service (Feature leakage guard, scale-free MASE, LightGBM + SHAP, seed integrity)
cd ai-service && pytest

# 3. Frontend (Unit tests + TypeScript strict + ESLint)
cd frontend && npm test && npm run typecheck && npm run lint

# 4. E2E Smoke Test (yêu cầu hệ thống đang chạy)
python scripts/smoke_test.py
```

## Triển khai Production (Azure + Caddy HTTPS + CI/CD)

Bản dùng thử được triển khai trên **Microsoft Azure** với chứng chỉ SSL/TLS Let's Encrypt tự động qua Caddy:

- **Web App (HTTPS):** https://minkas.tech (và https://www.minkas.tech)
- **Swagger UI (HTTPS):** https://minkas.tech/swagger-ui/index.html
- **OpenAPI 3.1 Spec:** https://minkas.tech/v3/api-docs

### 1. Triển khai 1 lệnh lên máy chủ Ubuntu (Azure VM)

```bash
chmod +x infra/deploy-azure.sh infra/backup-db.sh
sudo DOMAIN=minkas.tech ./infra/deploy-azure.sh
sudo ./infra/backup-db.sh --install-cron
```

### 2. Kiểm tra và triển khai tự động

[GitHub Actions](.github/workflows/ci-cd.yml) kiểm thử backend, dịch vụ dự báo và giao diện, sau đó chạy thử các quy trình nghiệp vụ bằng Docker Compose. Khi nhánh `main` vượt qua các bước kiểm tra, hệ thống triển khai lên Azure và kiểm tra lại dịch vụ qua HTTPS.

## Cấu trúc thư mục

```
pharmawms/
  .github/          GitHub Actions CI/CD (ci-cd.yml) & Dependabot
  backend/          Spring Boot modular monolith
  ai-service/       FastAPI + LightGBM
  frontend/         Next.js App Router
  infra/            docker-compose (dev & prod) + Caddyfile + deploy-azure.sh + backup-db.sh
  scripts/          seed dữ liệu + chạy forecast + mô phỏng 4 chính sách + E2E smoke test
```

## Ghi chú bảo mật demo

- Không commit file `.env` / khóa JWT / mật khẩu thật.
- Cookie auth chỉ nên `Secure` trên HTTPS (`COOKIE_SECURE=true` trong production).
- `AI_API_KEY` là shared secret nội bộ giữa backend và AI service (header `X-Internal-Api-Key`).
