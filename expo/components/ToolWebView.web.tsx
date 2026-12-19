import { useEffect, useState } from "react";
import { View } from "react-native";

import { useThemeColors } from "@/lib/theme";

import type { ToolWebViewProps } from "./ToolWebView";
import { WorkspaceSkeleton } from "./WorkspaceStates";

/** In a browser the tool page sits in a frame; the browser itself picks files and saves downloads. */
export function ToolWebView({ url, reloadKey }: ToolWebViewProps) {
  const c = useThemeColors();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
  }, [url, reloadKey]);

  return (
    <View className="flex-1 bg-background">
      <iframe
        key={reloadKey}
        src={url}
        title="مساحة الأدوات"
        onLoad={() => setLoading(false)}
        style={{ flex: 1, width: "100%", height: "100%", border: 0, backgroundColor: c.background }}
      />
      {loading ? <WorkspaceSkeleton /> : null}
    </View>
  );
}
