package com.alivetv.player

data class Channel(
    val name: String,
    val logoUrl: String?,
    val group: String?,
    val streamUrl: String,
    val healthStatus: StreamHealthStatus = StreamHealthStatus.UNKNOWN,
    val latencyMs: Long? = null
)

data class ChannelUiModel(
    val channel: Channel,
    val isFavorite: Boolean
)

data class Country(
    val code: String,
    val name: String,
    val flag: String
)
