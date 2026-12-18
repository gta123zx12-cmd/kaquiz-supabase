# KaQuiz

แพลตฟอร์มสร้างและเล่น Quiz แบบสด ผู้จัดสร้างคำถาม เปิดห้องด้วย Game PIN และให้ผู้เล่นเข้าร่วมผ่านโทรศัพท์ได้ทันที รองรับการสร้างคำถามด้วย AI, รายงานสรุปเกม และระบบผู้ดูแล

## ฟีเจอร์ปัจจุบัน

### บัญชีผู้ใช้

- สมัครสมาชิกและเข้าสู่ระบบด้วยอีเมล/รหัสผ่าน
- Authentication แบบ JWT ผ่าน HTTP-only cookie
- หน้าเข้าสู่ระบบ ลงทะเบียน ลืมรหัสผ่าน และตั้งรหัสผ่านใหม่
- หน้า Settings สำหรับดูข้อมูลบัญชีและออกจากระบบ
- รองรับธีมสว่าง/มืด

> หมายเหตุ: ระบบรีเซ็ตรหัสผ่านสำหรับผู้ใช้ทั่วไปในปัจจุบันเป็น flow แบบง่ายที่ใช้อีเมลและรหัสใหม่ โดยยังไม่มีการยืนยันอีเมลหรือ OTP ส่วนบัญชีที่อยู่ใน `ADMIN_EMAILS` จะถูกปิดกั้นจาก flow นี้

### การจัดการ Quiz

- สร้าง แก้ไข และลบ Quiz ของตนเอง
- กำหนดชื่อและคำอธิบาย Quiz
- เพิ่ม แก้ไข ลบ และเรียงคำถาม
- กำหนดเวลา 5–120 วินาทีและคะแนน 100–2,000 คะแนนต่อคำถาม
- เพิ่มตัวเลือกและกำหนดคำตอบที่ถูกต้อง
- อัปโหลดรูปประกอบคำถามผ่าน UploadThing
- สร้างชุดคำถามภาษาไทยด้วย AI พร้อม preview ก่อนบันทึก
- AI รองรับ model fallback ข้าม Provider (Gemini, OpenRouter, NVIDIA, Groq, Cerebras, Mistral) โดยเพิ่ม Provider ใหม่ได้แค่ใส่ API Key
- Gemini ใช้โมเดล `gemini-flash-lite-latest` และสลับใช้คีย์สำรองได้เมื่อคีย์แรกติดลิมิต
- สร้างคำถามแบบหลายรอบ: ถ้าได้ไม่ครบจำนวนที่เลือก ระบบจะขอเพิ่มจนครบ ไม่หยุดที่จำนวนที่โมเดลแรกตอบ
- ตรวจและตัดคำถามซ้ำจากผลลัพธ์ AI
- กรอกชื่อและคำอธิบาย Quiz จากผล AI ให้อัตโนมัติ

Schema รองรับ `MULTIPLE_CHOICE`, `TRUE_FALSE` และ `TYPE_ANSWER` แต่หน้าเล่นในปัจจุบันเน้นคำถามแบบเลือกคำตอบเป็นหลัก และยังไม่มีช่องพิมพ์คำตอบสำหรับ `TYPE_ANSWER`

### การเปิดห้องและเล่นเกม

- สร้าง Game PIN 6 หลัก
- Lobby แสดงรายชื่อผู้เล่นและ QR Code สำหรับเข้าร่วม
- คลิก QR Code เพื่อขยายเต็มหน้าจอ
- ผู้เล่นเข้าร่วมด้วย PIN และชื่อเล่น โดยไม่ต้องสมัครบัญชี
- ป้องกันชื่อเล่นซ้ำภายในห้องเดียวกัน
- แสดงคำถาม ตัวเลือก และเวลานับถอยหลัง
- คำนวณคะแนนตามเวลาที่เซิร์ฟเวอร์รับคำตอบ ไม่อิงนาฬิกาเครื่องผู้เล่น และบันทึกคำตอบกับคะแนนใน transaction เดียว
- ส่งคำตอบเดิมซ้ำได้เพื่อกู้ผลเมื่อการเชื่อมต่อสะดุด โดยไม่บวกคะแนนซ้ำ
- หน้าผู้เล่นป้องกัน request ซ้อน กู้สถานะคำตอบที่บันทึกแล้ว และโหลดสถานะใหม่เมื่อกลับเข้าแท็บหรือเชื่อมต่ออินเทอร์เน็ตอีกครั้ง
- แสดงเฉลยพร้อมจำนวนคนที่เลือกแต่ละคำตอบเป็นตัวเลข (ไม่แสดงชื่อ) พร้อมแอนิเมชันและแถบสัดส่วน โดยนับเฉพาะห้องปัจจุบัน
- แสดงตารางคะแนนและอันดับสุดท้าย
- Auto Play สำหรับเดินเกมจากเฉลยไปยังข้อถัดไป (พักช่วงเฉลย 6 วินาทีเพื่ออ่านจำนวนคำตอบ)
- เสียงประกอบ เพลง และปุ่ม mute สำหรับ Host
- Host heartbeat ทุก 15 วินาที
- Admin ปิดห้องที่ขาด heartbeat เกิน 60 วินาทีเมื่อโหลดข้อมูล Admin

