package com.streamvault.app.ui.viewmodel

import android.app.Application
import android.content.Context
import android.net.Uri
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkInfo
import androidx.work.WorkManager
import androidx.work.workDataOf
import com.google.firebase.auth.FirebaseUser
import com.streamvault.app.data.auth.GoogleAuthManager
import com.streamvault.app.data.remote.CloudVaultRepository
import com.streamvault.app.data.storage.PrivateVaultFileStore
import com.streamvault.app.domain.model.AccessLogEntry
import com.streamvault.app.domain.model.AccessMode
import com.streamvault.app.domain.model.TranscodeStatus
import com.streamvault.app.domain.model.VaultVideo
import com.streamvault.app.media.TranscodeVideoWorker
import com.streamvault.app.security.ShareCrypto
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.util.UUID

data class ActiveTranscodeUi(
    val workId: UUID,
    val videoId: String,
    val title: String,
    val resolution: String,
    val progress: Int,
    val stepIndex: Int,
    val totalSteps: Int
)

data class VaultUiState(
    val currentUser: FirebaseUser? = null,
    val myVideos: List<VaultVideo> = emptyList(),
    val publicVideos: List<VaultVideo> = emptyList(),
    val sharedWithMe: List<VaultVideo> = emptyList(),
    val activeTranscodes: List<ActiveTranscodeUi> = emptyList(),
    val storageUsedBytes: Long = 0L,
    val selectedPlayerVideo: VaultVideo? = null,
    val passwordPromptVideo: VaultVideo? = null,
    val passwordError: String? = null,
    val accessLogs: List<AccessLogEntry> = emptyList(),
    val statusMessage: String? = null,
    val isBusy: Boolean = false
)

class VaultViewModel(application: Application) : AndroidViewModel(application) {

    private val authManager = GoogleAuthManager(application)
    private val fileStore = PrivateVaultFileStore(application)
    private val repository = CloudVaultRepository()
    private val workManager = WorkManager.getInstance(application)

    private val _uiState = MutableStateFlow(VaultUiState(currentUser = authManager.currentUser))
    val uiState: StateFlow<VaultUiState> = _uiState.asStateFlow()

    private var userStreamsJob: Job? = null

    init {
        viewModelScope.launch {
            authManager.authState.collect { user ->
                _uiState.update { it.copy(currentUser = user) }
                if (user != null) {
                    subscribeUserCollections(user)
                } else {
                    userStreamsJob?.cancel()
                    _uiState.update {
                        it.copy(myVideos = emptyList(), publicVideos = emptyList(), sharedWithMe = emptyList())
                    }
                }
            }
        }
        observeWorkQueue()
    }

    private fun subscribeUserCollections(user: FirebaseUser) {
        userStreamsJob?.cancel()
        userStreamsJob = viewModelScope.launch {
            launch {
                repository.observeMyVideos(user.uid).collect { list ->
                    _uiState.update {
                        it.copy(
                            myVideos = list,
                            storageUsedBytes = fileStore.calculateTotalUsedBytes()
                        )
                    }
                }
            }
            launch {
                repository.observePublicVideos().collect { list ->
                    _uiState.update { it.copy(publicVideos = list) }
                }
            }
            val email = user.email
            if (!email.isNullOrBlank()) {
                launch {
                    repository.observeSharedWithMe(email).collect { list ->
                        _uiState.update { it.copy(sharedWithMe = list) }
                    }
                }
            }
        }
    }

    private fun observeWorkQueue() {
        viewModelScope.launch {
            workManager.getWorkInfosByTagFlow(TAG_TRANSCODE).collect { infos ->
                val running = infos.filter {
                    it.state == WorkInfo.State.RUNNING || it.state == WorkInfo.State.ENQUEUED
                }.map { info ->
                    val p = info.progress
                    ActiveTranscodeUi(
                        workId = info.id,
                        videoId = p.getString(TranscodeVideoWorker.KEY_VIDEO_ID) ?: "",
                        title = "กำลังแปลงวิดีโอ",
                        resolution = p.getString(TranscodeVideoWorker.KEY_CURRENT_RESOLUTION) ?: "360p",
                        progress = p.getInt(TranscodeVideoWorker.KEY_PROGRESS, 0),
                        stepIndex = p.getInt(TranscodeVideoWorker.KEY_STEP_INDEX, 1),
                        totalSteps = p.getInt(TranscodeVideoWorker.KEY_TOTAL_STEPS, 4)
                    )
                }
                _uiState.update { it.copy(activeTranscodes = running) }
            }
        }
    }

    fun signInWithGoogle(activityContext: Context) {
        viewModelScope.launch {
            _uiState.update { it.copy(isBusy = true, statusMessage = null) }
            val res = authManager.signInWithGoogle(activityContext)
            _uiState.update {
                it.copy(
                    isBusy = false,
                    statusMessage = res.exceptionOrNull()?.localizedMessage
                )
            }
        }
    }

    fun signOut() {
        authManager.signOut()
    }

