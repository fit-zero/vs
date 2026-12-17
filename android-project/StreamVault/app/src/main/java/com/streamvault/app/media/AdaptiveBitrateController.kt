package com.streamvault.app.media

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import androidx.annotation.OptIn
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.trackselection.DefaultTrackSelector
import com.streamvault.app.domain.model.AbrTelemetry
import com.streamvault.app.domain.model.VaultVideo
import com.streamvault.app.domain.model.VideoResolution
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.io.File

@OptIn(UnstableApi::class)
class AdaptiveBitrateController(
    private val context: Context,
    private val scope: CoroutineScope
) {
    private val trackSelector = DefaultTrackSelector(context).apply {
        setParameters(buildUponParameters().setMaxVideoSizeSd())
    }

    val player: ExoPlayer = ExoPlayer.Builder(context)
        .setTrackSelector(trackSelector)
        .build()

    private val _telemetry = MutableStateFlow(AbrTelemetry())
    val telemetry: StateFlow<AbrTelemetry> = _telemetry.asStateFlow()

    private var activeVideo: VaultVideo? = null
    private var monitorJob: Job? = null
    private var consecutiveBufferEvents = 0

    private val playerListener = object : Player.Listener {
        override fun onPlaybackStateChanged(playbackState: Int) {
            val buffering = playbackState == Player.STATE_BUFFERING
            if (buffering) {
                consecutiveBufferEvents++
            } else if (playbackState == Player.STATE_READY) {
                consecutiveBufferEvents = 0
            }
            _telemetry.value = _telemetry.value.copy(isBuffering = buffering)
        }
    }

    init {
        player.addListener(playerListener)
    }

    fun loadVideo(video: VaultVideo) {
        activeVideo = video
        consecutiveBufferEvents = 0

        if (video.externalStreamUrl.isNotBlank()) {
            // Remote HLS / DASH stream handled natively by ExoPlayer DefaultTrackSelector ABR
            trackSelector.setParameters(
                trackSelector.buildUponParameters()
                    .clearVideoSizeConstraints()
                    .setForceHighestSupportedBitrate(false)
            )
            player.setMediaItem(MediaItem.fromUri(Uri.parse(video.externalStreamUrl)))
            player.prepare()
            player.playWhenReady = true
            startBandwidthMonitor()
            return
        }

        val initialResolution = selectResolutionForBandwidth(
            video = video,
            bandwidthKbps = estimateNetworkDownstreamKbps(),
            bufferStarving = false
        )
        switchLocalResolution(initialResolution, keepPosition = false)
        startBandwidthMonitor()
    }

    fun setManualResolution(resolution: VideoResolution?) {
        val video = activeVideo ?: return
        if (resolution == null) {
            _telemetry.value = _telemetry.value.copy(autoMode = true)
            if (video.externalStreamUrl.isNotBlank()) {
                trackSelector.setParameters(
                    trackSelector.buildUponParameters().clearVideoSizeConstraints()
                )
            } else {
                val optimal = selectResolutionForBandwidth(
                    video = video,
                    bandwidthKbps = estimateNetworkDownstreamKbps(),
                    bufferStarving = consecutiveBufferEvents >= 2
                )
                switchLocalResolution(optimal, keepPosition = true)
            }
        } else {
            _telemetry.value = _telemetry.value.copy(autoMode = false, activeResolution = resolution)
            if (video.externalStreamUrl.isNotBlank()) {
                trackSelector.setParameters(
                    trackSelector.buildUponParameters()
                        .setMaxVideoSize(resolution.width, resolution.height)
                )
            } else {
                switchLocalResolution(resolution, keepPosition = true)
            }
        }
    }

    fun setPlaybackSpeed(speed: Float) {
        player.setPlaybackSpeed(speed.coerceIn(0.5f, 2.0f))
    }

    private fun startBandwidthMonitor() {
        monitorJob?.cancel()
        monitorJob = scope.launch {
            while (isActive) {
                delay(3_000L)
                val video = activeVideo ?: continue
                val kbps = estimateNetworkDownstreamKbps()
                val current = _telemetry.value

                if (current.autoMode && video.externalStreamUrl.isBlank()) {
                    val target = selectResolutionForBandwidth(
                        video = video,
                        bandwidthKbps = kbps,
                        bufferStarving = consecutiveBufferEvents >= 2
                    )
                    if (target != current.activeResolution) {
                        switchLocalResolution(target, keepPosition = true)
                    }
                }
                _telemetry.value = _telemetry.value.copy(bandwidthKbps = kbps)
            }
        }
    }

    private fun switchLocalResolution(resolution: VideoResolution, keepPosition: Boolean) {
        val video = activeVideo ?: return
        val variantPath = video.variants[resolution.key]?.takeIf { it.ready }?.localPath
            ?: video.localOriginalPath
        if (variantPath.isBlank()) return

        val resumePos = if (keepPosition) player.currentPosition.coerceAtLeast(0L) else 0L
        val shouldPlay = player.playWhenReady || !keepPosition

        player.setMediaItem(MediaItem.fromUri(Uri.fromFile(File(variantPath))))
        player.prepare()
        if (resumePos != C.TIME_UNSET && resumePos > 0L) {
            player.seekTo(resumePos)
        }
        player.playWhenReady = shouldPlay
        _telemetry.value = _telemetry.value.copy(activeResolution = resolution)
    }

    fun estimateNetworkDownstreamKbps(): Int {
        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
            ?: return 4_200
        val network = cm.activeNetwork ?: return 1_200
        val caps = cm.getNetworkCapabilities(network) ?: return 2_000
        return caps.linkDownstreamBandwidthKbps.takeIf { it > 0 } ?: 4_200
    }

    fun selectResolutionForBandwidth(
        video: VaultVideo,
        bandwidthKbps: Int,
        bufferStarving: Boolean
    ): VideoResolution {
        val ready = VideoResolution.ladder.filter { video.variants[it.key]?.ready == true }
        val candidates = ready.ifEmpty { listOf(VideoResolution.RES_720P) }

        val effectiveKbps = if (bufferStarving) (bandwidthKbps * 0.65).toInt() else bandwidthKbps
        return when {
            effectiveKbps >= 8_500 -> candidates.last()
            effectiveKbps >= 4_200 -> candidates.lastOrNull { it.height <= 720 } ?: candidates.first()
            effectiveKbps >= 2_000 -> candidates.lastOrNull { it.height <= 480 } ?: candidates.first()
            else -> candidates.first()
        }
    }

    fun release() {
        monitorJob?.cancel()
        player.removeListener(playerListener)
        player.release()
    }
}
