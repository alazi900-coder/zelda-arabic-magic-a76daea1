import { type ComponentType, type Ref, useEffect, useRef, useState } from "react";
import { BackHandler, Linking, TurboModuleRegistry, View } from "react-native";
import type { WebView as WebViewInstance, WebViewMessageEvent, WebViewProps } from "react-native-webview";

import { useToast } from "@/components/ui/Toast";
import { saveAndShare } from "@/lib/save-file";
import { SITE_URL } from "@/lib/site";
import { useThemeColors } from "@/lib/theme";
import { DOWNLOAD_BRIDGE, parseBridgeMessage, staysInWorkspace } from "@/lib/workspace";

import { WorkspaceMessage, WorkspaceSkeleton } from "./WorkspaceStates";

export interface ToolWebViewProps {
  url: string;
  /** Change it to load the page again. */
  reloadKey: number;
}

// The embedded view was added after the first app shell: an installed app built before it has no such module,
// and importing the package there would close the app at launch.
const webViewAvailable = TurboModuleRegistry.get("RNCWebViewModule") != null;
const WebView: ComponentType<WebViewProps & { ref?: Ref<WebViewInstance> }> | null = webViewAvailable
  ? (require("react-native-webview") as typeof import("react-native-webview")).WebView
  : null;

export function ToolWebView({ url, reloadKey }: ToolWebViewProps) {
  const c = useThemeColors();
  const toast = useToast();
  const ref = useRef<WebViewInstance>(null);
  const canGoBack = useRef(false);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setLoading(true);
    setFailed(false);
  }, [url, reloadKey, attempt]);

  // Android's back button steps back inside the tool first, then leaves the screen.
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!canGoBack.current) return false;
      ref.current?.goBack();
      return true;
    });
    return () => subscription.remove();
  }, []);

  if (!WebView || !SITE_URL) {
    return (
      <View className="flex-1 bg-background">
        <WorkspaceMessage
          title="الأدوات غير متاحة في هذه النسخة"
          detail="هذه النسخة من التطبيق أقدم من مساحة الأدوات. ثبّت أحدث نسخة ثم افتحها من جديد."
        />
      </View>
    );
  }
  const site = SITE_URL;

  const onMessage = (event: WebViewMessageEvent) => {
    const message = parseBridgeMessage(event.nativeEvent.data);
    if (!message) return;
    if (message.type === "download-error") {
      toast.show({ message: "تعذّر تجهيز الملف" });
      return;
    }
    saveAndShare(message.name, message.mime, message.base64)
      .then((result) => {
        if (result === "unavailable") toast.show({ message: "حفظ الملفات غير متاح في هذه النسخة" });
      })
      .catch(() => toast.show({ message: "تعذّر حفظ الملف" }));
  };

  return (
    <View className="flex-1 bg-background">
      <WebView
        key={`${reloadKey}-${attempt}`}
        ref={ref}
        source={{ uri: url }}
        style={{ flex: 1, backgroundColor: c.background }}
        originWhitelist={["https://*", "about:*", "blob:*", "data:*"]}
        injectedJavaScriptBeforeContentLoaded={DOWNLOAD_BRIDGE}
        onMessage={onMessage}
        applicationNameForUserAgent="ArabicGameToolsApp"
        setSupportMultipleWindows={false}
        allowsBackForwardNavigationGestures
        onNavigationStateChange={(state) => {
          canGoBack.current = state.canGoBack;
        }}
        onShouldStartLoadWithRequest={(request) => {
          if (staysInWorkspace(site, request.url)) return true;
          // Anything outside the site opens in the phone's browser, never inside the workspace.
          if (/^(https?:|mailto:)/.test(request.url)) void Linking.openURL(request.url).catch(() => undefined);
          return false;
        }}
        onLoadEnd={() => setLoading(false)}
        onError={() => setFailed(true)}
        onHttpError={(event) => {
          if (event.nativeEvent.statusCode >= 500 && event.nativeEvent.url === url) setFailed(true);
        }}
      />
      {loading && !failed ? <WorkspaceSkeleton /> : null}
      {failed ? (
        <WorkspaceMessage
          title="تعذّر فتح الأداة"
          detail="الأدوات تحتاج اتصالاً بالإنترنت. تحقق من الاتصال ثم أعد المحاولة."
          onRetry={() => setAttempt((n) => n + 1)}
        />
      ) : null}
    </View>
  );
}
