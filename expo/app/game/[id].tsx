import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GameCover } from "@/components/GameCover";
import { EmptyState } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { findGame } from "@/lib/games";
import { impact } from "@/lib/haptics";
import { READABLE_WIDTH } from "@/lib/layout";
import { rememberGame } from "@/lib/recent";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";

export default function GameScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const { width } = useWindowDimensions();
  const game = findGame(id);

  if (!game) {
    return (
      <View className="flex-1 bg-background">
        <Stack.Screen options={{ title: "لعبة غير معروفة" }} />
        <EmptyState title="هذه اللعبة ليست في المكتبة" action={{ label: "العودة إلى المكتبة", onPress: () => router.replace("/") }} />
      </View>
    );
  }

  const open = (path: string, title: string) => {
    impact();
    void rememberGame(game.id);
    router.push({ pathname: "/workspace", params: { path, title } });
  };
  const column = Math.min(width, READABLE_WIDTH) - space.margin * 2;

  return (
    <ScrollView
      style={{ flex: 1, direction: "rtl" }}
      contentContainerStyle={{ alignItems: "center", paddingTop: space.stack, paddingBottom: insets.bottom + space.group }}
    >
      <Stack.Screen options={{ title: game.subtitle }} />
      <View style={{ width: column }} className="gap-inset">
        <GameCover game={game} width={column} height={176} titled />
        <Text className="text-[17px] leading-7 text-muted-foreground">{game.description}</Text>
        <Button className="min-h-[52px]" onPress={() => open(game.toolPath, game.toolLabel)}>
          {game.toolLabel}
        </Button>
      </View>
      {game.extraTools.length > 0 ? (
        <View style={{ width: column }} className="mt-group">
          <Text variant="subtitle" className="pb-item leading-8">
            أدوات أخرى لهذه اللعبة
          </Text>
          {game.extraTools.map((tool, index) => (
            <View key={tool.path}>
              {index > 0 ? <View className="h-hairline bg-border" /> : null}
              <Pressable
                accessibilityRole="button"
                onPress={() => open(tool.path, tool.label)}
                className="min-h-[56px] flex-row items-center gap-item active:bg-secondary"
              >
                <Text className="flex-1 font-body-medium text-[17px] leading-7">{tool.label}</Text>
                <SymbolView {...symbolProps("chevron.left")} size={20} tintColor={c.mutedForeground} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}