    fun uploadAndTranscodeVideo(uri: Uri, title: String, accessMode: AccessMode) {
        val user = authManager.currentUser ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(isBusy = true, statusMessage = null) }
            runCatching {
                val videoId = UUID.randomUUID().toString()
                val imported = fileStore.importFromUri(videoId, uri)
                if (!ShareCrypto.isSupportedVideoFile(imported.fileName, imported.mimeType)) {
                    fileStore.deleteVideoFiles(videoId)
                    error("รองรับเฉพาะไฟล์วิดีโอเท่านั้น (MP4, MKV, MOV, AVI, WEBM ฯลฯ)")
                }

                val now = System.currentTimeMillis()
                val video = VaultVideo(
                    id = videoId,
                    ownerId = user.uid,
                    ownerEmail = user.email.orEmpty().lowercase(),
                    ownerName = user.displayName ?: "ผู้ใช้ StreamVault",
                    title = title.ifBlank { imported.fileName.substringBeforeLast('.') },
                    originalFileName = imported.fileName,
                    mimeType = imported.mimeType,
                    durationMs = imported.durationMs,
                    originalSizeBytes = imported.sizeBytes,
                    localOriginalPath = imported.originalPath,
                    accessMode = accessMode,
                    shareCode = ShareCrypto.generateShareCode(),
                    transcodeStatus = TranscodeStatus.QUEUED,
                    currentTranscodeLabel = "อยู่ในคิวแปลง 360p–1080p",
                    createdAt = now,
                    updatedAt = now
                )

                repository.upsertVideo(video)

                val request = OneTimeWorkRequestBuilder<TranscodeVideoWorker>()
                    .addTag(TAG_TRANSCODE)
                    .setInputData(
                        workDataOf(
                            TranscodeVideoWorker.KEY_VIDEO_ID to videoId,
                            TranscodeVideoWorker.KEY_SOURCE_PATH to imported.originalPath,
                            TranscodeVideoWorker.KEY_VIDEO_TITLE to video.title
                        )
                    )
                    .build()

                workManager.enqueueUniqueWork(
                    "transcode_$videoId",
                    ExistingWorkPolicy.KEEP,
                    request
                )
            }.onFailure { err ->
                _uiState.update { it.copy(statusMessage = err.localizedMessage) }
            }
            _uiState.update { it.copy(isBusy = false) }
        }
    }

    fun uploadFromRemoteUrl(rawUrl: String, title: String, accessMode: AccessMode) {
        val user = authManager.currentUser ?: return
        val parsed = com.streamvault.app.security.RemoteUrlParser.parse(rawUrl)
        if (parsed == null) {
            _uiState.update { it.copy(statusMessage = "รูปแบบ URL หรือลิงก์วิดีโอไม่ถูกต้อง") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isBusy = true, statusMessage = null) }
            runCatching {
                val videoId = UUID.randomUUID().toString()
                val now = System.currentTimeMillis()
                val finalTitle = title.ifBlank { parsed.suggestedTitle }

                val video = VaultVideo(
                    id = videoId,
                    ownerId = user.uid,
                    ownerEmail = user.email.orEmpty().lowercase(),
                    ownerName = user.displayName ?: "ผู้ใช้ StreamVault",
                    title = finalTitle,
                    originalFileName = "${finalTitle}.${parsed.suggestedExtension}",
                    mimeType = "video/${parsed.suggestedExtension}",
                    externalStreamUrl = if (parsed.supportsLocalTranscode) "" else parsed.resolvedFetchUrl,
                    accessMode = accessMode,
                    shareCode = ShareCrypto.generateShareCode(),
                    transcodeStatus = if (parsed.supportsLocalTranscode) TranscodeStatus.QUEUED else TranscodeStatus.COMPLETED,
                    transcodeProgress = if (parsed.supportsLocalTranscode) 0 else 100,
                    currentTranscodeLabel = if (parsed.supportsLocalTranscode) {
                        "รอคิวดึงไฟล์จาก ${parsed.providerName} และแปลง 360p–1080p"
                    } else {
                        "เชื่อมต่อสตรีม ${parsed.providerName} (ABR)"
                    },
                    createdAt = now,
                    updatedAt = now
                )

                repository.upsertVideo(video)

                if (parsed.supportsLocalTranscode) {
                    val request = OneTimeWorkRequestBuilder<TranscodeVideoWorker>()
                        .addTag(TAG_TRANSCODE)
                        .setInputData(
                            workDataOf(
                                TranscodeVideoWorker.KEY_VIDEO_ID to videoId,
                                TranscodeVideoWorker.KEY_REMOTE_URL to parsed.resolvedFetchUrl,
                                TranscodeVideoWorker.KEY_REMOTE_EXT to parsed.suggestedExtension,
                                TranscodeVideoWorker.KEY_VIDEO_TITLE to finalTitle
                            )
                        )
                        .build()

                    workManager.enqueueUniqueWork(
                        "transcode_$videoId",
                        ExistingWorkPolicy.KEEP,
                        request
                    )
                }
            }.onFailure { err ->
                _uiState.update { it.copy(statusMessage = err.localizedMessage) }
            }
            _uiState.update { it.copy(isBusy = false) }
        }
    }

    fun cancelTranscode(workId: UUID) {
        workManager.cancelWorkById(workId)
    }

    fun openByShareInput(rawInput: String) {
        val code = ShareCrypto.extractShareCode(rawInput)
        if (code == null) {
            _uiState.update { it.copy(statusMessage = "รูปแบบลิงก์หรือรหัสแชร์ไม่ถูกต้อง") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isBusy = true, statusMessage = null) }
            val result = repository.resolveByShareCode(code)
            _uiState.update { it.copy(isBusy = false) }
            result.onSuccess { video ->
                requestPlayVideo(video)
            }.onFailure { err ->
                _uiState.update { it.copy(statusMessage = err.localizedMessage) }
            }
        }
    }

    fun requestPlayVideo(video: VaultVideo) {
        val currentUid = _uiState.value.currentUser?.uid
        val isOwner = currentUid != null && currentUid == video.ownerId

        if (!isOwner) {
            if (video.linkRevoked) {
                _uiState.update { it.copy(statusMessage = "ลิงก์นี้ถูกเพิกถอนแล้ว") }
                return
            }
            if (video.isExpired()) {
                _uiState.update { it.copy(statusMessage = "ลิงก์แชร์นี้หมดอายุแล้ว") }
                return
            }
            if (video.passwordProtected) {
                _uiState.update { it.copy(passwordPromptVideo = video, passwordError = null) }
                return
            }
        }
        openPlayerAndLog(video)
    }

    fun submitVideoPassword(password: String) {
        val target = _uiState.value.passwordPromptVideo ?: return
        val valid = ShareCrypto.verifyPassword(password, target.passwordSalt, target.passwordHash)
        if (valid) {
            _uiState.update { it.copy(passwordPromptVideo = null, passwordError = null) }
            openPlayerAndLog(target)
        } else {
            _uiState.update { it.copy(passwordError = "รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่") }
            viewModelScope.launch {
                val email = _uiState.value.currentUser?.email ?: "guest"
                repository.recordAccessLog(target.id, "PASSWORD_FAILED", email, "-")
            }
        }
    }

    fun dismissPasswordPrompt() {
        _uiState.update { it.copy(passwordPromptVideo = null, passwordError = null) }
    }

    private fun openPlayerAndLog(video: VaultVideo) {
        _uiState.update { it.copy(selectedPlayerVideo = video) }
        viewModelScope.launch {
            val email = _uiState.value.currentUser?.email ?: "guest"
            repository.recordAccessLog(video.id, "STREAM", email, "AUTO_ABR")
        }
    }

    fun closePlayer() {
        _uiState.update { it.copy(selectedPlayerVideo = null) }
    }

    fun saveAccessSettings(
        video: VaultVideo,
        accessMode: AccessMode,
        allowedEmails: List<String>,
        enablePassword: Boolean,
        newPassword: String,
        expiresAt: Long?
    ) {
        viewModelScope.launch {
            val salt = if (enablePassword) {
                if (newPassword.isNotBlank()) ShareCrypto.generateSaltHex() else video.passwordSalt
            } else ""
            val hash = if (enablePassword) {
                if (newPassword.isNotBlank()) ShareCrypto.hashPassword(newPassword, salt) else video.passwordHash
            } else ""

            val updated = video.copy(
                accessMode = accessMode,
                allowedEmails = allowedEmails.map { it.trim().lowercase() }.filter { it.contains("@") }.distinct().take(20),
                passwordProtected = enablePassword && hash.isNotBlank(),
                passwordSalt = salt,
                passwordHash = hash,
                expiresAt = expiresAt,
                linkRevoked = false,
                updatedAt = System.currentTimeMillis()
            )
            repository.upsertVideo(updated)
            _uiState.update { it.copy(statusMessage = "บันทึกการตั้งค่าสิทธิ์เรียบร้อยแล้ว") }
        }
    }

    fun revokeShareLink(video: VaultVideo) {
        viewModelScope.launch {
            repository.revokeShareLink(video.id, video.shareCode)
            _uiState.update { it.copy(statusMessage = "เพิกถอนลิงก์แชร์ทันทีแล้ว") }
        }
    }

    fun loadAccessLogs(videoId: String) {
        viewModelScope.launch {
            val logs = repository.fetchAccessLogs(videoId)
            _uiState.update { it.copy(accessLogs = logs) }
        }
    }

    fun deleteVideo(video: VaultVideo) {
        viewModelScope.launch {
            fileStore.deleteVideoFiles(video.id)
            repository.deleteVideo(video.id, video.shareCode)
        }
    }

    fun clearStatusMessage() {
        _uiState.update { it.copy(statusMessage = null) }
    }

    companion object {
        private const val TAG_TRANSCODE = "streamvault_transcode"
    }
}
