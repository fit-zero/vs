package com.streamvault.app.ui.components

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.streamvault.app.domain.model.AccessLogEntry
import com.streamvault.app.domain.model.AccessMode
import com.streamvault.app.domain.model.VaultVideo
import com.streamvault.app.ui.theme.CinemaColors

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun AccessShareSheet(
    video: VaultVideo,
    accessLogs: List<AccessLogEntry>,
    onLoadLogs: () -> Unit,
    onSaveSettings: (AccessMode, List<String>, Boolean, String, Long?) -> Unit,
    onRevokeLink: () -> Unit,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    var accessMode by remember(video.id) { mutableStateOf(video.accessMode) }
    val allowedEmails = remember(video.id) { mutableStateListOf(*video.allowedEmails.toTypedArray()) }
    var newEmailInput by remember { mutableStateOf("") }
    var passwordEnabled by remember(video.id) { mutableStateOf(video.passwordProtected) }
    var newPassword by remember { mutableStateOf("") }
    var expiryHours by remember { mutableStateOf<Int?>(null) }

    LaunchedEffect(video.id) { onLoadLogs() }

    val shareUrl = "streamvault://watch/${video.shareCode}"

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = CinemaColors.DeepSlate
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Text("จัดการสิทธิ์และแชร์ลิงก์", color = CinemaColors.TextPrimary, fontWeight = FontWeight.Bold)

            AccessMode.entries.forEach { mode ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { accessMode = mode }
                        .padding(vertical = 4.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    RadioButton(selected = accessMode == mode, onClick = { accessMode = mode })
                    Column {
                        Text(mode.thaiLabel, color = CinemaColors.TextPrimary)
                        Text(mode.description, color = CinemaColors.TextSecondary)
                    }
                }
            }

            if (accessMode == AccessMode.RESTRICTED) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    OutlinedTextField(
                        value = newEmailInput,
                        onValueChange = { newEmailInput = it },
                        label = { Text("เพิ่มอีเมล Google (สูงสุด 20)") },
                        singleLine = true,
                        modifier = Modifier.weight(1f)
                    )
                    Button(
                        onClick = {
                            val clean = newEmailInput.trim().lowercase()
                            if (clean.contains("@") && allowedEmails.size < 20 && clean !in allowedEmails) {
                                allowedEmails.add(clean)
                                newEmailInput = ""
                            }
                        }
                    ) { Text("เพิ่ม") }
                }
                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    allowedEmails.forEach { email ->
                        FilterChip(
                            selected = true,
                            onClick = { allowedEmails.remove(email) },
                            label = { Text("$email ×") }
                        )
                    }
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("ตั้งรหัสผ่านก่อนดู", color = CinemaColors.TextPrimary)
                Switch(checked = passwordEnabled, onCheckedChange = { passwordEnabled = it })
            }
            if (passwordEnabled) {
                OutlinedTextField(
                    value = newPassword,
                    onValueChange = { newPassword = it },
                    label = { Text("รหัสผ่านใหม่ (SHA-256 + Salt)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
            }

            Text("กำหนดวันหมดอายุลิงก์", color = CinemaColors.TextPrimary)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf(null to "ไม่หมดอายุ", 1 to "1 ชม.", 24 to "24 ชม.", 168 to "7 วัน", 720 to "30 วัน").forEach { (hrs, label) ->
                    FilterChip(
                        selected = expiryHours == hrs,
                        onClick = { expiryHours = hrs },
                        label = { Text(label) }
                    )
                }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                OutlinedButton(
                    onClick = {
                        val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                        cm.setPrimaryClip(ClipData.newPlainText("StreamVault Link", shareUrl))
                    },
                    modifier = Modifier.weight(1f)
                ) { Text("คัดลอกลิงก์") }

                OutlinedButton(
                    onClick = {
                        val intent = Intent(Intent.ACTION_SEND).apply {
                            type = "text/plain"
                            putExtra(Intent.EXTRA_TEXT, "รับชมวิดีโอบน StreamVault: $shareUrl")
                        }
                        context.startActivity(Intent.createChooser(intent, "แชร์ลิงก์วิดีโอ"))
                    },
                    modifier = Modifier.weight(1f)
                ) { Text("แชร์") }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                Button(
                    onClick = {
                        val expiresAt = expiryHours?.let { System.currentTimeMillis() + it * 3_600_000L }
                        onSaveSettings(accessMode, allowedEmails.toList(), passwordEnabled, newPassword, expiresAt)
                    },
                    modifier = Modifier.weight(1f),
                    colors = ButtonDefaults.buttonColors(containerColor = CinemaColors.ElectricCyan, contentColor = CinemaColors.ObsidianBlack)
                ) { Text("บันทึกสิทธิ์") }

                Button(
                    onClick = onRevokeLink,
                    colors = ButtonDefaults.buttonColors(containerColor = CinemaColors.CrimsonAlert, contentColor = CinemaColors.TextPrimary)
                ) { Text("เพิกถอนทันที") }
            }

            if (accessLogs.isNotEmpty()) {
                Text("ประวัติการเข้าชมล่าสุด", color = CinemaColors.TextSecondary)
                accessLogs.take(5).forEach { log ->
                    Text(
                        text = "${log.eventType} · ${log.actorEmail} · ${log.resolutionPlayed}",
                        color = CinemaColors.TextSecondary,
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(CinemaColors.ElevatedSlate, RoundedCornerShape(8.dp))
                            .padding(8.dp)
                    )
                }
            }
        }
    }
}
