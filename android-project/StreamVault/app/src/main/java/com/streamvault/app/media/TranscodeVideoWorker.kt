package com.streamvault.app.media

import android.content.Context
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.Build
import androidx.annotation.OptIn
import androidx.core.app.NotificationCompat
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.Presentation
import androidx.media3.transformer.Composition
import androidx.media3.transformer.DefaultEncoderFactory
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.ProgressHolder
import androidx.media3.transformer.Transformer
import androidx.media3.transformer.VideoEncoderSettings
import androidx.work.CoroutineWorker
import androidx.work.ForegroundInfo
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import com.streamvault.app.StreamVaultApplication
import com.streamvault.app.data.remote.CloudVaultRepository
import com.streamvault.app.data.storage.PrivateVaultFileStore
import com.streamvault.app.domain.model.TranscodeStatus
import com.streamvault.app.domain.model.VideoResolution
import com.streamvault.app.domain.model.VideoVariant
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import java.io.File
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

@OptIn(UnstableApi::class)
class TranscodeVideoWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    private val fileStore = PrivateVaultFileStore(appContext)
    private val repository = CloudVaultRepository()

    override suspend fun doWork(): Result {
        val videoId = inputData.getString(KEY_VIDEO_ID) ?: return Result.failure()
        val rawSourcePath = inputData.getString(KEY_SOURCE_PATH).orEmpty()
        val remoteUrl = inputData.getString(KEY_REMOTE_URL).orEmpty()
        val remoteExt = inputData.getString(KEY_REMOTE_EXT) ?: "mp4"
        val title = inputData.getString(KEY_VIDEO_TITLE) ?: "วิดีโอ"

        var sourceFile = if (rawSourcePath.isNotBlank()) File(rawSourcePath) else null
        if ((sourceFile == null || !sourceFile.exists()) && remoteUrl.isNotBlank()) {
            setForeground(createForegroundInfo(title, "กำลังดึงไฟล์วิดีโอจาก URL ระยะไกล...", 0))
            repository.updateTranscodeState(videoId, TranscodeStatus.PROCESSING, 2, "กำลังดึงไฟล์จาก URL")
            val downloaded = runCatching {
                withContext(Dispatchers.IO) {
                    fileStore.downloadRemoteVideo(videoId, remoteUrl, remoteExt)
                }
            }.getOrElse { err ->
                repository.updateTranscodeState(videoId, TranscodeStatus.FAILED, 0, err.localizedMessage ?: "ดึงไฟล์จาก URL ไม่สำเร็จ")
                return Result.failure()
            }
            sourceFile = File(downloaded.originalPath)
        }

        if (sourceFile == null || !sourceFile.exists()) {
            repository.updateTranscodeState(videoId, TranscodeStatus.FAILED, 0, "ไม่พบไฟล์ต้นฉบับ")
            return Result.failure()
        }

        val ladder = VideoResolution.ladder
        var completedCount = 0

        setForeground(createForegroundInfo(title, "เตรียมแปลงไฟล์ 360p–1080p", 0))
        repository.updateTranscodeState(videoId, TranscodeStatus.PROCESSING, 2, "กำลังเตรียมแปลงไฟล์")

        for ((index, resolution) in ladder.withIndex()) {
            if (isStopped) {
                repository.updateTranscodeState(
                    videoId,
                    if (completedCount > 0) TranscodeStatus.PARTIAL else TranscodeStatus.FAILED,
                    (completedCount * 100) / ladder.size,
                    "ผู้ใช้ยกเลิกการแปลงไฟล์"
                )
                return Result.failure()
            }

            val outputFile = fileStore.variantFile(videoId, resolution)
            val stepLabel = "กำลังแปลง ${resolution.key} (${index + 1}/${ladder.size})"
            setForeground(createForegroundInfo(title, stepLabel, (index * 100) / ladder.size))

            try {
                transcodeSingleVariant(
                    sourceUri = Uri.fromFile(sourceFile),
                    outputFile = outputFile,
                    resolution = resolution
                ) { stepPct ->
                    val overallPct = (((index * 100) + stepPct) / ladder.size).coerceIn(0, 99)
                    setProgressAsync(
                        workDataOf(
                            KEY_VIDEO_ID to videoId,
                            KEY_PROGRESS to overallPct,
                            KEY_CURRENT_RESOLUTION to resolution.key,
                            KEY_STEP_INDEX to (index + 1),
                            KEY_TOTAL_STEPS to ladder.size
                        )
                    )
                }

                completedCount++
                val overallPct = (completedCount * 100) / ladder.size
                val variant = VideoVariant(
                    resolution = resolution,
                    localPath = outputFile.absolutePath,
                    bitrateKbps = resolution.targetBitrateKbps,
                    sizeBytes = outputFile.length(),
                    ready = true
                )
                val status = if (completedCount == ladder.size) {
                    TranscodeStatus.COMPLETED
                } else {
                    TranscodeStatus.PROCESSING
                }
                repository.updateTranscodeVariant(
                    videoId = videoId,
                    variant = variant,
                    progress = overallPct,
                    status = status,
                    currentLabel = if (status == TranscodeStatus.COMPLETED) {
                        "แปลงครบ 4 ความละเอียดแล้ว"
                    } else {
                        "เสร็จสิ้น ${resolution.key} ($completedCount/${ladder.size})"
                    }
                )
            } catch (_: Exception) {
                outputFile.delete()
                if (completedCount == 0 && index == ladder.lastIndex) {
                    repository.updateTranscodeState(videoId, TranscodeStatus.FAILED, 0, "การแปลงไฟล์ล้มเหลว")
                    return Result.failure()
                }
            }
        }

        if (completedCount in 1 until ladder.size) {
            repository.updateTranscodeState(
                videoId,
                TranscodeStatus.PARTIAL,
                (completedCount * 100) / ladder.size,
                "พร้อมใช้งาน $completedCount/${ladder.size} ความละเอียด"
            )
        }

        return if (completedCount > 0) Result.success() else Result.failure()
    }

    private suspend fun transcodeSingleVariant(
        sourceUri: Uri,
        outputFile: File,
        resolution: VideoResolution,
        onProgress: (Int) -> Unit
    ) {
        withContext(Dispatchers.Main) {
            if (outputFile.exists()) outputFile.delete()

            val encoderFactory = DefaultEncoderFactory.Builder(applicationContext)
                .setRequestedVideoEncoderSettings(
                    VideoEncoderSettings.Builder()
                        .setBitrate(resolution.targetBitrateKbps * 1000)
                        .build()
                )
                .build()

            var activeTransformer: Transformer? = null
            try {
                suspendCancellableCoroutine { cont ->
                    val transformer = Transformer.Builder(applicationContext)
                        .setVideoMimeType(MimeTypes.VIDEO_H264)
                        .setAudioMimeType(MimeTypes.AUDIO_AAC)
                        .setEncoderFactory(encoderFactory)
                        .addListener(object : Transformer.Listener {
                            override fun onCompleted(composition: Composition, exportResult: ExportResult) {
                                onProgress(100)
                                if (cont.isActive) cont.resume(Unit)
                            }

                            override fun onError(
                                composition: Composition,
                                exportResult: ExportResult,
                                exportException: ExportException
                            ) {
                                if (cont.isActive) cont.resumeWithException(exportException)
                            }
                        })
                        .build()
                    activeTransformer = transformer

                    val editedItem = EditedMediaItem.Builder(MediaItem.fromUri(sourceUri))
                        .setEffects(
                            androidx.media3.transformer.Effects(
                                emptyList(),
                                listOf(Presentation.createForHeight(resolution.height))
                            )
                        )
                        .build()

                    transformer.start(editedItem, outputFile.absolutePath)

                    cont.invokeOnCancellation {
                        transformer.cancel()
                    }
                }
            } finally {
                activeTransformer = null
            }

            // Progress polling helper when transformer runs asynchronously
            val holder = ProgressHolder()
            while (activeTransformer != null) {
                val state = activeTransformer?.getProgress(holder)
                if (state == Transformer.PROGRESS_STATE_AVAILABLE) {
                    onProgress(holder.progress)
                }
                delay(400)
            }
        }
    }

    private fun createForegroundInfo(title: String, detail: String, progress: Int): ForegroundInfo {
        val notification = NotificationCompat.Builder(
            applicationContext,
            StreamVaultApplication.TRANSCODE_CHANNEL_ID
        )
            .setSmallIcon(android.R.drawable.stat_sys_upload)
            .setContentTitle("StreamVault: $title")
            .setContentText(detail)
            .setProgress(100, progress, progress == 0)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .build()

        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ForegroundInfo(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
            )
        } else {
            ForegroundInfo(NOTIFICATION_ID, notification)
        }
    }

    companion object {
        const val KEY_VIDEO_ID = "video_id"
        const val KEY_SOURCE_PATH = "source_path"
        const val KEY_REMOTE_URL = "remote_url"
        const val KEY_REMOTE_EXT = "remote_ext"
        const val KEY_VIDEO_TITLE = "video_title"
        const val KEY_PROGRESS = "progress"
        const val KEY_CURRENT_RESOLUTION = "current_resolution"
        const val KEY_STEP_INDEX = "step_index"
        const val KEY_TOTAL_STEPS = "total_steps"
        private const val NOTIFICATION_ID = 4088
    }
}
