# StreamVault — ระบบคลาวด์ฝากและสตรีมมิ่งวิดีโอพร้อมจัดการสิทธิ์ความปลอดภัย & ABR

StreamVault คือแอปพลิเคชัน Android สำหรับจัดเก็บ ประมวลผล แชร์ลิงก์ และสตรีมมิ่งไฟล์วิดีโอโดยเฉพาะ มาพร้อมระบบประมวลผลวิดีโอเบื้องหลังผ่าน **WorkManager + Media3 Transformer** เพื่อแปลงไฟล์เป็น **360p, 480p, 720p และ 1080p** อัตโนมัติ ตัวเล่น **ExoPlayer Adaptive Bitrate Streaming (ABR)** และระบบจัดการสิทธิ์การเข้าถึง 4 ระดับบน **Firebase Cloud**

---

### User Review & Critical Decisions

> [!IMPORTANT]
> **สรุปการตัดสินใจทั้งหมดที่ยืนยันแล้ว**
> - **ชื่อแอปและภาษาหลัก**: **StreamVault** (เมนูภาษาไทย โทนมืดสไตล์โรงภาพยนตร์ **Dark Cinema**)
> - **สิทธิ์การมองเห็น 4 ระดับ (Visibility Tiers)**:
>   1. **ส่วนตัว (`PRIVATE`)**: เฉพาะเจ้าของบัญชีเท่านั้น
>   2. **เฉพาะบัญชีที่ได้รับอนุญาต (`RESTRICTED`)**: เฉพาะบัญชี Google ที่ระบุอีเมลไว้
>   3. **เฉพาะผู้มีลิงก์ (`UNLISTED`)**: ซ่อนจากฟีดสาธารณะ เปิดดูได้เฉพาะผู้มีลิงก์หรือรหัสแชร์
>   4. **สาธารณะ (`PUBLIC`)**: แสดงในหน้าค้นหาสาธารณะของแอป (ฟีดสาธารณะ) และเปิดดูผ่านลิงก์ได้
> - **ระบบป้องกันความปลอดภัยของลิงก์แชร์**: ตั้งรหัสผ่านก่อนดู (SHA-256 + Salt), กำหนดวันและเวลาหมดอายุของลิงก์, และเพิกถอนลิงก์ทันที
> - **การประมวลผลเบื้องหลังอัตโนมัติ**: ใช้ **WorkManager (`CoroutineWorker`)** ร่วมกับ Media3 `Transformer` แปลงไฟล์ที่อัปโหลดใหม่เป็น 4 ความละเอียด (`360p`, `480p`, `720p`, `1080p`) เบื้องหลังอัตโนมัติ พร้อมแจ้งความคืบหน้าและซิงค์ขึ้น Firestore แบบเรียลไทม์
> - **Adaptive Bitrate Streaming (ABR)**: ตัวเล่น Media3 `ExoPlayer` รองรับทั้งโหมด **อัตโนมัติ (ABR)** ที่ปรับความคมชัดตามความเร็วอินเทอร์เน็ตและบัฟเฟอร์แบบเรียลไทม์ และการสลับเลือกความละเอียดเอง (`360p–1080p`) ทันที
> - **หมายเหตุขอบเขต Backend**: ระบบ Firebase ในสภาพแวดล้อมนี้รองรับ **Cloud Firestore** และ **Google Sign-In** (ไม่มี Cloud Storage สำหรับไฟล์ไบนารีขนาดใหญ่) จึงเก็บไฟล์วิดีโอและไฟล์แปลง 360p–1080p ในพื้นที่ส่วนตัวของแอปบนอุปกรณ์ (พร้อมรองรับการผูก URL สตรีมมิ่ง HLS/MP4 ภายนอก) และเก็บข้อมูลเมตา สิทธิ์ ลิงก์แชร์ รหัสผ่าน และวันหมดอายุไว้บน Cloud Firestore

---

