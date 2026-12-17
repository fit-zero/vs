package com.streamvault.app.security

import java.security.MessageDigest
import java.security.SecureRandom

object ShareCrypto {

    private val videoExtensions = setOf(
        "mp4", "mkv", "mov", "avi", "webm", "flv", "3gp", "m4v", "ts", "mts", "wmv", "mpeg", "mpg"
    )

    private const val SHARE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    private val secureRandom = SecureRandom()

    fun isSupportedVideoFile(fileName: String, mimeType: String?): Boolean {
        if (mimeType != null && mimeType.startsWith("video/", ignoreCase = true)) {
            return true
        }
        val ext = fileName.substringAfterLast('.', "").lowercase()
        return ext in videoExtensions
    }

    fun generateShareCode(): String {
        val suffix = buildString(8) {
            repeat(8) {
                append(SHARE_ALPHABET[secureRandom.nextInt(SHARE_ALPHABET.length)])
            }
        }
        return "SV$suffix"
    }

    fun extractShareCode(input: String): String? {
        val trimmed = input.trim()
        if (trimmed.isBlank()) return null
        val candidate = when {
            trimmed.startsWith("streamvault://watch/", ignoreCase = true) ->
                trimmed.substringAfter("streamvault://watch/").substringBefore('?').trim()
            trimmed.contains("/watch/", ignoreCase = true) ->
                trimmed.substringAfter("/watch/").substringBefore('?').trim()
            else -> trimmed
        }.uppercase()

        return if (candidate.matches(Regex("^SV[A-Z0-9]{6,12}$"))) candidate else null
    }

    fun generateSaltHex(): String {
        val bytes = ByteArray(16)
        secureRandom.nextBytes(bytes)
        return bytes.joinToString("") { "%02x".format(it) }
    }

    fun hashPassword(password: String, saltHex: String): String {
        val digest = MessageDigest.getInstance("SHA-256")
        val payload = "$saltHex:$password".toByteArray(Charsets.UTF_8)
        return digest.digest(payload).joinToString("") { "%02x".format(it) }
    }

    fun verifyPassword(password: String, saltHex: String, expectedHashHex: String): Boolean {
        if (saltHex.isBlank() || expectedHashHex.isBlank()) return false
        val actual = hashPassword(password, saltHex)
        return MessageDigest.isEqual(
            actual.toByteArray(Charsets.UTF_8),
            expectedHashHex.toByteArray(Charsets.UTF_8)
        )
    }
}
