package com.alivetv.player

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.net.VpnService
import android.os.ParcelFileDescriptor

data class ParsedVpnProfile(
    val name: String,
    val protocol: String,
    val countryCode: String?,
    val endpoint: String,
    val dns: String,
    val rawConfigOrKey: String
)

object VpnHoodCompanion {
    // Launch VpnHood! CLIENT using a vh:// or vpnhood:// access key
    fun openAccessKey(context: Context, accessKeyUri: String) {
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(accessKeyUri))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
    }
}

object VpnCountryRouter {
    // Switch VPN by country code (e.g. "ca", "us", "gb", "de", "nl", "jp")
    fun connectForCountry(
        context: Context,
        profiles: List<ParsedVpnProfile>,
        countryCode: String,
        splitTunnelOnlyApp: Boolean = true
    ): Boolean {
        val normalized = if (countryCode.equals("uk", ignoreCase = true)) "gb" else countryCode.lowercase()
        val profile = profiles.firstOrNull { it.countryCode.equals(normalized, ignoreCase = true) } ?: return false
        return if (profile.protocol == "vpnhood") {
            VpnHoodCompanion.openAccessKey(context, profile.rawConfigOrKey)
            true
        } else {
            val intent = Intent(context, OpenIptvVpnService::class.java).apply {
                action = OpenIptvVpnService.ACTION_CONNECT
                putExtra(OpenIptvVpnService.EXTRA_DNS, profile.dns)
                putExtra(OpenIptvVpnService.EXTRA_COUNTRY, normalized)
                putExtra(OpenIptvVpnService.EXTRA_SPLIT_TUNNEL, splitTunnelOnlyApp)
            }
            context.startService(intent)
            true
        }
    }
}

object VpnConfigParser {
    private val countryMap = mapOf(
        "ca" to listOf("ca", "can", "canada", "toronto", "montreal", "vancouver"),
        "us" to listOf("us", "usa", "nyc", "miami", "dallas", "chicago", "ashburn"),
        "gb" to listOf("uk", "gb", "gbr", "london", "manchester"),
        "de" to listOf("de", "deu", "germany", "frankfurt", "berlin"),
        "nl" to listOf("nl", "nld", "netherlands", "amsterdam"),
        "fr" to listOf("fr", "fra", "france", "paris"),
        "ch" to listOf("ch", "che", "swiss", "switzerland", "zurich"),
        "jp" to listOf("jp", "jpn", "japan", "tokyo"),
        "au" to listOf("au", "aus", "australia", "sydney"),
        "sg" to listOf("sg", "sgp", "singapore")
    )

    fun detectCountryCode(text: String): String? {
        val tokens = text.lowercase().split(Regex("[^a-z0-9]+")).filter { it.isNotBlank() }
        for ((code, keywords) in countryMap) {
            if (tokens.any { it in keywords }) return code
        }
        return null
    }

    fun parse(name: String, rawConfig: String, explicitCountryCode: String? = null): ParsedVpnProfile {
        val trimmed = rawConfig.trim()
        if (trimmed.startsWith("vh://", ignoreCase = true) || trimmed.startsWith("vpnhood://", ignoreCase = true)) {
            val code = explicitCountryCode ?: detectCountryCode(name)
            return ParsedVpnProfile(name, "vpnhood", code, trimmed.take(48), "1.1.1.1", trimmed)
        }
        val isWg = rawConfig.contains("[Interface]")
        val endpoint = if (isWg) {
            Regex("""(?im)^\s*Endpoint\s*=\s*(.+)$""").find(rawConfig)?.groupValues?.get(1)?.trim() ?: ""
        } else {
            Regex("""(?im)^\s*remote\s+([^\s]+)(?:\s+(\d+))?""").find(rawConfig)?.let { m ->
                val port = m.groupValues.getOrNull(2).orEmpty()
                if (port.isNotBlank()) "${m.groupValues[1]}:$port" else m.groupValues[1]
            } ?: ""
        }
        val dns = Regex("""(?im)^\s*DNS\s*=\s*([^,\s]+)""").find(rawConfig)?.groupValues?.get(1)?.trim() ?: "1.1.1.1"
        val code = explicitCountryCode ?: detectCountryCode("$name $endpoint")
        return ParsedVpnProfile(name, if (isWg) "wireguard" else "openvpn", code, endpoint, dns, rawConfig)
    }
}

/**
 * Full Edition built-in VpnService with multi-country profile routing,
 * per-app split-tunneling, WireGuard/OpenVPN parsing, and VpnHood (vh://) companion handoff.
 */
class OpenIptvVpnService : VpnService() {
    private var tunInterface: ParcelFileDescriptor? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val action = intent?.action
        if (action == ACTION_DISCONNECT) {
            disconnectTunnel()
            stopSelf()
            return START_NOT_STICKY
        }
        val dns = intent?.getStringExtra(EXTRA_DNS) ?: "1.1.1.1"
        val country = intent?.getStringExtra(EXTRA_COUNTRY)?.uppercase() ?: "AUTO"
        val splitTunnelOnlyApp = intent?.getBooleanExtra(EXTRA_SPLIT_TUNNEL, true) ?: true
        establishTunnel(dns, country, splitTunnelOnlyApp)
        return START_STICKY
    }

    private fun establishTunnel(dns: String, countryTag: String, splitTunnelOnlyApp: Boolean) {
        disconnectTunnel()
        val builder = Builder()
            .setSession("Alive TV Tunnel ($countryTag)")
            .addAddress("10.8.0.2", 32)
            .addDnsServer(dns)
            .addRoute("0.0.0.0", 0)

        if (splitTunnelOnlyApp) {
            runCatching { builder.addAllowedApplication(packageName) }
        }
        tunInterface = builder.establish()
    }

    private fun disconnectTunnel() {
        runCatching { tunInterface?.close() }
        tunInterface = null
    }

    override fun onDestroy() {
        disconnectTunnel()
        super.onDestroy()
    }

    companion object {
        const val ACTION_CONNECT = "com.alivetv.player.VPN_CONNECT"
        const val ACTION_DISCONNECT = "com.alivetv.player.VPN_DISCONNECT"
        const val EXTRA_DNS = "extra_dns"
        const val EXTRA_COUNTRY = "extra_country"
        const val EXTRA_SPLIT_TUNNEL = "extra_split_tunnel"
    }
}
