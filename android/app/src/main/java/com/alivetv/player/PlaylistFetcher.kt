package com.alivetv.player

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.CacheControl
import okhttp3.Credentials
import okhttp3.OkHttpClient
import okhttp3.Request
import java.net.URLEncoder

enum class PlaylistAuthMode {
    XTREAM_M3U8,
    XTREAM_TS,
    DIRECT_M3U
}

object PlaylistFetcher {
    private val client = OkHttpClient()

    fun buildTargetUrl(
        serverUrl: String,
        username: String?,
        password: String?,
        mode: PlaylistAuthMode
    ): String {
        val cleanBase = serverUrl.trim().trimEnd('/')
        val user = username?.trim().orEmpty()
        val pass = password?.trim().orEmpty()

        if (mode == PlaylistAuthMode.DIRECT_M3U || user.isBlank()) {
            return serverUrl.trim()
        }

        val encUser = URLEncoder.encode(user, "UTF-8")
        val encPass = URLEncoder.encode(pass, "UTF-8")
        val output = if (mode == PlaylistAuthMode.XTREAM_TS) "ts" else "m3u8"
        return "$cleanBase/get.php?username=$encUser&password=$encPass&type=m3u_plus&output=$output"
    }

    suspend fun fetchM3u(
        serverUrl: String,
        username: String? = null,
        password: String? = null,
        mode: PlaylistAuthMode = PlaylistAuthMode.DIRECT_M3U,
        forceNetwork: Boolean = false
    ): String? = withContext(Dispatchers.IO) {
        try {
            val targetUrl = buildTargetUrl(serverUrl, username, password, mode)
            val reqBuilder = Request.Builder().url(targetUrl)
            if (forceNetwork) reqBuilder.cacheControl(CacheControl.FORCE_NETWORK)
            if (mode == PlaylistAuthMode.DIRECT_M3U && !username.isNullOrBlank()) {
                reqBuilder.header("Authorization", Credentials.basic(username.trim(), password.orEmpty()))
            }
            client.newCall(reqBuilder.build()).execute().use { resp ->
                if (resp.isSuccessful) resp.body?.string() else null
            }
        } catch (_: Exception) {
            null
        }
    }
}