การอัปเดตสถานะเกมใช้ **Supabase Realtime Broadcast** บน channel `game:<pin>` โดย REST API ยังเป็น source of truth และส่ง broadcast หลังการเปลี่ยนแปลง (มีผู้เล่นเข้า, ส่งคำตอบ, เปลี่ยนสถานะ/ข้อคำถาม) ส่วน polling ช้า ๆ ทุก 8 วินาทีจะทำงานเฉพาะเมื่อ realtime หลุดเท่านั้น

### Dashboard และรายงาน

Dashboard แสดง:

- จำนวน Quiz
- จำนวนเกมที่เคยเปิด
- จำนวนผู้เล่นรวม
- คะแนนเฉลี่ย
- Quiz ที่แก้ไขล่าสุด

หน้ารายงานแสดงประวัติเซสชันที่ผู้ใช้เป็น Host เช่น Quiz, PIN, วันที่, สถานะ และจำนวนผู้เล่น กดแต่ละรายการเพื่อเปิด `/reports/[id]` ดูอันดับ คะแนน จำนวนข้อที่ตอบถูก และขยายดูคำตอบ/เฉลย/เวลาตอบ/คะแนนรายข้อของผู้เล่นแต่ละคนได้ เฉพาะ Host ของเซสชันนั้นเท่านั้นที่เข้าถึงรายละเอียดได้ ข้อมูลคำถามและเฉลยอ้างอิง Quiz ปัจจุบัน ไม่ใช่ snapshot ตอนเล่น รองรับ Export CSV สองแบบ: สรุปคะแนนรายคน และคำตอบรายข้อ (หนึ่งแถวต่อผู้เล่นต่อคำถาม) พร้อม UTF-8 BOM สำหรับ Excel และป้องกัน formula injection ทั้งสองแบบดาวน์โหลดได้เฉพาะ Host ผ่าน `/api/reports/[id]/export?type=summary` หรือ `type=answers` ข้อมูลเกมที่ยังไม่จบเป็นผล ณ เวลาดาวน์โหลด และยังไม่มีรายงานคำถามที่ตอบผิดบ่อย

### ระบบผู้ดูแล

ผู้ใช้ที่มีอีเมลอยู่ใน `ADMIN_EMAILS` สามารถเข้า `/admin` เพื่อ:

- ดูจำนวนผู้ใช้ Quiz เซสชัน และผู้เล่นทั้งระบบ
- ดูห้องที่ยังไม่จบและตรวจหาห้องที่ขาด heartbeat
- ดูรายการผู้ใช้ Quiz และเซสชันล่าสุด
- บังคับจบเซสชัน
- ลบ Quiz ที่ยังไม่มีประวัติการเล่น
- ลบผู้ใช้ทั่วไปที่ยังไม่มี Quiz หรือประวัติการเปิดเกม

API Admin ตรวจสิทธิ์จาก HTTP-only cookie และตรวจอีเมลกับ `ADMIN_EMAILS` ฝั่ง server ทุกครั้ง ไม่ได้อาศัยการซ่อนเมนูฝั่ง client เพียงอย่างเดียว

## เส้นทางหลัก

