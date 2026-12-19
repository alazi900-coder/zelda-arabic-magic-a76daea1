import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ToolWebView } from "@/components/ToolWebView";
import { EmptyState, HeaderActions } from "@/components/native";
import { toolUrl } from "@/lib/site";

export default function WorkspaceScreen() {
  const { path, title } = useLocalSearchParams<{ path: string; title?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [reloadKey, setReloadKey] = useState(0);
  const url = toolUrl(path);

  if (!url) {
    return (
      <View className="flex-1 bg-background">
        <Stack.Screen options={{ title: "أداة غير معروفة" }} />
        <EmptyState title="هذه الأداة غير موجودة" action={{ label: "العودة إلى المكتبة", onPress: () => router.replace("/") }} />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-background" style={{ paddingBottom: insets.bottom }}>
      <Stack.Screen options={{ title: title || "مساحة الأدوات" }} />
      <HeaderActions actions={[{ icon: "arrow.clockwise", label: "إعادة تحميل الأداة", onPress: () => setReloadKey((n) => n + 1) }]} />
      <ToolWebView url={url} reloadKey={reloadKey} />
    </View>
  );
}
