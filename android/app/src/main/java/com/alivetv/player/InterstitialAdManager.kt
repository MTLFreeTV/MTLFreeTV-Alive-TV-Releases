package com.alivetv.player

import android.content.Context
import com.chartboost.sdk.Chartboost
import com.chartboost.sdk.ads.Banner
import com.chartboost.sdk.ads.Interstitial
import com.chartboost.sdk.ads.Rewarded
import com.chartboost.sdk.callbacks.BannerCallback
import com.chartboost.sdk.callbacks.InterstitialCallback
import com.chartboost.sdk.callbacks.RewardedCallback
import com.chartboost.sdk.events.CacheError
import com.chartboost.sdk.events.CacheEvent
import com.chartboost.sdk.events.ClickError
import com.chartboost.sdk.events.ClickEvent
import com.chartboost.sdk.events.DismissEvent
import com.chartboost.sdk.events.ImpressionEvent
import com.chartboost.sdk.events.RewardEvent
import com.chartboost.sdk.events.ShowError
import com.chartboost.sdk.events.ShowEvent

/**
 * Alive TV Chartboost SDK 9.x Manager
 * Locations:
 *  - VPN_Gate (Interstitial) -> full-screen before VPN switcher
 *  - Player_Banner (Banner) -> below non-fullscreen player
 *  - Help_Us_Reward (Rewarded) -> opt-in 'Help Us' button in Settings (unlocks 2h ad-free)
 *
 * Supply CHARTBOOST_APP_ID and CHARTBOOST_APP_SIGNATURE in local.properties or GitHub Secrets.
 */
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
        appSignature: String = BuildConfig.CHARTBOOST_APP_SIGNATURE,
        vpnLocation: String = "VPN_Gate",
        rewardedLocation: String = "Help_Us_Reward"
    ) {
        if (appId.isBlank() || appSignature.isBlank()) return
        Chartboost.startWithAppId(context.applicationContext, appId, appSignature) { startError ->
            if (startError == null) {
                prepareInterstitial(vpnLocation)
                prepareRewarded(rewardedLocation)
            }
        }
    }

    private fun prepareInterstitial(location: String) {
        val callback = object : InterstitialCallback {
            override fun onAdLoaded(event: CacheEvent, error: CacheError?) {}
            override fun onAdRequestedToShow(event: ShowEvent) {}
            override fun onAdClicked(event: ClickEvent, error: ClickError?) {}
            override fun onImpressionRecorded(event: ImpressionEvent) {}

            override fun onAdShown(event: ShowEvent, error: ShowError?) {
                if (error != null) {
                    val cb = pendingVpnCallback
                    pendingVpnCallback = null
                    cb?.invoke()
                }
            }

            override fun onAdDismiss(event: DismissEvent) {
                lastShownMs = System.currentTimeMillis()
                val cb = pendingVpnCallback
                pendingVpnCallback = null
                cb?.invoke()
                interstitial?.cache()
            }
        }
        interstitial = Interstitial(location, callback, null).also { it.cache() }
    }

    private fun prepareRewarded(location: String) {
        val callback = object : RewardedCallback {
            override fun onAdLoaded(event: CacheEvent, error: CacheError?) {}
            override fun onAdRequestedToShow(event: ShowEvent) {}
            override fun onAdClicked(event: ClickEvent, error: ClickError?) {}
            override fun onImpressionRecorded(event: ImpressionEvent) {}
            override fun onAdShown(event: ShowEvent, error: ShowError?) {}
            override fun onAdDismiss(event: DismissEvent) {
                rewarded?.cache()
            }
            override fun onRewardEarned(event: RewardEvent) {
                adFreeUntilMs = maxOf(adFreeUntilMs, System.currentTimeMillis()) + 2 * 60 * 60 * 1000L
                val cb = pendingRewardCallback
                pendingRewardCallback = null
                cb?.invoke()
            }
        }
        rewarded = Rewarded(location, callback, null).also { it.cache() }
    }

    fun createPlayerBanner(context: Context, location: String = "Player_Banner"): Banner {
        val callback = object : BannerCallback {
            override fun onAdLoaded(event: CacheEvent, error: CacheError?) {
                if (error == null && !isAdFreeActive()) {
                    event.ad.show()
                }
            }
            override fun onAdRequestedToShow(event: ShowEvent) {}
            override fun onAdShown(event: ShowEvent, error: ShowError?) {}
            override fun onAdClicked(event: ClickEvent, error: ClickError?) {}
            override fun onImpressionRecorded(event: ImpressionEvent) {}
        }
        return Banner(context, location, Banner.BannerSize.STANDARD, callback, null).also {
            if (!isAdFreeActive()) it.cache()
        }
    }

    fun showBeforeVpn(onContinueToVpn: () -> Unit) {
        val now = System.currentTimeMillis()
        if (isAdFreeActive() || (cooldownMs > 0L && (now - lastShownMs) < cooldownMs)) {
            onContinueToVpn()
            return
        }
        val ad = interstitial
        if (ad != null && ad.isCached()) {
            pendingVpnCallback = onContinueToVpn
            ad.show()
        } else {
            ad?.cache()
            onContinueToVpn()
        }
    }

    fun showHelpUsRewarded(onRewardEarned: () -> Unit): Boolean {
        val ad = rewarded
        return if (ad != null && ad.isCached()) {
            pendingRewardCallback = onRewardEarned
            ad.show()
            true
        } else {
            ad?.cache()
            false
        }
    }
}

object SetupWizardPrefs {
    private const val PREFS = "alivetv_wizard_prefs"
    private const val KEY_COMPLETED = "wizard_completed"

    fun isCompleted(context: Context): Boolean =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getBoolean(KEY_COMPLETED, false)

    fun markCompleted(context: Context) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putBoolean(KEY_COMPLETED, true)
            .apply()
    }
}
