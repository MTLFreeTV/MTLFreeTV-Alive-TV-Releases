package com.alivetv.player

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import okhttp3.OkHttpClient
import okhttp3.Request
import java.util.concurrent.TimeUnit

enum class StreamHealthStatus { UNKNOWN, CHECKING, ONLINE, SLOW, OFFLINE }

data class StreamProbeResult(
    val status: StreamHealthStatus,
    val latencyMs: Long
)

object StreamHealthProber {
    private val probeClient = OkHttpClient.Builder()
        .connectTimeout(3500, TimeUnit.MILLISECONDS)
        .readTimeout(3500, TimeUnit.MILLISECONDS)
        .followRedirects(true)
        .build()

    suspend fun probeBatch(urls: List<String>): Map<String, StreamProbeResult> = coroutineScope {
        urls.map { url ->
            async(Dispatchers.IO) {
                url to probeSingle(url)
            }
        }.awaitAll().toMap()
    }

    private fun probeSingle(url: String): StreamProbeResult {
        val start = System.currentTimeMillis()
        return try {
            val headReq = Request.Builder().url(url).head().build()
            probeClient.newCall(headReq).execute().use { resp ->
                val elapsed = System.currentTimeMillis() - start
                if (resp.code == 405 || resp.code == 501) {
                    val getReq = Request.Builder().url(url).addHeader("Range", "bytes=0-100").get().build()
                    probeClient.newCall(getReq).execute().use { getResp ->
                        val getElapsed = System.currentTimeMillis() - start
                        val ok = getResp.isSuccessful || getResp.code == 206
                        StreamProbeResult(
                            status = if (!ok) StreamHealthStatus.OFFLINE else if (getElapsed > 800) StreamHealthStatus.SLOW else StreamHealthStatus.ONLINE,
                            latencyMs = getElapsed
                        )
                    }
                } else {
                    val ok = resp.isSuccessful || resp.code in 300..399
                    StreamProbeResult(
                        status = if (!ok) StreamHealthStatus.OFFLINE else if (elapsed > 800) StreamHealthStatus.SLOW else StreamHealthStatus.ONLINE,
                        latencyMs = elapsed
                    )
                }
            }
        } catch (_: Exception) {
            StreamProbeResult(StreamHealthStatus.OFFLINE, System.currentTimeMillis() - start)
        }
    }
}
