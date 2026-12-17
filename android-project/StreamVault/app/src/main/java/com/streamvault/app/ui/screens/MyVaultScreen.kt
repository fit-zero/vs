package com.streamvault.app.ui.screens

import android.net.Uri
import android.text.format.Formatter
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.streamvault.app.domain.model.AccessMode
import com.streamvault.app.domain.model.VaultVideo
import com.streamvault.app.ui.theme.CinemaColors
import com.streamvault.app.ui.viewmodel.ActiveTranscodeUi
import java.util.UUID

@Composable
fun MyVaultScreen(
    videos: List<VaultVideo>,
    activeTranscodes: List<ActiveTranscodeUi>,
    storageUsedBytes: Long,
    onUploadVideo: (Uri, String, AccessMode) -> Unit,
    onCancelTranscode: (UUID) -> Unit,
    onPlayVideo: (VaultVideo) -> Unit,
    onManageShare: (VaultVideo) -> Unit
) {
    val context = LocalContext.current
    var pendingUri by remember { mutableStateOf<Uri?>(null) }
    var showPickerSourceDialog by remember { mutableStateOf(false) }

    val photoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) pendingUri = uri
    }

    val openDocumentLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) pendingUri = uri
    }

    Scaffold(
        containerColor = CinemaColors.ObsidianBlack,
        floatingActionButton = {
            FloatingActionButton(
                onClick = { showPickerSourceDialog = true },
                containerColor = CinemaColors.ElectricCyan,
                contentColor = CinemaColors.ObsidianBlack
            ) {
                Icon(Icons.Default.Add, contentDescription = "อัปโหลดวิดีโอ")
            }
        }
    ) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(CinemaColors.DeepSlate, RoundedCornerShape(14.dp))
                        .border(1.dp, CinemaColors.HairlineBorder, RoundedCornerShape(14.dp))
                        .padding(16.dp),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column {
                        Text("วิดีโอทั้งหมด", color = CinemaColors.TextSecondary, style = MaterialTheme.typography.bodyMedium)
                        Text("${videos.size} ไฟล์", color = CinemaColors.TextPrimary, style = MaterialTheme.typography.headlineMedium)
                    }
                    Column(horizontalAlignment = Alignment.End) {
                        Text("พื้นที่จัดเก็บ", color = CinemaColors.TextSecondary, style = MaterialTheme.typography.bodyMedium)
                        Text(
                            Formatter.formatShortFileSize(context, storageUsedBytes),
                            color = CinemaColors.ElectricCyan,
                            style = MaterialTheme.typography.headlineMedium
                        )
                    }
                }
            }

            items(activeTranscodes, key = { it.workId }) { job ->
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(CinemaColors.ElevatedSlate, RoundedCornerShape(14.dp))
                        .border(1.dp, CinemaColors.StudioAmber.copy(alpha = 0.4f), RoundedCornerShape(14.dp))
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "กำลังแปลง ${job.resolution} • ${job.progress}% (${job.stepIndex}/${job.totalSteps})",
                            color = CinemaColors.StudioAmber,
                            style = MaterialTheme.typography.titleMedium
                        )
                        IconButton(onClick = { onCancelTranscode(job.workId) }) {
                            Icon(Icons.Default.Close, contentDescription = "ยกเลิก", tint = CinemaColors.TextSecondary)
                        }
                    }
                    LinearProgressIndicator(
                        progress = { (job.progress / 100f).coerceIn(0f, 1f) },
                        modifier = Modifier.fillMaxWidth().height(6.dp),
                        color = CinemaColors.StudioAmber,
                        trackColor = CinemaColors.DeepSlate
                    )
                }
            }

            if (videos.isEmpty()) {
                item {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(CinemaColors.DeepSlate, RoundedCornerShape(14.dp))
                            .border(1.dp, CinemaColors.HairlineBorder, RoundedCornerShape(14.dp))
                            .padding(28.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text("ยังไม่มีวิดีโอในคลังของคุณ", color = CinemaColors.TextPrimary, style = MaterialTheme.typography.titleMedium)
                        Text(
                            "กดปุ่ม + เพื่อนำเข้าไฟล์วิดีโอ ระบบจะแปลงความละเอียด 360p ถึง 1080p เบื้องหลังให้อัตโนมัติ",
                            color = CinemaColors.TextSecondary,
                            style = MaterialTheme.typography.bodyMedium
                        )
                    }
                }
            }

            items(videos, key = { it.id }) { video ->
                val readyLevels = video.variants.values.count { it.ready }
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(CinemaColors.DeepSlate, RoundedCornerShape(14.dp))
                        .border(1.dp, CinemaColors.HairlineBorder, RoundedCornerShape(14.dp))
                        .clickable { onPlayVideo(video) }
                        .padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text(
                            text = video.title,
                            color = CinemaColors.TextPrimary,
                            style = MaterialTheme.typography.titleMedium,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = "${video.accessMode.thaiLabel} · $readyLevels/4 ระดับ · ${video.viewCount} ครั้ง",
                            color = CinemaColors.TextSecondary,
                            style = MaterialTheme.typography.bodyMedium
                        )
                        Text(
                            text = video.currentTranscodeLabel.ifBlank { video.transcodeStatus.thaiLabel },
                            color = if (readyLevels == 4) CinemaColors.EmeraldReady else CinemaColors.StudioAmber,
                            style = MaterialTheme.typography.labelMedium
                        )
                    }
                    Row {
                        IconButton(onClick = { onPlayVideo(video) }) {
                            Icon(Icons.Default.PlayArrow, contentDescription = "เล่นวิดีโอ", tint = CinemaColors.ElectricCyan)
                        }
                        IconButton(onClick = { onManageShare(video) }) {
                            Icon(Icons.Default.Share, contentDescription = "จัดการสิทธิ์", tint = CinemaColors.TextPrimary)
                        }
                    }
                }
            }
        }
    }

    if (showPickerSourceDialog) {
        AlertDialog(
            onDismissRequest = { showPickerSourceDialog = false },
            containerColor = CinemaColors.DeepSlate,
            title = { Text("เลือกแหล่งไฟล์วิดีโอ", color = CinemaColors.TextPrimary) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Button(
                        onClick = {
                            showPickerSourceDialog = false
                            photoPickerLauncher.launch(
                                PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.VideoOnly)
                            )
                        },
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.buttonColors(containerColor = CinemaColors.ElectricCyan, contentColor = CinemaColors.ObsidianBlack)
                    ) {
                        Text("เลือกจากแกลเลอรี (Photo Picker)")
                    }
                    OutlinedButton(
                        onClick = {
                            showPickerSourceDialog = false
                            openDocumentLauncher.launch(arrayOf("video/*"))
                        },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("เลือกจากตัวจัดการไฟล์ทุกสกุล", color = CinemaColors.TextPrimary)
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { showPickerSourceDialog = false }) {
                    Text("ปิด", color = CinemaColors.TextSecondary)
                }
            }
        )
    }

    pendingUri?.let { uri ->
        var title by remember { mutableStateOf("") }
        var selectedMode by remember { mutableStateOf(AccessMode.PRIVATE) }

        AlertDialog(
            onDismissRequest = { pendingUri = null },
            containerColor = CinemaColors.DeepSlate,
            title = { Text("อัปโหลดและแปลง 360p–1080p", color = CinemaColors.TextPrimary) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = title,
                        onValueChange = { title = it },
                        label = { Text("ชื่อวิดีโอ") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text("สิทธิ์การมองเห็นเริ่มต้น", color = CinemaColors.TextSecondary, style = MaterialTheme.typography.bodyMedium)
                    AccessMode.entries.forEach { mode ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { selectedMode = mode }
                                .padding(vertical = 4.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            RadioButton(selected = selectedMode == mode, onClick = { selectedMode = mode })
                            Column {
                                Text(mode.thaiLabel, color = CinemaColors.TextPrimary, fontWeight = FontWeight.Medium)
                                Text(mode.description, color = CinemaColors.TextSecondary, style = MaterialTheme.typography.bodyMedium)
                            }
                        }
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        onUploadVideo(uri, title, selectedMode)
                        pendingUri = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = CinemaColors.ElectricCyan, contentColor = CinemaColors.ObsidianBlack)
                ) {
                    Text("เริ่มอัปโหลด")
                }
            },
            dismissButton = {
                TextButton(onClick = { pendingUri = null }) {
                    Text("ยกเลิก", color = CinemaColors.TextSecondary)
                }
            }
        )
    }
}