| Route | รายละเอียด | สิทธิ์ |
|---|---|---|
| `/` | หน้า Landing | สาธารณะ |
| `/login` | เข้าสู่ระบบ | สาธารณะ |
| `/register` | สมัครสมาชิก | สาธารณะ |
| `/forgot-password` | กรอกอีเมลเพื่อเปลี่ยนรหัส | สาธารณะ |
| `/reset-password` | ตั้งรหัสผ่านใหม่ | สาธารณะ |
| `/dashboard` | ภาพรวมบัญชี | ผู้ใช้ที่เข้าสู่ระบบ |
| `/quizzes` | รายการ Quiz ของตนเอง | ผู้ใช้ที่เข้าสู่ระบบ |
| `/quizzes/new` | สร้าง Quiz เองหรือด้วย AI | ผู้ใช้ที่เข้าสู่ระบบ |
| `/quizzes/[id]/edit` | แก้ไข Quiz และคำถาม | เจ้าของ Quiz |
| `/quizzes/[id]/host` | สร้างห้องเกม | เจ้าของ Quiz |
| `/library` | คลัง Quiz สาธารณะ | สาธารณะ |
| `/library/[id]` | รายละเอียด + โฮสต์/คัดลอก quiz สาธารณะ | สาธารณะ (โฮสต์/ก๊อปต้อง login) |
| `/host/[pin]` | หน้าควบคุมเกม | Host ของห้อง |
| `/join` | กรอก Game PIN | สาธารณะ |
| `/play/[pin]` | เข้าร่วมและเล่นเกม | สาธารณะ |
| `/reports` | ประวัติเกมที่เป็น Host | ผู้ใช้ที่เข้าสู่ระบบ |
| `/reports/[id]` | อันดับและคำตอบรายข้อของผู้เล่น | Host ของเซสชัน |
| `/settings` | ข้อมูลบัญชี | ผู้ใช้ที่เข้าสู่ระบบ |
| `/admin` | ระบบจัดการส่วนกลาง | อีเมลใน `ADMIN_EMAILS` |

## เทคโนโลยี

- Next.js 16 (App Router) และ React 19
- TypeScript
- Tailwind CSS 4 และ Radix UI
- Prisma 7 และ Supabase PostgreSQL (transaction pooler 6543 + session pooler 5432)
- Supabase Realtime (Broadcast) และ `@supabase/supabase-js`
- Zustand
- React Hook Form และ Zod
- JWT (`jose`) และ bcryptjs
- UploadThing
- OpenAI-compatible SDK สำหรับ OpenRouter/NVIDIA/Gemini/Groq/Cerebras/Mistral
- Vercel

> `socket.io` และ standalone socket server ถูกนำออกแล้ว — เกมใช้ Supabase Realtime Broadcast + REST API แทน

## Environment variables

สร้างไฟล์ `.env` ที่ root ของโปรเจกต์:

```env
# Required — Supabase Postgres (transaction pooler สำหรับ runtime)
DATABASE_URL="postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres?sslmode=require"
# Session pooler สำหรับ Prisma migrations (5432)
DIRECT_URL="postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres?sslmode=require"
JWT_SECRET="replace-with-a-long-random-secret"

# Supabase Realtime (publishable key ใช้ได้ทั้ง client และ server broadcast)
NEXT_PUBLIC_SUPABASE_URL="https://<project-ref>.supabase.co"
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="sb_publishable_..."

# Admin: คั่นหลายอีเมลด้วย comma
ADMIN_EMAILS="admin@example.com"

# Upload images
UPLOADTHING_TOKEN="..."

# AI: ตั้งอย่างน้อยหนึ่ง provider (ใส่เพิ่มได้เพื่อให้ fallback ยาวขึ้น)
# Gemini คือ provider ตัวแรก และใช้โมเดล gemini-flash-lite-latest เท่านั้น
GEMINI_API_KEY="..."
GEMINI_API_KEY2="..."
GEMINI_BASE_URL="https://generativelanguage.googleapis.com/v1beta/openai"
OPENROUTER_API_KEY="..."
NVIDIA_API_KEY="..."
GROQ_API_KEY="..."
CEREBRAS_API_KEY="..."
MISTRAL_API_KEY="..."

# Optional; default 110000 ms (งบเวลาต่อนรอบ แล้วค่อยขอรอบใหม่)
AI_GENERATION_BUDGET_MS="110000"

# Optional; ลำดับ Provider เช่น "groq,openrouter,nvidia"
AI_PROVIDER_ORDER="gemini,gemini2,openrouter,nvidia,groq,cerebras,mistral"
```

รายละเอียด:

