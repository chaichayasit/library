# ระบบยืม-คืนหนังสือห้องสมุด (Advanced Library Management System)

ระบบยืม-คืนและจองหนังสือห้องสมุดระดับ Advanced พัฒนาด้วย **Node.js + Express + MySQL** แยกโครงสร้างหน้าบ้าน (Member Portal), หลังบ้าน (Staff & Admin Backoffice), ฐานข้อมูล, ระบบความปลอดภัย (JWT HttpOnly Cookie, RBAC, Double-Submit CSRF, Helmet, Rate Limit), และโมดูลขั้นสูงอย่างเป็นสัดส่วน

---

## โครงสร้างโปรเจกต์

```text
├── database/
│   ├── schema.sql               # MySQL 8.0 Schema (9 Tables + 1 Catalog View)
│   └── seed.sql                 # ข้อมูลตัวอย่างเริ่มต้น
├── src/
│   ├── config/                  # ตั้งค่า ENV และ MySQL Pool + Transaction Helper
│   ├── middlewares/             # Auth (JWT/RBAC), CSRF, Rate Limit, Error, Validation
│   ├── utils/                   # Logger, Date/Fine Calculator, Barcode & QR Generator
│   ├── services/                # Business Logic แยกตามโมดูล (Transaction Safe)
│   ├── controllers/             # HTTP Request/Response Handlers
│   ├── routes/                  # REST API Routes (/api/*)
│   ├── jobs/                    # Cron Job แจ้งเตือนวันคืน & หมดอายุการจอง
│   ├── scripts/initDb.js        # สคริปต์สร้างตาราง + Seed พร้อมแฮชรหัสผ่านจริง
│   ├── app.js                   # Express Application Assembly
│   └── server.js                # Entry Point & Graceful Shutdown
└── public/                      # Responsive UI (โทนสี Slate Navy + Warm Paper)
    ├── index.html               # หน้าแรก: ข่าวสาร & หนังสือแนะนำ
    ├── catalog.html             # ค้นหาหนังสือตามชื่อ ผู้แต่ง ISBN และหมวดหมู่
    ├── book-detail.html         # รายละเอียดหนังสือ สถานะเล่ม & ส่งคำขอจอง
    ├── member.html              # หน้าสมาชิก ประวัติยืม-คืน การจอง การแจ้งเตือน & QR Card
    ├── login.html               # เข้าสู่ระบบและสมัครสมาชิก
    └── admin/                   # หลังบ้าน (เจ้าหน้าที่ & Admin)
        ├── index.html           # Dashboard สถิติ & กราฟ Chart.js
        ├── books.html           # จัดการหนังสือ เล่มหนังสือ & พิมพ์ Barcode / QR
        ├── members.html         # จัดการสมาชิก สถานะ & โควตา
        ├── borrow-return.html   # เคาน์เตอร์ยืม-คืน กล้องสแกน Barcode/QR & คิวอนุมัติจอง
        └── reports.html         # รายงาน & ส่งออก Excel (.xlsx) / CSV / PDF
```

---

## คู่มือการติดตั้งและพัฒนาตามลำดับ 5 ระยะ

### ระยะที่ 1 – ติดตั้งและทดสอบระบบเริ่มต้น
1. ติดตั้ง **Node.js 18 LTS ขึ้นไป** และ **MySQL 8.0**
2. ติดตั้ง Dependencies:
   ```bash
   npm install
   ```
3. คัดลอกไฟล์สภาพแวดล้อมและกรอกรหัสผ่าน MySQL ของคุณ:
   ```bash
   copy .env.example .env
   ```
4. สร้างฐานข้อมูล ตาราง และข้อมูลตัวอย่าง (รหัสผ่านเริ่มต้นของบัญชีตัวอย่างคือ `Library@2026`):
   ```bash
   npm run db:init
   ```
5. ทดสอบรันเซิร์ฟเวอร์:
   ```bash
   npm run dev
   ```
   เปิดเบราว์เซอร์ไปที่ `http://localhost:3000/login.html` เพื่อตรวจสอบการ Login และสิทธิ์ผู้ใช้:
   - **Member**: `member1@library.local` / `Library@2026`
   - **Staff**: `staff@library.local` / `Library@2026`
   - **Admin**: `admin@library.local` / `Library@2026`

