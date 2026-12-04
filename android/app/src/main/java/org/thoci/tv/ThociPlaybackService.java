package org.thoci.tv;

import android.content.Intent;
import android.os.IBinder;
import androidx.annotation.Nullable;
import androidx.media3.common.AudioAttributes;
import androidx.media3.common.C;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MediaMetadata;
import androidx.media3.common.Player;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.session.MediaSession;
import androidx.media3.session.MediaSessionService;

public final class ThociPlaybackService extends MediaSessionService {
    public static final String ACTION_PREPARE = "org.thoci.tv.PREPARE";
    public static final String ACTION_PLAY = "org.thoci.tv.PLAY";
    public static final String ACTION_HANDOFF = "org.thoci.tv.HANDOFF";
    public static final String ACTION_PAUSE = "org.thoci.tv.PAUSE";
    public static final String ACTION_STOP = "org.thoci.tv.STOP";
    public static final String EXTRA_URL = "url";
    public static final String EXTRA_TITLE = "title";
    public static final String EXTRA_ARTIST = "artist";
    public static final String EXTRA_POSITION = "position";
    private static volatile ThociPlaybackService instance;
    private ExoPlayer player;
    private MediaSession mediaSession;

    @Override public void onCreate() {
        super.onCreate();
        instance = this;
        player = new ExoPlayer.Builder(this).build();
        // Keep native audio playback alive when the screen turns off, while
        // allowing Android to manage media audio focus and interruptions.
        AudioAttributes audioAttributes = new AudioAttributes.Builder()
            .setUsage(C.USAGE_MEDIA)
            .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
            .build();
        player.setAudioAttributes(audioAttributes, true);
        player.setWakeMode(C.WAKE_MODE_NETWORK);
        mediaSession = new MediaSession.Builder(this, player).build();
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        int startResult = super.onStartCommand(intent, flags, startId);
        if (intent == null || intent.getAction() == null) return startResult;
        switch (intent.getAction()) {
            case ACTION_PREPARE: {
                String url = intent.getStringExtra(EXTRA_URL);
                if (url == null || url.isEmpty()) break;
                String title = intent.getStringExtra(EXTRA_TITLE);
                String artist = intent.getStringExtra(EXTRA_ARTIST);
                long position = intent.getLongExtra(EXTRA_POSITION, 0L);
                MediaMetadata metadata = new MediaMetadata.Builder()
                    .setTitle(title == null ? "THOCI TV" : title)
                    .setArtist(artist == null ? "The Heirs Of Christ International" : artist)
                    .setAlbumTitle("THOCI TV • Raising Heirs, Taking Nations")
                    .build();
                MediaItem item = new MediaItem.Builder().setUri(url).setMediaMetadata(metadata).build();
                player.setMediaItem(item, position);
                player.prepare();
                player.pause();
                break;
            }
            case ACTION_HANDOFF: {
                String url = intent.getStringExtra(EXTRA_URL);
                if (url == null || url.isEmpty()) break;
                String title = intent.getStringExtra(EXTRA_TITLE);
                String artist = intent.getStringExtra(EXTRA_ARTIST);
                long position = intent.getLongExtra(EXTRA_POSITION, 0L);
                MediaItem current = player.getCurrentMediaItem();
                boolean sameMedia = current != null && current.localConfiguration != null
                    && url.equals(current.localConfiguration.uri.toString());
                if (!sameMedia) {
                    MediaMetadata metadata = new MediaMetadata.Builder()
                        .setTitle(title == null ? "THOCI TV" : title)
                        .setArtist(artist == null ? "The Heirs Of Christ International" : artist)
                        .setAlbumTitle("THOCI TV • Raising Heirs, Taking Nations")
                        .build();
                    MediaItem item = new MediaItem.Builder().setUri(url).setMediaMetadata(metadata).build();
                    player.setMediaItem(item, position);
                    player.prepare();
                } else if (Math.abs(player.getCurrentPosition() - position) > 2500L) {
                    player.seekTo(position);
                }
                player.play();
                break;
            }
            case ACTION_PLAY: player.play(); break;
            case ACTION_PAUSE: player.pause(); break;
            case ACTION_STOP:
                player.stop();
                player.clearMediaItems();
                stopSelf();
                break;
        }
        return startResult;
    }

    @Override public MediaSession onGetSession(MediaSession.ControllerInfo controllerInfo) {
        return mediaSession;
    }

    public static long getPositionMs() {
        ThociPlaybackService s = instance;
        return s == null || s.player == null ? -1L : s.player.getCurrentPosition();
    }

    @Override public void onTaskRemoved(@Nullable Intent rootIntent) {
        if (player != null && !player.getPlayWhenReady()) stopSelf();
    }

    @Override public void onDestroy() {
        instance = null;
        if (mediaSession != null) mediaSession.release();
        if (player != null) player.release();
        super.onDestroy();
    }
}