| Variable | การใช้งาน |
|---|---|
| `DATABASE_URL` | เชื่อมต่อ Supabase Postgres ผ่าน transaction pooler (6543) สำหรับแอป และเป็น fallback ของ Prisma CLI |
| `DIRECT_URL` | URL สำหรับ Prisma migrations ผ่าน session pooler (5432) ต้องเป็น database เดียวกับ `DATABASE_URL` |
| `JWT_SECRET` | ลงนามและตรวจสอบ auth token ควรเป็นค่าสุ่มยาวอย่างน้อย 32 bytes |
| `NEXT_PUBLIC_SUPABASE_URL` | URL ของโปรเจกต์ Supabase (ใช้ฝั่ง client สำหรับ Realtime) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key สำหรับ Supabase Realtime (ไม่ใช่ secret key) |
| `ADMIN_EMAILS` | รายชื่ออีเมล Admin คั่นด้วย comma บัญชีต้องสมัครในระบบแล้ว |
| `UPLOADTHING_TOKEN` | จำเป็นเมื่อใช้อัปโหลดรูป |
| `OPENROUTER_API_KEY` | ใช้สร้างคำถาม AI ผ่าน OpenRouter (free models) |
| `NVIDIA_API_KEY` | AI provider สำรองหรือ provider หลักอีกตัว |
| `GEMINI_API_KEY` | Google Gemini — provider ตัวแรกของ chain (แนะนำให้ใส่) |
| `GEMINI_API_KEY2` | คีย์สำรองของ Gemini สำหรับโมเดลเดียวกัน (free tier จำกัดโควตาต่อคีย์) |
| `GEMINI_BASE_URL` | endpoint ของ Gemini (ค่าเริ่มต้น `https://generativelanguage.googleapis.com/v1beta/openai`) |
| `GROQ_API_KEY` | Groq (เร็วมาก, มี free tier) — ไม่ใส่ก็ได้ |
| `CEREBRAS_API_KEY` | Cerebras (free tier) — ไม่ใส่ก็ได้ |
| `MISTRAL_API_KEY` | Mistral (free tier) — ไม่ใส่ก็ได้ |
| `AI_GENERATION_BUDGET_MS` | งบเวลาต่อหนึ่ง request ของ model fallback หน่วยมิลลิวินาที |
| `AI_PROVIDER_ORDER` | ลำดับ Provider ที่จะลอง คั่นด้วย comma |

### การสร้างคำถามด้วย AI

`POST /api/ai/generate-questions` รับ `topic`, `count`, `difficulty` และ `existingQuestions` (คำถามที่มีอยู่แล้ว
เพื่อไม่ให้ AI สร้างซ้ำ) แล้วตอบกลับพร้อมฟิลด์ `complete` กับ `remaining`

ลำดับ Provider เริ่มต้น: `gemini` → `gemini2` → `openrouter` → `nvidia` → `groq` → `cerebras` → `mistral`
โดย Provider ที่ไม่ได้ตั้ง API Key จะถูกข้าม และเปลี่ยนลำดับได้ด้วย `AI_PROVIDER_ORDER`

Gemini เป็นแบบ **pin model** คือใช้ `gemini-flash-lite-latest` เท่านั้น ไม่ต้องยิงไปอ่าน catalog
ส่วน Provider อื่นจะอ่านรายการโมเดลจาก `/v1/models` แล้วจัดอันดับ (โมเดลสาย reasoning / code
จะถูกจัดไว้ท้ายสุด)

ตัว route จะไล่ model chain ของทุก Provider ที่ตั้ง API Key ไว้ โดยตัด model ที่เพิ่งพังออกชั่วคราว
ถ้างบเวลาต่อรอบหมดก่อนได้ครบ ระบบจะตอบกลับเท่าที่ได้ พร้อมบอกว่าขาดอีกกี่ข้อ แล้วฝั่ง client
(`src/lib/ai/client-generator.ts`) จะยิง request ใหม่เพื่อสร้างส่วนที่เหลือจนครบ
วิธีนี้ทำให้จำนวนคำถามที่เลือกไม่ถูกจำกัดด้วยเวลาสูงสุดของ serverless function

## เริ่มต้นพัฒนา

### ความต้องการ

- Node.js 20.9 ขึ้นไป
- npm
- Supabase PostgreSQL (หรือ PostgreSQL ที่รองรับ Supabase Realtime)

### ติดตั้ง

```bash
git clone <repository-url>
cd kaquiz
npm install
```

สร้าง `.env` ตามหัวข้อ Environment variables จากนั้นรัน migration:

```bash
npx prisma migrate dev
npm run dev
```

