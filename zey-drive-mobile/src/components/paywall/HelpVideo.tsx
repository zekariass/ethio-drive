import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Image, Linking, Platform, Pressable, View } from "react-native";
import { WebView } from "react-native-webview";
import type { ShouldStartLoadRequest } from "react-native-webview/lib/WebViewTypes";
import { useTranslation } from "react-i18next";
import { ExternalLink, Play } from "lucide-react-native";
import { Card, Text } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { PAUSE_SCRIPT, PLAYER_BASE_URL, playerHeight, playerHtml, safeVideoId, thumbnailUrl, watchUrl } from "./youtubePlayer";

export interface HelpVideoProps {
  /** YouTube video id from the server. Nothing is shown without a valid one. */
  videoId?: string | null;
}

const open = (url: string) => {
  Linking.openURL(url).catch(() => {});
};

/**
 * "Watch how to pay and verify": a thumbnail that turns into the YouTube player on tap, so
 * learners who don't watch only download one small picture. The link below opens the video in
 * the YouTube app, for phones where the player inside the app doesn't work.
 */
export function HelpVideo({ videoId }: HelpVideoProps) {
  const id = safeVideoId(videoId);
  return id ? <Player key={id} id={id} /> : null;
}

function Player({ id }: { id: string }) {
  const { t, i18n } = useTranslation();
  const { colors } = useResolvedTheme();
  const webView = useRef<WebView>(null);
  const [width, setWidth] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") webView.current?.injectJavaScript(PAUSE_SCRIPT);
    });
    return () => sub.remove();
  }, [playing]);

  const play = () => {
    // The WebView has no web version (the browser build is for development only).
    if (Platform.OS === "web") return open(watchUrl(id));
    setFailed(false);
    setPlaying(true);
  };

  /** Our page and the player's own frames load here; a tapped link (title, logo) leaves the app. */
  const shouldLoad = useCallback((request: ShouldStartLoadRequest) => {
    const { url } = request;
    if (request.isTopFrame === false || url.startsWith("about:") || url.startsWith("data:") || url.startsWith(PLAYER_BASE_URL)) {
      return true;
    }
    if (/^https?:/.test(url)) open(url);
    return false;
  }, []);

  return (
    <Card variant="outlined" padding="md" className="gap-3">
      <Text variant="h3" accessibilityRole="header">
        {t("paywall.helpVideo.title")}
      </Text>
      <View
        className="overflow-hidden rounded-control bg-black"
        style={{ height: playerHeight(width) }}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      >
        {playing ? (
          <WebView
            ref={webView}
            source={{ html: playerHtml(id, i18n.language), baseUrl: PLAYER_BASE_URL }}
            style={{ flex: 1, backgroundColor: "#000" }}
            originWhitelist={["*"]}
            allowsInlineMediaPlayback
            allowsFullscreenVideo
            mediaPlaybackRequiresUserAction={false}
            scrollEnabled={false}
            onShouldStartLoadWithRequest={shouldLoad}
            onOpenWindow={(e) => open(e.nativeEvent.targetUrl)}
            onError={() => {
              setPlaying(false);
              setFailed(true);
            }}
          />
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("paywall.helpVideo.play")}
            onPress={play}
            className="flex-1 items-center justify-center active:opacity-90"
          >
            <Image
              source={{ uri: thumbnailUrl(id) }}
              style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
              resizeMode="cover"
              accessibilityIgnoresInvertColors
            />
            <View className="h-16 w-16 items-center justify-center rounded-full bg-black/70">
              <Play size={30} color="#FFFFFF" fill="#FFFFFF" />
            </View>
          </Pressable>
        )}
      </View>
      {failed ? (
        <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {t("paywall.helpVideo.failed")}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="link"
        onPress={() => open(watchUrl(id))}
        hitSlop={8}
        className="min-h-[40px] flex-row items-center gap-1.5 self-start"
      >
        <ExternalLink size={18} color={colors.primary} strokeWidth={2.2} />
        <Text variant="label" tone="primary">
          {t("paywall.helpVideo.openYoutube")}
        </Text>
      </Pressable>
    </Card>
  );
}
