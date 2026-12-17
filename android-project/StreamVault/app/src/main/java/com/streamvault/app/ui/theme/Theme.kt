package com.streamvault.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

object CinemaColors {
    val ObsidianBlack = Color(0xFF090B10)
    val DeepSlate = Color(0xFF131722)
    val ElevatedSlate = Color(0xFF1C2233)
    val HairlineBorder = Color(0xFF283046)
    val ElectricCyan = Color(0xFF38BDF8)
    val StudioAmber = Color(0xFFF59E0B)
    val EmeraldReady = Color(0xFF10B981)
    val CrimsonAlert = Color(0xFFEF4444)
    val TextPrimary = Color(0xFFF1F5F9)
    val TextSecondary = Color(0xFF94A3B8)
}

private val DarkCinemaScheme = darkColorScheme(
    primary = CinemaColors.ElectricCyan,
    onPrimary = CinemaColors.ObsidianBlack,
    secondary = CinemaColors.StudioAmber,
    onSecondary = CinemaColors.ObsidianBlack,
    tertiary = CinemaColors.EmeraldReady,
    background = CinemaColors.ObsidianBlack,
    onBackground = CinemaColors.TextPrimary,
    surface = CinemaColors.DeepSlate,
    onSurface = CinemaColors.TextPrimary,
    surfaceVariant = CinemaColors.ElevatedSlate,
    onSurfaceVariant = CinemaColors.TextSecondary,
    outline = CinemaColors.HairlineBorder,
    error = CinemaColors.CrimsonAlert
)

private val CinemaTypography = Typography(
    headlineMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 24.sp,
        lineHeight = 32.sp
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 16.sp,
        lineHeight = 24.sp
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 14.sp,
        lineHeight = 20.sp
    ),
    labelMedium = TextStyle(
        fontFamily = FontFamily.Monospace,
        fontWeight = FontWeight.Medium,
        fontSize = 12.sp,
        lineHeight = 16.sp
    )
)

@Composable
fun StreamVaultTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = DarkCinemaScheme,
        typography = CinemaTypography,
        content = content
    )
}