เปิด [http://localhost:3000](http://localhost:3000)

### คำสั่งที่ใช้บ่อย

```bash
npm run dev       # Development server
npm run lint      # ESLint
npx tsc --noEmit  # TypeScript check
npm run build     # prisma migrate deploy (DIRECT_URL) แล้ว production build
npm run start     # Production server
```

`npm install` จะรัน `prisma generate` ผ่าน `postinstall` และ `npm run build` จะรันคำสั่งต่อไปนี้:

```bash
prisma migrate deploy && next build
```

## Deployment บน Vercel

1. เชื่อม repository กับ Vercel
2. เพิ่ม environment variables ที่ต้องใช้
3. ตั้ง Function Max Duration เป็น 300 วินาทีสำหรับ AI generation
4. Deploy หรือ Redeploy

การสร้างคำถามด้วย AI ถูกออกแบบให้ทนต่อข้อจำกัด 300 วินาทีของ Vercel แล้ว แต่ละ request จำกัดเวลาตัวเองไว้ที่ `AI_GENERATION_BUDGET_MS` (ค่าเริ่มต้น 110 วินาที) แล้วตอบกลับพร้อมจำนวนที่ยังขาด ฝั่ง client จะยิงรอบใหม่เพื่อสร้างต่อจนครบจำนวนที่เลือก จึงไม่จำเป็นต้องพยายามยัดทุกคำถามไว้ใน function เดียว

Production build จะใช้ `prisma migrate deploy` ก่อน Next.js build โดยอัตโนมัติ ดูรายละเอียดเพิ่มเติมใน [VERCEL_DEPLOY.md](VERCEL_DEPLOY.md)

ปัจจุบันไม่จำเป็นต้อง deploy Socket.IO server แยก — ใช้ Supabase Realtime Broadcast ร่วมกับ REST API

## ข้อจำกัดที่ทราบ

- Realtime ใช้ public broadcast channel ต่อห้อง (`game:<pin>`) โดยส่งเพียงสัญญาณให้ client โหลดสถานะใหม่ ไม่ได้ส่งข้อมูลลับใน payload; หาก realtime หลุด client จะ fallback polling ช้า ๆ ทุก 8 วินาที
- เครือข่ายช้าหรือการพักแท็บของมือถืออาจทำให้เห็นข้อใหม่ช้า ระบบจะแสดงปัญหาการเชื่อมต่อและลองใหม่ คำตอบใหม่รับเฉพาะข้อปัจจุบันในสถานะ `QUESTION` (ผ่อนผันเวลาส่ง 1.5 วินาที แต่ไม่รับหลัง Host ปิดข้อ) ส่วนคำตอบที่บันทึกแล้วสามารถส่งซ้ำเพื่อกู้ผลได้
- `TYPE_ANSWER` ยังไม่มี UI สำหรับพิมพ์คำตอบระหว่างเกม
- รูปคำถามถูกอัปโหลดและบันทึกได้ แต่ยังไม่แสดงในหน้าการเล่น
- `coverImage` มีใน schema แต่ยังไม่มี UI ใช้งานครบวงจร
- Settings ยังแก้ไขโปรไฟล์ไม่ได้
- รายงานยังไม่มีการวิเคราะห์รายคำถามแบบรวมทั้งห้อง
- ยังไม่มี automated test suite ครอบคลุมระบบ แต่มี unit tests สำหรับ CSV export: `node --test src/lib/report-csv.test.mjs` (Node.js 24)
- Public game state เปิดตาม PIN เพื่อให้ผู้เล่นเข้าร่วมได้

## Roadmap

### คลัง Quiz สาธารณะ (V1 ใช้งานแล้ว)

- เจ้าของกดเผยแพร่จาก `/quizzes` หรือ `/quizzes/[id]/edit` (ต้องมี ≥1 ข้อ)
- หน้าคลัง `/library` ค้นหา + กรองหมวด/ความยาก + เรียงใหม่สุด/เล่นเยอะ/ก๊อปเยอะ
- หน้า `/library/[id]` ดูตัวอย่างคำถามแบบซ่อนเฉลย แล้วกดโฮสต์เลยหรือคัดลอกมาแก้
- API: `PATCH /api/quizzes/[id]/publish`, `GET /api/quizzes/public`, `GET /api/quizzes/public/[id]`, `POST /api/quizzes/[id]/fork`
- `POST /api/games` อนุญาตให้ host quiz ที่ `isPublished=true` ได้ พร้อมนับ `playCount`

### แนวทางพัฒนาต่อ

- ใช้ token หรือ OTP สำหรับ password reset
- รองรับคำถามแบบพิมพ์คำตอบครบวงจร
- แสดงรูปคำถามระหว่างเล่น
- เพิ่มรายงานเชิงลึกเพิ่มเติมจาก CSV export
- พิจารณา private Realtime channel + RLS บน `realtime.messages` หากต้องการจำกัดผู้ส่ง event ต่อห้อง
- พิจารณา rate limiting แบบ distributed/WAF เพิ่มเติมหากมี traffic สูง (ปัจจุบันเก็บ fixed-window counters ใน Postgres)
- เพิ่ม automated tests

## เอกสารเพิ่มเติม

- [VERCEL_DEPLOY.md](VERCEL_DEPLOY.md) — การ deploy และ environment variables
- [design.md](design.md) — แนวคิดสถาปัตยกรรมและการออกแบบเดิม
