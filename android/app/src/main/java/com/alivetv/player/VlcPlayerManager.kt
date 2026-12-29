package com.alivetv.player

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

    fun detachLayout() {
        mediaPlayer.detachViews()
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

    fun stop() {
        if (mediaPlayer.isPlaying) {
            mediaPlayer.stop()
        }
    }

    fun release() {
        stop()
        detachLayout()
        mediaPlayer.release()
        libVLC.release()
    }
}
