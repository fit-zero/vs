package com.streamvault.app.domain.model

enum class AccessMode(val thaiLabel: String, val description: String) {
    PRIVATE("ส่วนตัว", "เฉพาะเจ้าของบัญชีเท่านั้นที่เข้าถึงได้"),
    RESTRICTED("เฉพาะบัญชีที่อนุญาต", "เปิดดูได้เฉพาะอีเมล Google ที่ระบุไว้"),
    UNLISTED("เฉพาะผู้มีลิงก์", "ซ่อนจากฟีดสาธารณะ เปิดดูได้ผ่านลิงก์หรือรหัสแชร์"),
    PUBLIC("สาธารณะ", "แสดงในหน้าสำรวจสาธารณะและเปิดดูผ่านลิงก์ได้")
}

enum class VideoResolution(
    val key: String,
    val label: String,
    val width: Int,
    val height: Int,
    val targetBitrateKbps: Int
) {
    RES_360P("360p", "360p SD", 640, 360, 800),
    RES_480P("480p", "480p SD", 854, 480, 1_400),
    RES_720P("720p", "720p HD", 1280, 720, 3_200),
    RES_1080P("1080p", "1080p FHD", 1920, 1080, 6_500);

    companion object {
        val ladder: List<VideoResolution> = listOf(RES_360P, RES_480P, RES_720P, RES_1080P)

        fun fromKey(key: String?): VideoResolution? =
            entries.firstOrNull { it.key.equals(key, ignoreCase = true) }
    }
}

enum class TranscodeStatus(val thaiLabel: String) {
    QUEUED("รอคิวแปลงไฟล์"),
    PROCESSING("กำลังแปลงความละเอียด"),
    COMPLETED("แปลงครบ 4 ระดับแล้ว"),
    PARTIAL("พร้อมใช้งานบางความละเอียด"),
    FAILED("แปลงไฟล์ไม่สำเร็จ")
}

data class VideoVariant(
    val resolution: VideoResolution,
    val localPath: String = "",
    val remoteUrl: String = "",
    val bitrateKbps: Int = resolution.targetBitrateKbps,
    val sizeBytes: Long = 0L,
    val ready: Boolean = false
)

data class VaultVideo(
    val id: String = "",
    val ownerId: String = "",
    val ownerEmail: String = "",
    val ownerName: String = "",
    val title: String = "",
    val originalFileName: String = "",
    val mimeType: String = "video/mp4",
    val durationMs: Long = 0L,
    val originalSizeBytes: Long = 0L,
    val localOriginalPath: String = "",
    val externalStreamUrl: String = "",
    val accessMode: AccessMode = AccessMode.PRIVATE,
    val allowedEmails: List<String> = emptyList(),
    val shareCode: String = "",
    val passwordProtected: Boolean = false,
    val passwordSalt: String = "",
    val passwordHash: String = "",
    val expiresAt: Long? = null,
    val linkRevoked: Boolean = false,
    val transcodeStatus: TranscodeStatus = TranscodeStatus.QUEUED,
    val transcodeProgress: Int = 0,
    val currentTranscodeLabel: String = "",
    val variants: Map<String, VideoVariant> = emptyMap(),
    val viewCount: Long = 0L,
    val createdAt: Long = System.currentTimeMillis(),
    val updatedAt: Long = System.currentTimeMillis()
) {
    fun isExpired(nowMs: Long = System.currentTimeMillis()): Boolean =
        expiresAt != null && expiresAt <= nowMs
}

data class ShareLinkRecord(
    val shareCode: String = "",
    val videoId: String = "",
    val ownerId: String = "",
    val accessMode: AccessMode = AccessMode.UNLISTED,
    val linkRevoked: Boolean = false,
    val expiresAt: Long? = null,
    val createdAt: Long = System.currentTimeMillis(),
    val updatedAt: Long = System.currentTimeMillis()
)

data class AccessLogEntry(
    val id: String = "",
    val eventType: String = "STREAM",
    val actorEmail: String = "",
    val resolutionPlayed: String = "AUTO_ABR",
    val timestamp: Long = System.currentTimeMillis()
)

data class AbrTelemetry(
    val autoMode: Boolean = true,
    val activeResolution: VideoResolution = VideoResolution.RES_720P,
    val bandwidthKbps: Int = 4_200,
    val isBuffering: Boolean = false
)