### 1. Overview & Core Concept

- **What It Does**:
  - **ฝากไฟล์วิดีโอเท่านั้น (Video-Only Vault)**: ตรวจสอบชนิดไฟล์ (`video/*`) และสกุลไฟล์วิดีโอทุกประเภท (`.mp4`, `.mkv`, `.mov`, `.avi`, `.webm`, `.flv`, `.3gp`, `.m4v`, `.ts` ฯลฯ) ป้องกันการอัปโหลดไฟล์ประเภทอื่น
  - **แปลงไฟล์เบื้องหลัง 4 ระดับอัตโนมัติ**: เมื่อนำเข้าวิดีโอใหม่ งาน `WorkManager` จะทำงานเบื้องหลังเพื่อแปลงไฟล์เป็น `360p`, `480p`, `720p` และ `1080p` โดยไม่บล็อกการใช้งานแอป พร้อมบันทึกความคืบหน้าและข้อมูลบิตเรต/ขนาดไฟล์แต่ละระดับขึ้น Firestore
  - **สตรีมมิ่งแบบ Adaptive Bitrate (ABR)**: ตัวเล่น Media3 `ExoPlayer` วัดแบนด์วิดท์เครือข่ายและสถานะบัฟเฟอร์แบบเรียลไทม์เพื่อสลับความคมชัดอัตโนมัติในโหมด **ABR Auto** และเปิดให้ผู้ชมกดเปลี่ยนความคมชัด `360p / 480p / 720p / 1080p` ได้เองโดยไม่สะดุด
  - **จัดการสิทธิ์และการแชร์ที่ปลอดภัย**: สร้างลิงก์แชร์ที่กำหนดสิทธิ์การมองเห็นได้ทั้ง **สาธารณะ**, **เฉพาะผู้มีลิงก์**, **เฉพาะบัญชีที่อนุญาต**, หรือ **ส่วนตัว** พร้อมเปิด/ปิดรหัสผ่านก่อนรับชมและกำหนดวันหมดอายุได้
- **Target Audience / Persona**: ผู้ใช้ทั่วไปและผู้สร้างคอนเทนต์ที่ต้องการฝากและแชร์วิดีโออย่างปลอดภัย ควบคุมสิทธิ์การเข้าถึงได้ละเอียด และให้ผู้รับสตรีมได้อย่างลื่นไหลทุกสภาพเครือข่าย
- **Key Value**: ครบจบในแอปเดียวทั้งคิวแปลงไฟล์เบื้องหลังอัตโนมัติ การเล่นแบบ ABR ที่ปรับความคมชัดตามเน็ต และระบบป้องกันลิงก์ระดับองค์กร

---

### 2. User Experience & Visual Design

