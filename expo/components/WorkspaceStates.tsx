import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";

/** The shape of a tool page while it loads. */
export function WorkspaceSkeleton() {
  return (
    <View accessibilityLabel="جارٍ فتح الأداة" className="absolute inset-0 gap-inset bg-background p-margin" style={{ direction: "rtl" }}>
      <View className="h-[28px] w-2/3 rounded-control bg-muted" />
      <View className="h-[16px] w-full rounded-control bg-muted" />
      <View className="h-[16px] w-5/6 rounded-control bg-muted" />
      <View className="mt-inset h-[120px] rounded-card bg-muted" />
      <View className="h-[52px] rounded-control bg-muted" />
      <View className="h-[52px] rounded-control bg-muted" />
    </View>
  );
}

export function WorkspaceMessage({ title, detail, onRetry }: { title: string; detail: string; onRetry?: () => void }) {
  return (
    <View className="absolute inset-0 items-center justify-center gap-stack bg-background p-margin">
      <Text variant="subtitle" className="text-center leading-8">
        {title}
      </Text>
      <Text variant="caption" className="text-center text-[15px] leading-6">
        {detail}
      </Text>
      {onRetry ? (
        <Button className="mt-item min-w-[160px]" onPress={onRetry}>
          إعادة المحاولة
        </Button>
      ) : null}
    </View>
  );
}