### ระยะที่ 2 – หน้าบ้าน (สมาชิก)
- `/index.html`: หน้าแรก ข่าวสาร และหนังสือแนะนำ
- `/catalog.html`: ค้นหาตามชื่อ ผู้แต่ง ISBN หมวดหมู่ และกรองเฉพาะเล่มที่ว่าง
- `/book-detail.html?id=1`: รายละเอียดหนังสือ สถานะแต่ละเล่ม และส่งคำขอจอง
- `/member.html`: ประวัติการยืม-คืน ต่ออายุการยืม (+7 วัน), ดูสถานะการจอง, การแจ้งเตือนวันคืน และบัตรสมาชิก QR Code

### ระยะที่ 3 – หลังบ้าน (เจ้าหน้าที่และ Admin)
- `/admin/index.html`: Dashboard KPIs, กราฟรายเดือน, สัดส่วนหมวดหมู่, หนังสือยอดนิยม และรายชื่อเกินกำหนดคืน
- `/admin/books.html`: เพิ่ม/แก้ไข/ลบหนังสือ และจัดการเล่มหนังสือ
- `/admin/members.html`: จัดการข้อมูลสมาชิก ปรับโควตา และระงับ/เปิดใช้งานสิทธิ์
- `/admin/borrow-return.html`: เคาน์เตอร์ยืม-คืน พร้อมตรวจสอบโควตาและคำนวณค่าปรับอัตโนมัติ

### ระยะที่ 4 – ระบบขั้นสูง
- **Barcode & QR Code**: สร้าง Code128 SVG และ QR Code สำหรับหนังสือแต่ละเล่มได้ที่ `/admin/books.html` และสแกนผ่านกล้องหรือเครื่องยิง USB ที่ `/admin/borrow-return.html`
- **ระบบจองและอนุมัติ**: สมาชิกกดจองจากหน้าแรก/รายละเอียด -> เจ้าหน้าที่กดอนุมัติเพื่อล็อกเล่ม (Reserve Hold) และแจ้งเตือนสมาชิกอัตโนมัติ
- **แจ้งเตือนกำหนดคืน**: `src/jobs/reminder.job.js` ทำงานอัตโนมัติทุกวันเวลา `08:00` น. (Asia/Bangkok) เพื่อแจ้งเตือนหนังสือใกล้ครบกำหนด, เกินกำหนด และล้างการจองที่หมดอายุ (รองรับ `NOTIFY_WEBHOOK_URL` สำหรับส่งต่อ LINE/Discord/Email Relay)
- **รายงานและการส่งออก**: `/admin/reports.html` รองรับส่งออก **Excel (.xlsx)**, **CSV (UTF-8 BOM)** และ **PDF (.pdf)**

### ระยะที่ 5 – ทดสอบความปลอดภัย การใช้งานพร้อมกัน และ Deploy ขึ้น VPS
- **Concurrency Safety**: การยืม-คืนและอนุมัติการจองใช้ `withTransaction()` ร่วมกับ `SELECT ... FOR UPDATE` บน MySQL InnoDB เพื่อป้องกัน Race Condition เมื่อมีเจ้าหน้าที่ทำรายการพร้อมกันหลายคน
- **Security**: ป้องกันด้วย `helmet` (Security Headers + CSP), `express-rate-limit`, `bcryptjs`, JWT ใน `HttpOnly` Cookie, Double-Submit CSRF Token (`X-CSRF-Token`), และ `audit_logs`
- **ข้อแนะนำก่อนขึ้น Production จริง**:
  1. ตั้งค่า `NODE_ENV=production`, `COOKIE_SECURE=true`, และเปลี่ยน `JWT_SECRET` เป็นค่าสุ่มความยาว 64 ตัวอักษรขึ้นไป
  2. นำฟอนต์ภาษาไทย (เช่น `THSarabunNew.ttf`) ใส่ใน `src/services/report.service.js` หากต้องการให้ PDF แสดงผลภาษาไทยเต็มรูปแบบ (หรือใช้ Excel/CSV ที่รองรับภาษาไทยสมบูรณ์แล้ว)
  3. รันบน VPS ด้วย PM2 และตั้ง Nginx Reverse Proxy + HTTPS (Let's Encrypt):
     ```bash
     npm install -g pm2
     pm2 start src/server.js --name library-system
     pm2 save
     ```
