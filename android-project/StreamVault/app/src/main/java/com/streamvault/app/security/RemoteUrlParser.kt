package com.streamvault.app.security

import android.net.Uri
import java.util.Locale

enum class RemoteStreamKind {
    DIRECT_VIDEO,
    HLS_MANIFEST,
    DASH_MANIFEST,
    CLOUD_DRIVE,
    EMBED_PLATFORM,
    LIVE_PROTOCOL,
    GENERIC_MEDIA_URL
}

data class ParsedRemoteUrl(
    val originalInput: String,
    val normalizedUrl: String,
    val resolvedFetchUrl: String,
    val streamKind: RemoteStreamKind,
    val providerName: String,
    val suggestedTitle: String,
    val suggestedExtension: String,
    val supportsLocalTranscode: Boolean
)

object RemoteUrlParser {

    private val directVideoExts = setOf(
        "mp4", "mkv", "mov", "avi", "webm", "flv", "3gp", "m4v", "ts", "mts", "wmv", "mpeg", "mpg", "ogv"
    )

    fun parse(rawInput: String): ParsedRemoteUrl? {
        val trimmed = rawInput.trim()
        if (trimmed.isBlank() || trimmed.contains(" ")) return null

        val withScheme = when {
            trimmed.startsWith("ipfs://", ignoreCase = true) -> {
                val cidPath = trimmed.removePrefix("ipfs://").removePrefix("IPFS://").trimStart('/')
                "https://ipfs.io/ipfs/$cidPath"
            }
            trimmed.contains("://") -> trimmed
            trimmed.contains(".") -> "https://$trimmed"
            else -> return null
        }

        val uri = runCatching { Uri.parse(withScheme) }.getOrNull() ?: return null
        val scheme = uri.scheme?.lowercase(Locale.ROOT) ?: return null
        if (scheme !in setOf("http", "https", "rtsp", "rtmp", "rtmps")) return null
        val host = uri.host?.lowercase(Locale.ROOT) ?: return null
        if (host.isBlank()) return null

        // Live streaming protocols
        if (scheme in setOf("rtsp", "rtmp", "rtmps")) {
            return ParsedRemoteUrl(
                originalInput = rawInput,
                normalizedUrl = withScheme,
                resolvedFetchUrl = withScheme,
                streamKind = RemoteStreamKind.LIVE_PROTOCOL,
                providerName = scheme.uppercase(Locale.ROOT),
                suggestedTitle = uri.lastPathSegment?.takeIf { it.isNotBlank() } ?: "Live Stream ($host)",
                suggestedExtension = "mp4",
                supportsLocalTranscode = false
            )
        }

        // Google Drive
        if (host.contains("drive.google.com")) {
            val fileId = Regex("/d/([a-zA-Z0-9_-]+)").find(withScheme)?.groupValues?.getOrNull(1)
                ?: uri.getQueryParameter("id")
            if (!fileId.isNullOrBlank()) {
                val direct = "https://drive.google.com/uc?export=download&id=$fileId"
                return ParsedRemoteUrl(
                    originalInput = rawInput,
                    normalizedUrl = withScheme,
                    resolvedFetchUrl = direct,
                    streamKind = RemoteStreamKind.CLOUD_DRIVE,
                    providerName = "Google Drive",
                    suggestedTitle = "Drive Video ($fileId)",
                    suggestedExtension = "mp4",
                    supportsLocalTranscode = true
                )
            }
        }

        // Dropbox
        if (host.contains("dropbox.com")) {
            val direct = withScheme
                .replace("www.dropbox.com", "dl.dropboxusercontent.com")
                .replace("?dl=0", "?dl=1")
                .let { if ("dl=" !in it) (if ("?" in it) "$it&dl=1" else "$it?dl=1") else it }
            val fileName = uri.lastPathSegment?.substringBeforeLast('.') ?: "Dropbox Video"
            return ParsedRemoteUrl(
                originalInput = rawInput,
                normalizedUrl = withScheme,
                resolvedFetchUrl = direct,
                streamKind = RemoteStreamKind.CLOUD_DRIVE,
                providerName = "Dropbox",
                suggestedTitle = fileName,
                suggestedExtension = uri.lastPathSegment?.substringAfterLast('.', "mp4") ?: "mp4",
                supportsLocalTranscode = true
            )
        }

        // YouTube / Vimeo
        if (host.contains("youtube.com") || host.contains("youtu.be") || host.contains("vimeo.com")) {
            val provider = if (host.contains("vimeo")) "Vimeo" else "YouTube"
            return ParsedRemoteUrl(
                originalInput = rawInput,
                normalizedUrl = withScheme,
                resolvedFetchUrl = withScheme,
                streamKind = RemoteStreamKind.EMBED_PLATFORM,
                providerName = provider,
                suggestedTitle = "$provider Video",
                suggestedExtension = "mp4",
                supportsLocalTranscode = false
            )
        }

        val path = uri.path.orEmpty()
        val lastSeg = path.substringAfterLast('/', "")
        val ext = lastSeg.substringAfterLast('.', "").lowercase(Locale.ROOT)
        val cleanTitle = lastSeg.substringBeforeLast('.').replace('_', ' ').replace('-', ' ')
            .ifBlank { "Remote Video ($host)" }

        if (ext == "m3u8" || path.contains(".m3u8", ignoreCase = true)) {
            return ParsedRemoteUrl(
                originalInput = rawInput,
                normalizedUrl = withScheme,
                resolvedFetchUrl = withScheme,
                streamKind = RemoteStreamKind.HLS_MANIFEST,
                providerName = "HLS Stream",
                suggestedTitle = cleanTitle,
                suggestedExtension = "m3u8",
                supportsLocalTranscode = false
            )
        }

        if (ext == "mpd" || path.contains(".mpd", ignoreCase = true)) {
            return ParsedRemoteUrl(
                originalInput = rawInput,
                normalizedUrl = withScheme,
                resolvedFetchUrl = withScheme,
                streamKind = RemoteStreamKind.DASH_MANIFEST,
                providerName = "MPEG-DASH",
                suggestedTitle = cleanTitle,
                suggestedExtension = "mpd",
                supportsLocalTranscode = false
            )
        }

        if (ext in directVideoExts) {
            return ParsedRemoteUrl(
                originalInput = rawInput,
                normalizedUrl = withScheme,
                resolvedFetchUrl = withScheme,
                streamKind = RemoteStreamKind.DIRECT_VIDEO,
                providerName = ext.uppercase(Locale.ROOT),
                suggestedTitle = cleanTitle,
                suggestedExtension = ext,
                supportsLocalTranscode = true
            )
        }

        return ParsedRemoteUrl(
            originalInput = rawInput,
            normalizedUrl = withScheme,
            resolvedFetchUrl = withScheme,
            streamKind = RemoteStreamKind.GENERIC_MEDIA_URL,
            providerName = host,
            suggestedTitle = cleanTitle,
            suggestedExtension = "mp4",
            supportsLocalTranscode = true
        )
    }
}
