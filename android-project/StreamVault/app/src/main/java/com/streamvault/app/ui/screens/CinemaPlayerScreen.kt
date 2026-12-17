package com.streamvault.app.ui.screens

import android.app.Activity
import android.content.pm.ActivityInfo
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Fullscreen
import androidx.compose.material.icons.filled.FullscreenExit
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.ui.PlayerView
import com.streamvault.app.domain.model.VaultVideo
import com.streamvault.app.domain.model.VideoResolution
import com.streamvault.app.media.AdaptiveBitrateController
import com.streamvault.app.ui.theme.CinemaColors

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun CinemaPlayerScreen(
    video: VaultVideo,
    isOwner: Boolean,
    onClose: () -> Unit,
    onOpenShareSheet: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val abrController = remember { AdaptiveBitrateController(context, scope) }
    val telemetry by abrController.telemetry.collectAsState()

    var isFullscreen by remember { mutableStateOf(false) }
    var playbackSpeed by remember { mutableFloatStateOf(1.0f) }

    LaunchedEffect(video.id) {
        abrController.loadVideo(video)
    }

    DisposableEffect(Unit) {
        onDispose {
            (context as? Activity)?.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
            abrController.release()
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(CinemaColors.ObsidianBlack)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                IconButton(onClick = onClose) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "ย้อนกลับ", tint = CinemaColors.TextPrimary)
                }
                Text(video.title, color = CinemaColors.TextPrimary, style = MaterialTheme.typography.titleMedium)
            }
            Row {
                IconButton(onClick = {
                    isFullscreen = !isFullscreen
                    (context as? Activity)?.requestedOrientation = if (isFullscreen) {
                        ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                    } else {
                        ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
                    }
                }) {
                    Icon(
                        if (isFullscreen) Icons.Default.FullscreenExit else Icons.Default.Fullscreen,
                        contentDescription = "เต็มหน้าจอ",
                        tint = CinemaColors.TextPrimary
                    )
                }
                if (isOwner) {
                    IconButton(onClick = onOpenShareSheet) {
                        Icon(Icons.Default.Share, contentDescription = "จัดการสิทธิ์", tint = CinemaColors.ElectricCyan)
                    }
                }
            }
        }

        // Live ABR Status Banner
        val modeLabel = if (telemetry.autoMode) "อัตโนมัติ (ABR)" else "เลือกเอง"
        val mbps = String.format("%.1f", telemetry.bandwidthKbps / 1000f)
        Text(
            text = "$modeLabel · กำลังเล่น ${telemetry.activeResolution.key} · $mbps Mbps",
            color = CinemaColors.ElectricCyan,
            style = MaterialTheme.typography.labelMedium,
            modifier = Modifier
                .fillMaxWidth()
                .background(CinemaColors.DeepSlate, RoundedCornerShape(10.dp))
                .border(1.dp, CinemaColors.HairlineBorder, RoundedCornerShape(10.dp))
                .padding(horizontal = 12.dp, vertical = 8.dp)
        )

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(16f / 9f)
                .background(CinemaColors.DeepSlate, RoundedCornerShape(14.dp))
        ) {
            AndroidView(
                factory = { ctx ->
                    PlayerView(ctx).apply {
                        player = abrController.player
                        useController = true
                    }
                },
                modifier = Modifier.fillMaxSize()
            )
        }

        Text("ความคมชัด", color = CinemaColors.TextSecondary, style = MaterialTheme.typography.bodyMedium)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(
                selected = telemetry.autoMode,
                onClick = { abrController.setManualResolution(null) },
                label = { Text("อัตโนมัติ (ABR)") }
            )
            VideoResolution.ladder.reversed().forEach { res ->
                val ready = video.variants[res.key]?.ready == true || video.externalStreamUrl.isNotBlank()
                FilterChip(
                    selected = !telemetry.autoMode && telemetry.activeResolution == res,
                    enabled = ready,
                    onClick = { abrController.setManualResolution(res) },
                    label = { Text(res.label) }
                )
            }
        }

        Text("ความเร็วในการเล่น", color = CinemaColors.TextSecondary, style = MaterialTheme.typography.bodyMedium)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf(0.75f, 1.0f, 1.25f, 1.5f, 2.0f).forEach { speed ->
                FilterChip(
                    selected = playbackSpeed == speed,
                    onClick = {
                        playbackSpeed = speed
                        abrController.setPlaybackSpeed(speed)
                    },
                    label = { Text("${speed}x") }
                )
            }
        }
    }
}
