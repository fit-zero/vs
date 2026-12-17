package com.streamvault.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.google.firebase.auth.FirebaseUser
import com.streamvault.app.domain.model.VaultVideo
import com.streamvault.app.ui.theme.CinemaColors

@Composable
fun AccountSecurityScreen(
    user: FirebaseUser?,
    myVideos: List<VaultVideo>,
    onSignOut: () -> Unit
) {
    val activeLinks = myVideos.count { !it.linkRevoked && !it.isExpired() }
    val passwordLocked = myVideos.count { it.passwordProtected }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(CinemaColors.ObsidianBlack)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(CinemaColors.DeepSlate, RoundedCornerShape(14.dp))
                .border(1.dp, CinemaColors.HairlineBorder, RoundedCornerShape(14.dp))
                .padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Text(user?.displayName ?: "ผู้ใช้ Google", color = CinemaColors.TextPrimary, style = MaterialTheme.typography.headlineMedium)
            Text(user?.email ?: "-", color = CinemaColors.ElectricCyan, style = MaterialTheme.typography.bodyMedium)
            Text(
                "ลิงก์ที่เปิดใช้งาน: $activeLinks รายการ · ล็อกด้วยรหัสผ่าน: $passwordLocked รายการ",
                color = CinemaColors.TextSecondary,
                style = MaterialTheme.typography.bodyMedium
            )
        }

        Button(
            onClick = onSignOut,
            modifier = Modifier.fillMaxWidth(),
            colors = ButtonDefaults.buttonColors(
                containerColor = CinemaColors.CrimsonAlert,
                contentColor = CinemaColors.TextPrimary
            )
        ) {
            Text("ออกจากระบบ")
        }
    }
}
