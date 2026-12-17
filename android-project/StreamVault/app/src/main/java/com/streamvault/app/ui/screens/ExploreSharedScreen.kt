package com.streamvault.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.streamvault.app.domain.model.VaultVideo
import com.streamvault.app.ui.theme.CinemaColors

@Composable
fun ExploreSharedScreen(
    publicVideos: List<VaultVideo>,
    sharedWithMe: List<VaultVideo>,
    onOpenShareInput: (String) -> Unit,
    onPlayVideo: (VaultVideo) -> Unit
) {
    var shareInput by remember { mutableStateOf("") }
    var searchQuery by remember { mutableStateOf("") }
    var subTab by remember { mutableIntStateOf(0) }

    val activeList = if (subTab == 0) publicVideos else sharedWithMe
    val filtered = remember(activeList, searchQuery) {
        if (searchQuery.isBlank()) activeList
        else activeList.filter {
            it.title.contains(searchQuery, ignoreCase = true) ||
                it.ownerName.contains(searchQuery, ignoreCase = true)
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
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            OutlinedTextField(
                value = shareInput,
                onValueChange = { shareInput = it },
                label = { Text("วางลิงก์ streamvault://watch/... หรือรหัส SV") },
                singleLine = true,
                modifier = Modifier.weight(1f)
            )
            Button(
                onClick = { onOpenShareInput(shareInput) },
                colors = ButtonDefaults.buttonColors(
                    containerColor = CinemaColors.ElectricCyan,
                    contentColor = CinemaColors.ObsidianBlack
                )
            ) {
                Text("เปิดดู")
            }
        }

        TabRow(
            selectedTabIndex = subTab,
            containerColor = CinemaColors.DeepSlate,
            contentColor = CinemaColors.ElectricCyan
        ) {
            Tab(
                selected = subTab == 0,
                onClick = { subTab = 0 },
                text = { Text("วิดีโอสาธารณะ (${publicVideos.size})") }
            )
            Tab(
                selected = subTab == 1,
                onClick = { subTab = 1 },
                text = { Text("แชร์กับฉัน (${sharedWithMe.size})") }
            )
        }

        OutlinedTextField(
            value = searchQuery,
            onValueChange = { searchQuery = it },
            label = { Text("ค้นหาชื่อวิดีโอหรือเจ้าของ") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            items(filtered, key = { it.id }) { video ->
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
                            text = "${video.ownerName} · ${video.accessMode.thaiLabel} · ${video.viewCount} ครั้ง",
                            color = CinemaColors.TextSecondary,
                            style = MaterialTheme.typography.bodyMedium
                        )
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        if (video.passwordProtected) {
                            Icon(Icons.Default.Lock, contentDescription = "ล็อกรหัสผ่าน", tint = CinemaColors.StudioAmber)
                        }
                        Icon(
                            Icons.Default.PlayArrow,
                            contentDescription = "เล่นวิดีโอ",
                            tint = CinemaColors.ElectricCyan,
                            modifier = Modifier.padding(start = 8.dp)
                        )
                    }
                }
            }
        }
    }
}