- **Key User Flows**:
  1. **ยืนยันตัวตนด้วย Google (Google Sign-In)**: หน้าจอ Dark Cinema พร้อมภาพพื้นหลังโรงภาพยนตร์และปุ่มเข้าสู่ระบบด้วย Google ผ่าน Jetpack Credential Manager
  2. **คลังวิดีโอของฉัน (My Vault Tab)**:
     - การ์ดสรุปจำนวนวิดีโอ พื้นที่จัดเก็บ และแถบแสดงงาน `WorkManager` ที่กำลังแปลงความละเอียดเบื้องหลังแบบเรียลไทม์ (เช่น `กำลังแปลง 720p • 64% (2/4)`) พร้อมปุ่มยกเลิก
     - กดปุ่ม FAB "อัปโหลดวิดีโอ" เพื่อเลือกไฟล์จากแกลเลอรี (Photo Picker) หรือตัวจัดการไฟล์ทุกสกุล (`OpenDocument` `video/*`) ตั้งชื่อวิดีโอและสิทธิ์เริ่มต้น แล้วส่งเข้าคิวแปลงไฟล์ 360p–1080p เบื้องหลังทันที
  3. **สำรวจสาธารณะและแชร์ลิงก์ (Explore & Shared Tab)**:
     - แถบวางลิงก์หรือรหัสแชร์ (`streamvault://watch/...` หรือ `SV...`) เพื่อเปิดวิดีโอแบบ `UNLISTED` หรือ `RESTRICTED`
     - แท็บย่อย **วิดีโอสาธารณะ (Public Explore)** สำหรับค้นหาและรับชมวิดีโอที่เจ้าของตั้งค่าการมองเห็นเป็น `PUBLIC`
     - แท็บย่อย **แชร์กับฉัน (Shared With Me)** สำหรับวิดีโอที่เจ้าของเชิญอีเมลของเราไว้ (`RESTRICTED`)
     - หน้าต่าง **Password Gate** ให้กรอกรหัสผ่านก่อนเล่นหากลิงก์ตั้งรหัสป้องกันไว้ และแจ้งเตือนชัดเจนเมื่อลิงก์หมดอายุหรือถูกเพิกถอน
  4. **ตัวเล่นวิดีโอ ABR ระดับโรงภาพยนตร์ (Cinema ABR Player)**:
     - ป้ายสถานะ **ABR สด** ด้านบนตัวเล่น (เช่น `อัตโนมัติ (ABR) • กำลังเล่น 720p • 4.2 Mbps`)
     - เมนูเลือกความคมชัดแบบเรียลไทม์: `อัตโนมัติ (ABR)`, `1080p FHD`, `720p HD`, `480p SD`, `360p SD` โดยสลับต่อเนื่องจากวินาทีเดิมทันที
     - ปรับความเร็วในการเล่น (`0.75x` – `2x`) และปุ่มโหมดเต็มหน้าจอแนวนอน
  5. **หน้าต่างจัดการสิทธิ์และแชร์ลิงก์ (Access & Share Sheet)**:
     - เลือกสิทธิ์การมองเห็น 4 ระดับ (`ส่วนตัว`, `เฉพาะบัญชีที่อนุญาต`, `เฉพาะผู้มีลิงก์`, `สาธารณะ`)
     - จัดการรายชื่ออีเมลที่อนุญาต (เพิ่ม/ลบอีเมลได้สูงสุด 20 บัญชี)
     - สวิตช์ **ตั้งรหัสผ่านก่อนดู** + สวิตช์ **กำหนดวันหมดอายุลิงก์** (`1 ชั่วโมง`, `24 ชั่วโมง`, `7 วัน`, `30 วัน`, หรือเลือกวันเวลาเอง)
     - ปุ่มคัดลอกลิงก์ แชร์ผ่าน Android Share Sheet ปุ่ม **เพิกถอนลิงก์ทันที** และดูประวัติการเข้าชม (`Access Logs`)
  6. **บัญชีและความปลอดภัย (Account & Security Tab)**: แสดงข้อมูลบัญชี Google สถิติการแชร์และลิงก์ที่เปิดใช้งาน และปุ่มออกจากระบบอย่างปลอดภัย

- **Visual Identity & Theme (Dark Cinema)**:
  - *Color Palette*: พื้นหลัง Obsidian Black `#090B10`, พื้นผิวการ์ด Deep Slate `#131722` / `#1C2233`, สีหลัก Electric Cyan `#38BDF8`, สีรอง Studio Amber `#F59E0B`, สีพร้อมใช้งาน Emerald `#10B981`, และสีแจ้งเตือน/หมดอายุ Crimson `#EF4444`
  - *Typography*: Google Fonts แบบฝังในแอป (`Noto Sans Thai`, `Space Grotesk`, `JetBrains Mono`) สำหรับภาษาไทยที่คมชัดและตัวเลขบิตเรต/ความละเอียด
  - *Adaptive Layout*: Navigation Bar 3 แท็บหลักสำหรับมือถือ และรองรับ Navigation Rail บนจอใหญ่/แท็บเล็ต พร้อมระบบ Edge-to-Edge และ `WindowInsets`

