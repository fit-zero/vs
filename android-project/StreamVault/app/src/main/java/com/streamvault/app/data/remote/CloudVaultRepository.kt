package com.streamvault.app.data.remote

import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.Query
import com.google.firebase.firestore.SetOptions
import com.streamvault.app.domain.model.AccessLogEntry
import com.streamvault.app.domain.model.AccessMode
import com.streamvault.app.domain.model.TranscodeStatus
import com.streamvault.app.domain.model.VaultVideo
import com.streamvault.app.domain.model.VideoResolution
import com.streamvault.app.domain.model.VideoVariant
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.tasks.await

class CloudVaultRepository(
    private val db: FirebaseFirestore = FirebaseFirestore.getInstance()
) {
    private val videosCol = db.collection("videos")
    private val shareLinksCol = db.collection("shareLinks")

    fun observeMyVideos(ownerId: String): Flow<List<VaultVideo>> = callbackFlow {
        val registration = videosCol
            .whereEqualTo("ownerId", ownerId)
            .orderBy("createdAt", Query.Direction.DESCENDING)
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    trySend(emptyList())
                    return@addSnapshotListener
                }
                val items = snapshot?.documents?.mapNotNull { docToVideo(it.id, it.data) }.orEmpty()
                trySend(items)
            }
        awaitClose { registration.remove() }
    }

    fun observePublicVideos(): Flow<List<VaultVideo>> = callbackFlow {
        val registration = videosCol
            .whereEqualTo("accessMode", AccessMode.PUBLIC.name)
            .whereEqualTo("linkRevoked", false)
            .orderBy("createdAt", Query.Direction.DESCENDING)
            .limit(40)
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    trySend(emptyList())
                    return@addSnapshotListener
                }
                val now = System.currentTimeMillis()
                val items = snapshot?.documents
                    ?.mapNotNull { docToVideo(it.id, it.data) }
                    ?.filter { !it.isExpired(now) }
                    .orEmpty()
                trySend(items)
            }
        awaitClose { registration.remove() }
    }

    fun observeSharedWithMe(userEmail: String): Flow<List<VaultVideo>> = callbackFlow {
        val normalized = userEmail.trim().lowercase()
        val registration = videosCol
            .whereEqualTo("accessMode", AccessMode.RESTRICTED.name)
            .whereArrayContains("allowedEmails", normalized)
            .orderBy("createdAt", Query.Direction.DESCENDING)
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    trySend(emptyList())
                    return@addSnapshotListener
                }
                val now = System.currentTimeMillis()
                val items = snapshot?.documents
                    ?.mapNotNull { docToVideo(it.id, it.data) }
                    ?.filter { !it.linkRevoked && !it.isExpired(now) }
                    .orEmpty()
                trySend(items)
            }
        awaitClose { registration.remove() }
    }

    suspend fun upsertVideo(video: VaultVideo) {
        val batch = db.batch()
        val videoRef = videosCol.document(video.id)
        batch.set(videoRef, videoToMap(video), SetOptions.merge())

        if (video.shareCode.isNotBlank()) {
            val linkRef = shareLinksCol.document(video.shareCode)
            batch.set(
                linkRef,
                mapOf(
                    "shareCode" to video.shareCode,
                    "videoId" to video.id,
                    "ownerId" to video.ownerId,
                    "accessMode" to video.accessMode.name,
                    "linkRevoked" to video.linkRevoked,
                    "expiresAt" to video.expiresAt,
                    "createdAt" to video.createdAt,
                    "updatedAt" to System.currentTimeMillis()
                ),
                SetOptions.merge()
            )
        }
        batch.commit().await()
    }

    suspend fun updateTranscodeVariant(
        videoId: String,
        variant: VideoVariant,
        progress: Int,
        status: TranscodeStatus,
        currentLabel: String
    ) {
        videosCol.document(videoId).set(
            mapOf(
                "transcodeStatus" to status.name,
                "transcodeProgress" to progress,
                "currentTranscodeLabel" to currentLabel,
                "updatedAt" to System.currentTimeMillis(),
                "variants" to mapOf(
                    variant.resolution.key to mapOf(
                        "resolution" to variant.resolution.key,
                        "localPath" to variant.localPath,
                        "remoteUrl" to variant.remoteUrl,
                        "bitrateKbps" to variant.bitrateKbps,
                        "sizeBytes" to variant.sizeBytes,
                        "ready" to variant.ready
                    )
                )
            ),
            SetOptions.merge()
        ).await()
    }

    suspend fun updateTranscodeState(
        videoId: String,
        status: TranscodeStatus,
        progress: Int,
        currentLabel: String
    ) {
        videosCol.document(videoId).update(
            mapOf(
                "transcodeStatus" to status.name,
                "transcodeProgress" to progress,
                "currentTranscodeLabel" to currentLabel,
                "updatedAt" to System.currentTimeMillis()
            )
        ).await()
    }

    suspend fun resolveByShareCode(shareCode: String): Result<VaultVideo> = runCatching {
        val linkSnap = shareLinksCol.document(shareCode).get().await()
        if (!linkSnap.exists()) error("ไม่พบลิงก์แชร์รหัส $shareCode")
        if (linkSnap.getBoolean("linkRevoked") == true) error("ลิงก์นี้ถูกเจ้าของเพิกถอนแล้ว")

        val expiresAt = linkSnap.getLong("expiresAt")
        if (expiresAt != null && expiresAt <= System.currentTimeMillis()) {
            error("ลิงก์แชร์นี้หมดอายุแล้ว")
        }

        val videoId = linkSnap.getString("videoId") ?: error("ข้อมูลลิงก์ไม่สมบูรณ์")
        val videoSnap = videosCol.document(videoId).get().await()
        docToVideo(videoSnap.id, videoSnap.data) ?: error("คุณไม่มีสิทธิ์เข้าถึงวิดีโอนี้")
    }

    suspend fun revokeShareLink(videoId: String, shareCode: String) {
        val batch = db.batch()
        batch.update(
            videosCol.document(videoId),
            mapOf("linkRevoked" to true, "updatedAt" to System.currentTimeMillis())
        )
        if (shareCode.isNotBlank()) {
            batch.update(
                shareLinksCol.document(shareCode),
                mapOf("linkRevoked" to true, "updatedAt" to System.currentTimeMillis())
            )
        }
        batch.commit().await()
    }

    suspend fun recordAccessLog(
        videoId: String,
        eventType: String,
        actorEmail: String,
        resolutionPlayed: String
    ) {
        val logRef = videosCol.document(videoId).collection("accessLogs").document()
        logRef.set(
            mapOf(
                "eventType" to eventType,
                "actorEmail" to actorEmail,
                "resolutionPlayed" to resolutionPlayed,
                "timestamp" to System.currentTimeMillis()
            )
        ).await()

        if (eventType == "STREAM") {
            videosCol.document(videoId).update("viewCount", FieldValue.increment(1)).await()
        }
    }

    suspend fun fetchAccessLogs(videoId: String): List<AccessLogEntry> {
        val snap = videosCol.document(videoId)
            .collection("accessLogs")
            .orderBy("timestamp", Query.Direction.DESCENDING)
            .limit(30)
            .get()
            .await()

        return snap.documents.map { doc ->
            AccessLogEntry(
                id = doc.id,
                eventType = doc.getString("eventType") ?: "STREAM",
                actorEmail = doc.getString("actorEmail") ?: "-",
                resolutionPlayed = doc.getString("resolutionPlayed") ?: "AUTO_ABR",
                timestamp = doc.getLong("timestamp") ?: 0L
            )
        }
    }

    suspend fun deleteVideo(videoId: String, shareCode: String) {
        val batch = db.batch()
        batch.delete(videosCol.document(videoId))
        if (shareCode.isNotBlank()) {
            batch.delete(shareLinksCol.document(shareCode))
        }
        batch.commit().await()
    }

    private fun videoToMap(video: VaultVideo): Map<String, Any?> = mapOf(
        "ownerId" to video.ownerId,
        "ownerEmail" to video.ownerEmail,
        "ownerName" to video.ownerName,
        "title" to video.title,
        "originalFileName" to video.originalFileName,
        "mimeType" to video.mimeType,
        "durationMs" to video.durationMs,
        "originalSizeBytes" to video.originalSizeBytes,
        "localOriginalPath" to video.localOriginalPath,
        "externalStreamUrl" to video.externalStreamUrl,
        "accessMode" to video.accessMode.name,
        "allowedEmails" to video.allowedEmails.map { it.trim().lowercase() }.distinct().take(20),
        "shareCode" to video.shareCode,
        "passwordProtected" to video.passwordProtected,
        "passwordSalt" to video.passwordSalt,
        "passwordHash" to video.passwordHash,
        "expiresAt" to video.expiresAt,
        "linkRevoked" to video.linkRevoked,
        "transcodeStatus" to video.transcodeStatus.name,
        "transcodeProgress" to video.transcodeProgress,
        "currentTranscodeLabel" to video.currentTranscodeLabel,
        "viewCount" to video.viewCount,
        "createdAt" to video.createdAt,
        "updatedAt" to video.updatedAt
    )

    @Suppress("UNCHECKED_CAST")
    private fun docToVideo(id: String, data: Map<String, Any>?): VaultVideo? {
        if (data == null) return null
        val rawVariants = data["variants"] as? Map<String, Map<String, Any>> ?: emptyMap()
        val variants = rawVariants.mapNotNull { (key, vMap) ->
            val res = VideoResolution.fromKey(key) ?: return@mapNotNull null
            key to VideoVariant(
                resolution = res,
                localPath = vMap["localPath"] as? String ?: "",
                remoteUrl = vMap["remoteUrl"] as? String ?: "",
                bitrateKbps = (vMap["bitrateKbps"] as? Number)?.toInt() ?: res.targetBitrateKbps,
                sizeBytes = (vMap["sizeBytes"] as? Number)?.toLong() ?: 0L,
                ready = vMap["ready"] as? Boolean ?: false
            )
        }.toMap()

        return VaultVideo(
            id = id,
            ownerId = data["ownerId"] as? String ?: "",
            ownerEmail = data["ownerEmail"] as? String ?: "",
            ownerName = data["ownerName"] as? String ?: "",
            title = data["title"] as? String ?: "",
            originalFileName = data["originalFileName"] as? String ?: "",
            mimeType = data["mimeType"] as? String ?: "video/mp4",
            durationMs = (data["durationMs"] as? Number)?.toLong() ?: 0L,
            originalSizeBytes = (data["originalSizeBytes"] as? Number)?.toLong() ?: 0L,
            localOriginalPath = data["localOriginalPath"] as? String ?: "",
            externalStreamUrl = data["externalStreamUrl"] as? String ?: "",
            accessMode = runCatching {
                AccessMode.valueOf(data["accessMode"] as? String ?: "PRIVATE")
            }.getOrDefault(AccessMode.PRIVATE),
            allowedEmails = (data["allowedEmails"] as? List<String>).orEmpty(),
            shareCode = data["shareCode"] as? String ?: "",
            passwordProtected = data["passwordProtected"] as? Boolean ?: false,
            passwordSalt = data["passwordSalt"] as? String ?: "",
            passwordHash = data["passwordHash"] as? String ?: "",
            expiresAt = (data["expiresAt"] as? Number)?.toLong(),
            linkRevoked = data["linkRevoked"] as? Boolean ?: false,
            transcodeStatus = runCatching {
                TranscodeStatus.valueOf(data["transcodeStatus"] as? String ?: "QUEUED")
            }.getOrDefault(TranscodeStatus.QUEUED),
            transcodeProgress = (data["transcodeProgress"] as? Number)?.toInt() ?: 0,
            currentTranscodeLabel = data["currentTranscodeLabel"] as? String ?: "",
            variants = variants,
            viewCount = (data["viewCount"] as? Number)?.toLong() ?: 0L,
            createdAt = (data["createdAt"] as? Number)?.toLong() ?: 0L,
            updatedAt = (data["updatedAt"] as? Number)?.toLong() ?: 0L
        )
    }
}
