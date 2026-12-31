# Zenail CRM

Zenail là hệ thống CRM và đặt lịch cho tiệm nail nhiều chi nhánh, tối ưu cho giao diện mobile-first. Dự án gồm luồng đặt lịch cho khách và khu vực vận hành riêng cho `admin`, `manager`, `master`.

## Tổng quan

### Luồng khách hàng

- Chọn chi nhánh
- Chọn dịch vụ
- Chọn thợ
- Chọn khung giờ còn trống
- Xác nhận đặt lịch
- Xem lại lịch hẹn bằng `booking_reference`

### Luồng nhân viên

- `admin`: quản lý chi nhánh, nhân sự, dịch vụ, doanh thu, yêu cầu dời lịch
- `manager`: quản lý lịch hẹn theo chi nhánh, thợ, doanh thu, yêu cầu dời lịch
- `master`: xem lịch cá nhân, chi tiết cuộc hẹn, cập nhật tài khoản

## Tính năng chính hiện có

- Đặt lịch công khai cho khách
- Quản lý nhiều chi nhánh
- Hỗ trợ nhiều dịch vụ trong một lịch hẹn
- Lookup lịch hẹn bằng `booking_reference` thay vì `appointment_id + phone`
- Hồ sơ khách hàng với lịch sử đặt lịch, ghi chú, số lượt hẹn, doanh thu hoàn thành
- Public booking tự tạo / tái sử dụng hồ sơ khách theo số điện thoại
- Hỗ trợ múi giờ theo từng chi nhánh
- Kiểm tra xung đột lịch tập trung trong backend
- Đăng nhập JWT cho nhân viên
- Chuyển ngôn ngữ Việt / Anh ở frontend
- Manager và master có thể tự sửa email, số điện thoại, mật khẩu
- CI chạy backend tests + frontend lint/build

## Công nghệ sử dụng

### Backend

- FastAPI
- SQLAlchemy
- Alembic
- PostgreSQL

### Frontend

- React
- Vite
- TypeScript
- React Router
- React Hook Form

## Triển khai Home Lab / k8s

Zenail chạy trên Home Lab Talos k8s, không phải chỉ Docker local.

- Hướng dẫn deploy trong repo: `AGENTS.md`, `HOMELAB_INFRA.md`, và `K8S_DEPLOY.md`
- Bản đồ hạ tầng Home Lab:
  `/Users/lirkangel/ProjectsStuff/ClaudeProj/Home Lab/APP_PROJECT_HANDOFF.md`
- Manifest k8s:
  `/Users/lirkangel/ProjectsStuff/AppsDeployment/zenail/manifest.yaml`
- Deploy bình thường: `git push gitlab main`

Nếu lỗi liên quan đến cluster, Flux, registry, Nginx Proxy Manager, DNS, hoặc
GitLab runner, đọc `HOMELAB_INFRA.md` trước khi sửa app code.

## Cấu trúc chính

```text
backend/
  app/
    routers/      # auth, public, admin, manager, master
    models/       # appointment, branch, staff, procedure...
    schemas/      # request/response schemas
    services/     # booking logic, output mapping
    scripts/      # seed data
frontend/
  src/
    pages/        # guest + staff pages
    layouts/      # guest/staff layouts
    state/        # auth, i18n, booking state
    api/          # typed API client
```

## Ảnh minh họa

### Screenshot tính năng chính

#### 1. Khách chọn chi nhánh và xem lịch gần nhất

![Khách chọn chi nhánh](docs/screenshots/guest-branch.png)

#### 2. Khách xem chi tiết lịch đã đặt

![Chi tiết lịch đã đặt](docs/screenshots/guest-booking-detail.png)

#### 3. Admin quản lý nhân sự

![Admin quản lý nhân sự](docs/screenshots/admin-staff.png)

#### 4. Manager quản lý lịch hẹn khách

![Manager quản lý lịch hẹn](docs/screenshots/manager-appointments.png)

#### 5. Master xem lịch cá nhân

![Master xem lịch cá nhân](docs/screenshots/master-schedule.png)

## Chạy local bằng Docker

Điều kiện:

- Docker Desktop

### 1. Tạo file env

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

### 2. Chạy toàn bộ stack

```bash
docker compose up --build
```

Sau khi chạy:

- Frontend: `http://localhost:5173`
- Frontend (LAN): `http://10.0.0.11:5173` (nếu muốn dùng `:3002` thì set `FRONTEND_PORT=3002`)
- Backend API: `http://localhost:8000`
- Backend API (LAN): `http://10.0.0.11:8000`
- Swagger docs: `http://localhost:8000/docs`
- Postgres: `localhost:5432`