---

### 3. Key Product Decisions & Trade-Offs

- **Decision 1: Background Transcoding ด้วย WorkManager + Media3 Transformer**
  - *Chosen Approach*: แยกงานแปลงวิดีโอ 360p–1080p ออกจาก `ViewModel` ไปรันใน `TranscodeVideoWorker` (`WorkManager` `CoroutineWorker`) เพื่อให้งานแปลงไฟล์ทำงานเบื้องหลังต่อเนื่องแม้สลับหน้าจอ พร้อมส่ง `setProgressAsync` และอัปเดตสถานะขึ้น Firestore ทีละระดับความละเอียด
  - *Why*: ป้องกันงานแปลงไฟล์ถูกยกเลิกกลางคันเมื่อหน้าจอเปลี่ยน Lifecycle และผู้ใช้ยังสามารถใช้งานส่วนอื่นของแอปต่อได้ทันทีหลังอัปโหลด
  - *Alternatives Considered*: การรันแปลงไฟล์ใน Coroutine ของ `ViewModel` เพียงอย่างเดียว (เสี่ยงถูกยกเลิกเมื่อปิดหน้าจอหรือสลับบัญชี)

- **Decision 2: Adaptive Bitrate Streaming (ABR) สำหรับทั้ง Multi-Variant Local และ Remote HLS/DASH**
  - *Chosen Approach*: สร้าง `AdaptiveBitrateMonitor` ที่อ่านความเร็วเครือข่ายจาก `ConnectivityManager` และเหตุการณ์การบัฟเฟอร์ของ `ExoPlayer` เพื่อเลือกความละเอียด `360p / 480p / 720p / 1080p` อัตโนมัติในโหมด **ABR Auto** สำหรับไฟล์ที่แปลงไว้ และใช้ `DefaultTrackSelector` ABR สำหรับสตรีม HLS/DASH ภายนอก
  - *Why*: ผู้ชมได้รับประสบการณ์ปรับความคมชัดอัตโนมัติแบบเรียลไทม์ตามสภาพเน็ตจริง และยังสามารถล็อกความละเอียดด้วยตนเองได้ทุกเมื่อ
  - *Alternatives Considered*: การเล่นไฟล์ความละเอียดเดียวแบบตายตัว (ไม่รองรับ ABR)

- **Decision 3: การบังคับใช้สิทธิ์ 4 ระดับและลิงก์หมดอายุที่ชั้น Security Rules**
  - *Chosen Approach*: อัปเดต `firestore.rules` ให้รองรับ `accessMode in ['PRIVATE', 'RESTRICTED', 'UNLISTED', 'PUBLIC']` โดย:
    - `PUBLIC` อนุญาตให้ผู้ล็อกอิน `list` และ `get` ได้ (เฉพาะที่ `linkRevoked == false` และยังไม่หมดอายุ)
    - `UNLISTED` ห้าม `list` จากฟีดรวม เปิด `get` ได้เฉพาะผู้มีรหัสลิงก์ (`shareLinks/{shareCode}`) ที่ยังไม่หมดอายุ/ไม่ถูกเพิกถอน
    - `RESTRICTED` เปิดเฉพาะเจ้าของและอีเมลที่ยืนยันแล้ว (`email_verified == true`) ใน `allowedEmails`
    - `PRIVATE` เปิดเฉพาะเจ้าของเท่านั้น
  - *Why*: ป้องกันการแอบดึงรายการวิดีโอ `UNLISTED` หรือ `PRIVATE` จากฝั่งไคลเอนต์ และทดสอบยืนยันทุกเงื่อนไขผ่าน `firestore.test.js` บน Emulator

---

### 4. Technical Architecture & Data Strategy *(Technical Reference)*

