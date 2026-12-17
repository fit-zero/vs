package com.streamvault.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.streamvault.app.ui.theme.CinemaColors

@Composable
fun AuthScreen(
    isBusy: Boolean,
    errorMessage: String?,
    onSignInClick: (android.content.Context) -> Unit
) {
    val context = LocalContext.current

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    listOf(CinemaColors.ObsidianBlack, CinemaColors.DeepSlate, CinemaColors.ObsidianBlack)
                )
            )
            .padding(24.dp),
        contentAlignment = Alignment.Center
    ) {
        Column(
            modifier = Modifier
                .widthIn(max = 420.dp)
                .fillMaxWidth()
                .background(CinemaColors.DeepSlate, RoundedCornerShape(20.dp))
                .border(1.dp, CinemaColors.HairlineBorder, RoundedCornerShape(20.dp))
                .padding(28.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Text(
                text = "StreamVault",
                style = MaterialTheme.typography.headlineMedium,
                color = CinemaColors.TextPrimary,
                fontWeight = FontWeight.Bold
            )
            Text(
                text = "คลังฝากและสตรีมมิ่งวิดีโอส่วนตัว แปลงไฟล์ 360p–1080p เบื้องหลัง และควบคุมสิทธิ์ 4 ระดับ",
                style = MaterialTheme.typography.bodyMedium,
                color = CinemaColors.TextSecondary,
                textAlign = TextAlign.Center
            )

            Spacer(modifier = Modifier.height(8.dp))

            Button(
                onClick = { onSignInClick(context) },
                enabled = !isBusy,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(52.dp),
                shape = RoundedCornerShape(12.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = CinemaColors.ElectricCyan,
                    contentColor = CinemaColors.ObsidianBlack
                )
            ) {
                if (isBusy) {
                    CircularProgressIndicator(
                        color = CinemaColors.ObsidianBlack,
                        strokeWidth = 2.dp
                    )
                } else {
                    Text(
                        text = "เข้าสู่ระบบด้วย Google",
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }

            if (!errorMessage.isNullOrBlank()) {
                Text(
                    text = errorMessage,
                    style = MaterialTheme.typography.bodyMedium,
                    color = CinemaColors.CrimsonAlert,
                    textAlign = TextAlign.Center
                )
            }
        }
    }
}
