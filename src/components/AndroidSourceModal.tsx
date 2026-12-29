import React, { useState } from 'react';
import {
  X,
  Smartphone,
  Download,
  Code2,
  CheckCircle2,
  Copy,
  Check,
  ShieldCheck,
  Globe,
  KeyRound,
} from 'lucide-react';

interface AndroidSourceModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AndroidSourceModal: React.FC<AndroidSourceModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'download' | 'ads' | 'vpn' | 'auth' | 'health' | 'vlc' | 'parser'>('download');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const copySnippet = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const snippets = {
    ads: `// InterstitialAdManager.kt — Chartboost Android SDK 9.x (VPN_Gate + Player_Banner + Help_Us_Reward)
package com.alivetv.player

import android.content.Context
import com.chartboost.sdk.Chartboost
import com.chartboost.sdk.ads.Banner
import com.chartboost.sdk.ads.Interstitial
import com.chartboost.sdk.ads.Rewarded
import com.chartboost.sdk.callbacks.*
import com.chartboost.sdk.events.*

object ChartboostVpnAdManager {
    private var interstitial: Interstitial? = null
    private var rewarded: Rewarded? = null
    private var pendingVpnCallback: (() -> Unit)? = null
    private var pendingRewardCallback: (() -> Unit)? = null
    private var lastShownMs: Long = 0L
    var adFreeUntilMs: Long = 0L
    var cooldownMs: Long = 3 * 60 * 1000L

    fun isAdFreeActive(): Boolean = System.currentTimeMillis() < adFreeUntilMs

    fun initialize(
        context: Context,
        appId: String = BuildConfig.CHARTBOOST_APP_ID,
        appSignature: String = BuildConfig.CHARTBOOST_APP_SIGNATURE
    ) {
        if (appId.isBlank() || appSignature.isBlank()) return
        Chartboost.startWithAppId(context.applicationContext, appId, appSignature) { startError ->
            if (startError == null) {
                prepareInterstitial("VPN_Gate")
                prepareRewarded("Help_Us_Reward")
            }
        }
    }

    fun createPlayerBanner(context: Context): Banner {
        val cb = object : BannerCallback {
            override fun onAdLoaded(event: CacheEvent, error: CacheError?) {
                if (error == null && !isAdFreeActive()) event.ad.show()
            }
            override fun onAdRequestedToShow(event: ShowEvent) {}
            override fun onAdShown(event: ShowEvent, error: ShowError?) {}
            override fun onAdClicked(event: ClickEvent, error: ClickError?) {}
            override fun onImpressionRecorded(event: ImpressionEvent) {}
        }
        return Banner(context, "Player_Banner", Banner.BannerSize.STANDARD, cb, null).also {
            if (!isAdFreeActive()) it.cache()
        }
    }

    fun showBeforeVpn(onContinueToVpn: () -> Unit) {
        val now = System.currentTimeMillis()
        if (isAdFreeActive() || (cooldownMs > 0L && (now - lastShownMs) < cooldownMs)) {
            onContinueToVpn(); return
        }
        val ad = interstitial
        if (ad != null && ad.isCached()) {
            pendingVpnCallback = onContinueToVpn; ad.show()
        } else {
            ad?.cache(); onContinueToVpn()
        }
    }

    fun showHelpUsRewarded(onRewardEarned: () -> Unit): Boolean {
        val ad = rewarded
        return if (ad != null && ad.isCached()) {
            pendingRewardCallback = onRewardEarned; ad.show(); true
        } else {
            ad?.cache(); false
        }
    }
}`,
    vpn: `// OpenIptvVpnService.kt — Multi-Country VpnService + VpnHood (vh://) + WireGuard/OpenVPN
package com.example.iptvvlc

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.net.VpnService
import android.os.ParcelFileDescriptor

data class CountryVpnNode(
    val countryCode: String, // e.g. "ca", "us", "gb", "de", "jp"
    val label: String,
    val protocol: String,    // "vpnhood" | "wireguard" | "openvpn"
    val rawConfigOrKey: String
)

object VpnCountryRouter {
    // Switch VPN by country code (auto-matches IPTV country picker)
    fun connectForCountry(context: Context, nodes: List<CountryVpnNode>, countryCode: String): Boolean {
        val node = nodes.firstOrNull { it.countryCode.equals(countryCode, ignoreCase = true) } ?: return false
        return if (node.protocol == "vpnhood") {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(node.rawConfigOrKey))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
            true
        } else {
            val svcIntent = Intent(context, OpenIptvVpnService::class.java).apply {
                action = OpenIptvVpnService.ACTION_CONNECT
                putExtra(OpenIptvVpnService.EXTRA_COUNTRY, node.countryCode)
                putExtra(OpenIptvVpnService.EXTRA_SPLIT_TUNNEL, true)
            }
            context.startService(svcIntent)
            true
        }
    }
}

class OpenIptvVpnService : VpnService() {
    private var tunInterface: ParcelFileDescriptor? = null

    fun establishAppSplitTunnel(dns: String = "1.1.1.1"): Boolean {
        val builder = Builder()
            .setSession("OpenIPTV Multi-Country Tunnel")
            .addAddress("10.8.0.2", 32)
            .addDnsServer(dns)
            .addRoute("0.0.0.0", 0)
            .addAllowedApplication(packageName) // Split-tunnel: route only OpenIPTV!
        tunInterface = builder.establish()
        return tunInterface != null
    }

    override fun onDestroy() {
        tunInterface?.close()
        super.onDestroy()
    }

    companion object {
        const val ACTION_CONNECT = "com.example.iptvvlc.VPN_CONNECT"
        const val EXTRA_COUNTRY = "extra_country"
        const val EXTRA_SPLIT_TUNNEL = "extra_split_tunnel"
    }
}`,
    auth: `// PlaylistFetcher.kt - Manual URL + Username + Password (Xtream & Basic Auth)
package com.example.iptvvlc

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.CacheControl
import okhttp3.Credentials
import okhttp3.OkHttpClient
import okhttp3.Request
import java.net.URLEncoder

enum class PlaylistAuthMode { XTREAM_M3U8, XTREAM_TS, DIRECT_M3U }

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
        if (mode == PlaylistAuthMode.DIRECT_M3U || user.isBlank()) return serverUrl.trim()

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
        val targetUrl = buildTargetUrl(serverUrl, username, password, mode)
        val reqBuilder = Request.Builder().url(targetUrl)
        if (forceNetwork) reqBuilder.cacheControl(CacheControl.FORCE_NETWORK)
        if (mode == PlaylistAuthMode.DIRECT_M3U && !username.isNullOrBlank()) {
            reqBuilder.header("Authorization", Credentials.basic(username.trim(), password.orEmpty()))
        }
        client.newCall(reqBuilder.build()).execute().use { resp ->
            if (resp.isSuccessful) resp.body?.string() else null
        }
    }
}`,
    health: `// StreamHealthProber.kt - Real-Time Concurrent Stream Health Probing
package com.example.iptvvlc

import kotlinx.coroutines.*
import okhttp3.OkHttpClient
import okhttp3.Request
import java.util.concurrent.TimeUnit

enum class StreamHealthStatus { UNKNOWN, CHECKING, ONLINE, SLOW, OFFLINE }

object StreamHealthProber {
    private val probeClient = OkHttpClient.Builder()
        .connectTimeout(3500, TimeUnit.MILLISECONDS)
        .readTimeout(3500, TimeUnit.MILLISECONDS)
        .build()

    suspend fun probeBatch(urls: List<String>) = coroutineScope {
        urls.map { url ->
            async(Dispatchers.IO) {
                val start = System.currentTimeMillis()
                try {
                    val req = Request.Builder().url(url).head().build()
                    probeClient.newCall(req).execute().use { resp ->
                        val ms = System.currentTimeMillis() - start
                        val status = when {
                            !resp.isSuccessful -> StreamHealthStatus.OFFLINE
                            ms > 800 -> StreamHealthStatus.SLOW
                            else -> StreamHealthStatus.ONLINE
                        }
                        url to Pair(status, ms)
                    }
                } catch (_: Exception) {
                    url to Pair(StreamHealthStatus.OFFLINE, System.currentTimeMillis() - start)
                }
            }
        }.awaitAll().toMap()
    }
}`,
    vlc: `// VlcPlayerManager.kt - VideoLAN LibVLC Hardware Decoding Engine
package com.example.iptvvlc

import android.content.Context
import android.net.Uri
import org.videolan.libvlc.LibVLC
import org.videolan.libvlc.Media
import org.videolan.libvlc.MediaPlayer
import org.videolan.libvlc.util.VLCVideoLayout

class VlcPlayerManager(context: Context) {
    private val options = arrayListOf(
        "--network-caching=2000",
        "--no-drop-late-frames",
        "--no-skip-frames"
    )
    private val libVLC: LibVLC = LibVLC(context.applicationContext, options)
    val mediaPlayer: MediaPlayer = MediaPlayer(libVLC)

    fun attachLayout(layout: VLCVideoLayout) {
        mediaPlayer.attachViews(layout, null, false, false)
    }

    fun play(url: String) {
        val media = Media(libVLC, Uri.parse(url)).apply {
            setHWDecoderEnabled(true, false)
            parse()
        }
        mediaPlayer.media = media
        media.release()
        mediaPlayer.play()
    }

    fun release() {
        if (mediaPlayer.isPlaying) mediaPlayer.stop()
        mediaPlayer.detachViews()
        mediaPlayer.release()
        libVLC.release()
    }
}`,
    parser: `// M3uParser.kt - Fixed Regex M3U / M3U8 Parser
package com.example.iptvvlc

object M3uParser {
    private val logoRegex = Regex("""tvg-logo="([^"]+)"""")
    private val groupRegex = Regex("""group-title="([^"]+)"""")

    fun parse(content: String): List<Channel> {
        val list = mutableListOf<Channel>()
        var tempName = "Unknown Channel"
        var tempLogo: String? = null
        var tempGroup: String? = null

        for (rawLine in content.lines()) {
            val line = rawLine.trim()
            if (line.startsWith("#EXTINF:")) {
                tempName = line.substringAfterLast(",").trim().ifBlank { "Live Stream" }
                tempLogo = logoRegex.find(line)?.groups?.get(1)?.value
                tempGroup = groupRegex.find(line)?.groups?.get(1)?.value
            } else if (line.startsWith("http://") || line.startsWith("https://")) {
                list.add(Channel(tempName, tempLogo, tempGroup ?: "General", line))
                tempName = "Unknown Channel"; tempLogo = null; tempGroup = null
            }
        }
        return list
    }
}`,
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-zinc-900 border border-zinc-700/80 rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">
                Alive TV PRO — Full Edition Android Project (LibVLC + VPN)
              </h3>
              <p className="text-[11px] text-zinc-400">
                Complete Kotlin + Jetpack Compose project for Android phones, tablets &amp; Fire TV
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab navigation */}
        <div className="flex border-b border-zinc-800 bg-zinc-950/40 p-1 overflow-x-auto text-xs gap-1">
          <button
            onClick={() => setActiveTab('download')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors shrink-0 ${
              activeTab === 'download' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Download APK Project
          </button>
          <button
            onClick={() => setActiveTab('ads')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors shrink-0 flex items-center gap-1.5 ${
              activeTab === 'ads' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            Chartboost Ads (.kt)
          </button>
          <button
            onClick={() => setActiveTab('vpn')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors shrink-0 flex items-center gap-1.5 ${
              activeTab === 'vpn' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            OpenIptvVpnService.kt
          </button>
          <button
            onClick={() => setActiveTab('auth')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors shrink-0 flex items-center gap-1.5 ${
              activeTab === 'auth' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            PlaylistFetcher.kt
          </button>
          <button
            onClick={() => setActiveTab('health')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors shrink-0 flex items-center gap-1.5 ${
              activeTab === 'health' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            StreamHealthProber.kt
          </button>
          <button
            onClick={() => setActiveTab('vlc')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors shrink-0 flex items-center gap-1.5 ${
              activeTab === 'vlc' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            VlcPlayerManager.kt
          </button>
          <button
            onClick={() => setActiveTab('parser')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors shrink-0 flex items-center gap-1.5 ${
              activeTab === 'parser' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            M3uParser.kt
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 flex-1 overflow-y-auto space-y-4">
          {activeTab === 'download' ? (
            <div className="space-y-4">
              {/* Dedicated Full Edition Card */}
              <div className="p-5 rounded-2xl bg-emerald-950/20 border border-emerald-500/40 space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    <Globe className="w-3 h-3" /> Full Edition • Built-in VPN
                  </span>
                  <span className="text-[11px] font-mono text-zinc-400">com.alivetv.player</span>
                </div>

                <div>
                  <h4 className="text-base font-bold text-white">
                    Alive TV — Android, Tablet &amp; Amazon Fire TV Project (.zip)
                  </h4>
                  <p className="text-xs text-zinc-400 leading-relaxed mt-1">
                    Ready-to-build Kotlin project with the Alive TV logo &amp; Leanback Fire TV launcher, LibVLC hardware playback, built-in <code className="text-zinc-300">VpnService</code>, VpnHood (<code className="text-zinc-300">vh://</code>), all 3 Chartboost placements (<code className="text-zinc-300">VPN_Gate</code>, <code className="text-zinc-300">Player_Banner</code>, <code className="text-zinc-300">Help_Us_Reward</code>), and a 1-click GitHub Cloud APK Builder.
                  </p>
                </div>

                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-zinc-200 pt-1">
                  <li className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    Package ID com.alivetv.player + Alive TV Logo &amp; Fire TV Banner
                  </li>
                  <li className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    Chartboost SDK 9.7 (VPN_Gate, Player_Banner &amp; Help_Us_Reward)
                  </li>
                  <li className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    Built-in VpnService + VpnHood (vh://) + WireGuard/OpenVPN
                  </li>
                  <li className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    Manual Server URL + Username + Password (Xtream &amp; Basic Auth)
                  </li>
                  <li className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    Android TV / Amazon Firestick Leanback D-Pad Launcher
                  </li>
                  <li className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    GitHub Actions Cloud APK Builder (No Android Studio Needed)
                  </li>
                </ul>

                <a
                  href="/assets/downloads/AliveTV_Android_Project.zip"
                  download="AliveTV_Android_Project.zip"
                  className="w-full min-h-[48px] py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors shadow-lg shadow-emerald-950/60"
                >
                  <Download className="w-4 h-4" />
                  Download AliveTV_Android_Project.zip
                </a>
              </div>

              {/* Build Instructions */}
              <div className="p-4 rounded-xl bg-zinc-950/80 border border-zinc-800 text-xs space-y-2.5">
                <h5 className="font-semibold text-white">
                  Fastest Way to Get Your Installable .APK (No Android Studio Required)
                </h5>
                <ol className="list-decimal list-inside space-y-1 text-zinc-400 text-[11px]">
                  <li>Download and unzip <code className="text-zinc-300">AliveTV_Android_Project.zip</code>.</li>
                  <li>
                    Upload the files to a <b>private GitHub repo</b> (add <code className="text-zinc-300">CHARTBOOST_APP_ID</code> and <code className="text-zinc-300">CHARTBOOST_APP_SIGNATURE</code> under GitHub <b>Settings → Secrets → Actions</b>).
                  </li>
                  <li>
                    Open the <b>Actions</b> tab → click <b>Build Alive TV APK</b> → download <code className="text-zinc-300">AliveTV-debug.apk</code> (~2 mins).
                  </li>
                  <li>
                    Or open the folder in <b>Android Studio</b> and click <b>Build → Build APK(s)</b>, then sideload via USB or Firestick Downloader.
                  </li>
                </ol>
              </div>
            </div>
          ) : (
            <div className="relative">
              <div className="absolute right-3 top-3 z-10">
                <button
                  onClick={() => copySnippet(snippets[activeTab as keyof typeof snippets] || '')}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs flex items-center gap-1.5 transition-colors border border-zinc-700"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy Code'}</span>
                </button>
              </div>
              <pre className="p-4 rounded-xl bg-zinc-950 text-emerald-300 font-mono text-xs overflow-x-auto border border-zinc-800 leading-relaxed max-h-[500px]">
                {snippets[activeTab as keyof typeof snippets]}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
