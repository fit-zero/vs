# StreamVault Android (Kotlin + Jetpack Compose + Media3 + WorkManager + Firebase)

แอปพลิเคชัน Android สำหรับฝากและสตรีมมิ่งไฟล์วิดีโอพร้อมระบบแปลงความละเอียด **360p, 480p, 720p, 1080p** เบื้องหลังด้วย **WorkManager + Media3 Transformer**, ตัวเล่น **ExoPlayer Adaptive Bitrate Streaming (ABR)** และสิทธิ์การเข้าถึง 4 ระดับบน **Cloud Firestore**

## โครงสร้างโปรเจกต์
- `app/src/main/java/com/streamvault/app/domain/model/VaultModels.kt` — โมเดลข้อมูล `AccessMode` (`PRIVATE`, `RESTRICTED`, `UNLISTED`, `PUBLIC`), `VideoResolution`, `VaultVideo`, `AbrTelemetry`
- `app/src/main/java/com/streamvault/app/security/ShareCrypto.kt` — ตรวจสอบสกุลไฟล์วิดีโอ, แยกรหัส `streamvault://watch/...`, แฮชรหัสผ่านด้วย `SHA-256 + Salt`
- `app/src/main/java/com/streamvault/app/media/TranscodeVideoWorker.kt` — `CoroutineWorker` แปลงไฟล์เบื้องหลัง 360p -> 480p -> 720p -> 1080p ด้วย Media3 `Transformer`
- `app/src/main/java/com/streamvault/app/media/AdaptiveBitrateController.kt` — วัดแบนด์วิดท์เครือข่ายและบัฟเฟอร์แบบเรียลไทม์สำหรับ ABR Auto และเลือกความคมชัดเอง
- `app/src/main/java/com/streamvault/app/data/remote/CloudVaultRepository.kt` — เชื่อมต่อ Cloud Firestore 4-Tier ACL, `shareLinks`, และ `accessLogs`
- `firebase/firestore.rules` & `firebase/firestore.test.js` — กฎความปลอดภัยและสคริปต์ทดสอบบน Firebase Emulator

## ขั้นตอนการเปิดใช้งานใน Android Studio
1. เปิดโฟลเดอร์ `StreamVault` ด้วย **Android Studio Ladybug / Meerkat** ขึ้นไป (JDK 17)
2. วางไฟล์ `google-services.json` จากโปรเจกต์ Firebase ของคุณไว้ที่ `app/google-services.json`
3. ใส่ Web Client ID จาก Firebase Authentication (Google Provider) ใน `app/src/main/res/values/strings.xml` (`default_web_client_id`)
4. อัปโหลดกฎความปลอดภัย `firebase/firestore.rules` ไปยัง Firebase Console หรือรัน `firebase deploy --only firestore:rules`
5. กด **Sync Project with Gradle Files** แล้วรันบนอุปกรณ์จริงหรือ Emulator (Android 8.0+ / API 26+)