Ghi chú khi truy cập từ thiết bị khác trong LAN:

- Set `PUBLIC_API_BASE_URL=http://10.0.0.11:8000` để frontend gọi đúng backend (tránh gọi `localhost` trên máy client).

Ghi chú khi chạy sau reverse proxy/HTTPS (vd `https://zenail.mathisterben.org`):

- Nên cấu hình reverse proxy route `"/api"` → backend (port `8000`).
- Sau đó set `PUBLIC_API_BASE_URL=/api` để frontend gọi API theo **same-origin** (tránh bị browser block mixed-content khi frontend chạy HTTPS nhưng backend là HTTP).

## Seed dữ liệu demo

Sau khi container đã lên:

```bash
docker compose exec backend uv run python -m app.scripts.seed
```

Để đổi dữ liệu mẫu tiếng Anh cũ sang tiếng Việt trên hệ thống đang chạy, không thêm tài khoản hay lịch hẹn:

```bash
python -m app.scripts.seed --update-only
```

### Tài khoản demo

- Admin: `admin@zenail.local` / `admin123`
- Manager chi nhánh A: `manager.a@zenail.local` / `manager123`
- Manager chi nhánh B: `manager.b@zenail.local` / `manager123`
- Master: `master.*@zenail.local` / `master123`

### Dữ liệu seed hiện có

- 2 chi nhánh:
  - `Zenail Nguyễn Trãi`
  - `Zenail Thảo Điền`
  - Số nhà là giả định, cần thay bằng địa chỉ thật
- Nhiều thợ theo từng chi nhánh
- 17 dịch vụ tiếng Việt, giá VND (`backend/app/scripts/sample_data.py`)
- Lịch hẹn mẫu để test dashboard và schedule

## Chạy backend không dùng Docker

```bash
cd backend
uv sync
uv run uvicorn app.main:app --reload
```

## API và hành vi đáng chú ý

### Endpoint chính

- `GET /health`
- `POST /api/auth/login`
- `GET /api/branches`
- `GET /api/branches/{branch_id}/procedures`
- `GET /api/branches/{branch_id}/availability` (giờ mà ít nhất một thợ còn rảnh)
- `GET /api/branches/{branch_id}/masters` (lọc theo `procedure_ids`, `start_time`)
- `GET /api/availability` (giờ trống của một thợ)
- `POST /api/appointments`
- `GET /api/appointments/by-reference/{booking_reference}`
- `GET /api/me`
- `PATCH /api/me`

### Điểm quan trọng

- Logic đặt lịch nằm chính trong `backend/app/services/booking.py`
- Mỗi chi nhánh có `timezone`, `open_time`, `close_time`
- Frontend staff chờ xác thực `/api/me` trước khi render route bảo vệ
- Manager không được chuyển thợ sang chi nhánh khác ngoài phạm vi cho phép

## CI / Deploy

- GitHub Actions (`.github/workflows/ci.yml`, remote `origin`): backend tests, frontend lint, frontend build. **Không deploy.**
- GitLab CI (`.gitlab-ci.yml`, remote `gitlab`): build image production → push registry `10.0.0.7:30500` → chạy migration → rollout lên k8s namespace `zenail`.
- Deploy: `git push gitlab main`. Chi tiết xem `K8S_DEPLOY.md`.

## Trạng thái hiện tại

- Backend test đang pass
- Frontend lint và build đang pass
- CI GitHub Actions đang xanh
- Production chạy trên Talos k8s: frontend nginx (build tĩnh) tại `http://10.0.0.7:30006` / `zenail.mathisterben.org`, backend uvicorn không `--reload`
- `scripts/deploy-from-github.sh` và `scripts/deploy_server.py` là cơ chế deploy cũ (docker compose + webhook), đã ngừng dùng từ 2026-06-02

## File nên đọc đầu tiên

### Setup nhanh theo từng thư mục

- Backend: `backend/README.md`
- Frontend: `frontend/README.md`

### Backend

- `backend/app/main.py`
- `backend/app/routers/public.py`
- `backend/app/routers/admin.py`
- `backend/app/routers/manager.py`
- `backend/app/routers/master.py`
- `backend/app/services/booking.py`
- `backend/app/scripts/seed.py`

### Frontend

- `frontend/src/App.tsx`
- `frontend/src/state/auth.tsx`
- `frontend/src/state/i18n.tsx`
- `frontend/src/pages/guest/`
- `frontend/src/pages/staff/admin/`
- `frontend/src/pages/staff/manager/`
- `frontend/src/pages/staff/master/`
