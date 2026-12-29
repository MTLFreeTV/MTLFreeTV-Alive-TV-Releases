package com.alivetv.player

object M3uParser {
    private val logoRegex = Regex("""tvg-logo="([^"]+)"""")
    private val groupRegex = Regex("""group-title="([^"]+)"""")

    fun parse(content: String): List<Channel> {
        val list = mutableListOf<Channel>()
        val lines = content.lines()
        var tempName = "Unknown Channel"
        var tempLogo: String? = null
        var tempGroup: String? = null

        for (rawLine in lines) {
            val line = rawLine.trim()
            if (line.startsWith("#EXTINF:")) {
                tempName = line.substringAfterLast(",").trim().ifBlank { "Live Stream" }
                tempLogo = logoRegex.find(line)?.groups?.get(1)?.value
                tempGroup = groupRegex.find(line)?.groups?.get(1)?.value
            } else if (line.startsWith("http://") || line.startsWith("https://")) {
                list.add(
                    Channel(
                        name = tempName,
                        logoUrl = tempLogo,
                        group = tempGroup ?: "General",
                        streamUrl = line
                    )
                )
                tempName = "Unknown Channel"
                tempLogo = null
                tempGroup = null
            }
        }
        return list
    }
}