- **Architecture & Component Diagram**:

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                        UI Layer (Jetpack Compose M3)                       │
│  ┌──────────────┐  ┌───────────────────┐  ┌─────────────────────────────┐  │
│  │  AuthScreen  │  │ Vault / Explore   │  │ Cinema ABR Player & Share   │  │
│  │ (Google Auth)│  │ (Upload/Public/ACL│  │ (ABR Auto + 360p-1080p)     │  │
│  └──────┬───────┘  └─────────┬─────────┘  └──────────────┬──────────────┘  │
└─────────┼────────────────────┼───────────────────────────┼─────────────────┘
          │                    │                           │
          ▼                    ▼                           ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                   State & Background Orchestration Layer                   │
│   VaultViewModel ◄─── WorkManager (TranscodeVideoWorker: 360p-1080p)       │
│   AdaptiveBitrateController (ConnectivityManager + ExoPlayer Telemetry)    │
└─────────┬────────────────────┬───────────────────────────┬─────────────────┘
          │                    │                           │
          ▼                    ▼                           ▼
┌───────────────────┐ ┌───────────────────────────┐ ┌───────────────────────┐
│ Auth Manager      │ │ Media3 Transcode & Player │ │ Cloud Vault Repo      │
│ CredentialManager │ │ - Media3 Transformer      │ │ - Firestore Named DB  │
│ Google Sign-In    │ │ - ExoPlayer + TrackSelect │ │ - 4-Tier ACL & Share  │
└───────────────────┘ │ - Private Vault FileStore │ │ - Expiry/Hash/Logs    │
                      └───────────────────────────┘ └───────────────────────┘
```

- **Data Model & State**:
  - **`videos/{videoId}`**: เพิ่ม `accessMode` เป็น 4 ค่า (`PRIVATE`, `RESTRICTED`, `UNLISTED`, `PUBLIC`) พร้อม `variants` (`360p`, `480p`, `720p`, `1080p`), `transcodeStatus` (`QUEUED`, `PROCESSING`, `COMPLETED`, `PARTIAL`), `allowedEmails`, `shareCode`, `passwordProtected`, `passwordSalt`, `passwordHash`, `expiresAt`, `linkRevoked`, `viewCount`, `createdAt`, `updatedAt`
  - **`shareLinks/{shareCode}`**: `videoId`, `ownerId`, `accessMode`, `linkRevoked`, `expiresAt`, `createdAt`, `updatedAt` (อนุญาตเฉพาะ `get` ตาม `shareCode` ห้าม `list`)
  - **`videos/{videoId}/accessLogs/{logId}`**: บันทึก `STREAM`, `LINK_OPEN`, `PASSWORD_FAILED` พร้อม `resolutionPlayed` (`AUTO_ABR` หรือ `360p`–`1080p`)

- **Interactive Component & State Mapping**:
  - **WorkManager Transcode Flow**: เมื่อผู้ใช้เลือกวิดีโอ `VaultViewModel` จะบันทึกไฟล์เข้า Vault และสร้างเอกสารสถานะ `QUEUED` บน Firestore จากนั้นส่ง `OneTimeWorkRequest` เข้า `WorkManager` -> `TranscodeVideoWorker` แปลงไฟล์ทีละระดับ `360p -> 480p -> 720p -> 1080p` -> รายงานความคืบหน้ากลับผ่าน `WorkInfo` Flow และอัปเดต `variants` ลง Firestore ทันทีที่แต่ละระดับเสร็จ
  - **Real-Time ABR Switching**: เมื่อเปิดโหมด `อัตโนมัติ (ABR)` ตัวเล่นประเมินแบนด์วิดท์ขาลง (kbps) ทุกๆ 3 วินาที และเมื่อเกิด `BUFFERING` เกินเกณฑ์จะปรับระดับความละเอียดลงเพื่อรักษาความลื่นไหล หรือขยับขึ้นถึง `1080p` เมื่อแบนด์วิดท์เพียงพอ โดยรักษา `currentPosition` ต่อเนื่อง
