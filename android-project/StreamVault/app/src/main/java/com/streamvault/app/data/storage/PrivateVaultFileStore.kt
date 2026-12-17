package com.streamvault.app.data.storage

import android.content.Context
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.provider.OpenableColumns
import com.streamvault.app.domain.model.VideoResolution
import java.io.File
import java.io.FileOutputStream

data class ImportedVideoMeta(
    val originalPath: String,
    val fileName: String,
    val mimeType: String,
    val sizeBytes: Long,
    val durationMs: Long
)

class PrivateVaultFileStore(private val context: Context) {

    private val vaultRoot: File
        get() = File(context.filesDir, "vault").apply { mkdirs() }

    fun videoDirectory(videoId: String): File =
        File(vaultRoot, videoId).apply { mkdirs() }

    fun variantFile(videoId: String, resolution: VideoResolution): File =
        File(videoDirectory(videoId), "${resolution.key}.mp4")

    fun importFromUri(videoId: String, uri: Uri): ImportedVideoMeta {
        val resolver = context.contentResolver
        val mimeType = resolver.getType(uri) ?: "video/mp4"
        val displayName = queryDisplayName(uri) ?: "video_$videoId.mp4"
        val ext = displayName.substringAfterLast('.', "mp4").lowercase()
        val destFile = File(videoDirectory(videoId), "source.$ext")

        resolver.openInputStream(uri)?.use { input ->
            FileOutputStream(destFile).use { output ->
                input.copyTo(output, bufferSize = 64 * 1024)
            }
        } ?: error("ไม่สามารถอ่านไฟล์วิดีโอที่เลือกได้")

        val durationMs = extractDurationMs(destFile)
        return ImportedVideoMeta(
            originalPath = destFile.absolutePath,
            fileName = displayName,
            mimeType = mimeType,
            sizeBytes = destFile.length(),
            durationMs = durationMs
        )
    }

    fun downloadRemoteVideo(
        videoId: String,
        remoteUrl: String,
        suggestedExtension: String,
        headers: Map<String, String> = emptyMap(),
        onProgress: (Int) -> Unit = {}
    ): ImportedVideoMeta {
        val safeExt = suggestedExtension.lowercase().ifBlank { "mp4" }
        val destFile = File(videoDirectory(videoId), "source.$safeExt")
        val connection = (java.net.URL(remoteUrl).openConnection() as java.net.HttpURLConnection).apply {
            instanceFollowRedirects = true
            connectTimeout = 15_000
            readTimeout = 30_000
            headers.forEach { (k, v) -> setRequestProperty(k, v) }
        }
        connection.connect()
        if (connection.responseCode !in 200..299) {
            error("เซิร์ฟเวอร์ต้นทางตอบกลับ HTTP ${connection.responseCode}")
        }
        val totalBytes = connection.contentLengthLong
        val mimeType = connection.contentType?.substringBefore(';') ?: "video/$safeExt"

        connection.inputStream.use { input ->
            FileOutputStream(destFile).use { output ->
                val buffer = ByteArray(64 * 1024)
                var downloaded = 0L
                var read: Int
                while (input.read(buffer).also { read = it } != -1) {
                    output.write(buffer, 0, read)
                    downloaded += read
                    if (totalBytes > 0L) {
                        onProgress(((downloaded * 100) / totalBytes).toInt().coerceIn(0, 100))
                    }
                }
            }
        }
        connection.disconnect()

        return ImportedVideoMeta(
            originalPath = destFile.absolutePath,
            fileName = destFile.name,
            mimeType = if (mimeType.startsWith("video/")) mimeType else "video/mp4",
            sizeBytes = destFile.length(),
            durationMs = extractDurationMs(destFile)
        )
    }

    fun deleteVideoFiles(videoId: String) {
        videoDirectory(videoId).deleteRecursively()
    }

    fun calculateTotalUsedBytes(): Long {
        if (!vaultRoot.exists()) return 0L
        return vaultRoot.walkTopDown().filter { it.isFile }.sumOf { it.length() }
    }

    private fun queryDisplayName(uri: Uri): String? {
        context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)
            ?.use { cursor ->
                if (cursor.moveToFirst()) {
                    val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                    if (idx >= 0) return cursor.getString(idx)
                }
            }
        return uri.lastPathSegment
    }

    private fun extractDurationMs(file: File): Long {
        val retriever = MediaMetadataRetriever()
        return try {
            retriever.setDataSource(file.absolutePath)
            retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0L
        } catch (_: Exception) {
            0L
        } finally {
            retriever.release()
        }
    }
}
