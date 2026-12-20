import { Stack, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useMemo, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GameCover } from "@/components/GameCover";
import { EmptyState, HeaderActions } from "@/components/native";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { CATEGORIES, filterGames, type PhoneGame } from "@/lib/games";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useRecentGames } from "@/lib/recent";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

export default function LibraryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const recent = useRecentGames();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const games = useMemo(() => filterGames(query, category), [query, category]);

  const openGame = (game: PhoneGame) => router.push({ pathname: "/game/[id]", params: { id: game.id } });
  const openPage = (path: string, title: string) => router.push({ pathname: "/workspace", params: { path, title } });

  const header = (
    <View className="gap-inset pb-stack">
      {recent.length > 0 && !query && !category ? (
        <View className="gap-item">
          <Text variant="subtitle" className="px-margin leading-8">
            تابع من حيث توقفت
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.margin, gap: space.item }}>
            {recent.map((game) => (
              <Pressable
                key={game.id}
                accessibilityRole="button"
                accessibilityLabel={`${game.title}، ${game.toolLabel}`}
                onPress={() => openGame(game)}
                className="active:opacity-80"
              >
                <GameCover game={game} width={148} height={184} titled />
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}
      <View className="px-margin">
        <Input
          value={query}
          onChangeText={setQuery}
          placeholder="ابحث عن لعبة أو منصة"
          accessibilityLabel="ابحث عن لعبة"
          returnKeyType="search"
          autoCorrect={false}
          className="font-body text-[17px]"
          style={{ textAlign: "right" }}
        />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.margin, gap: space.stack }}>
        {[null, ...CATEGORIES].map((name) => {
          const selected = category === name;
          return (
            <Pressable
              key={name ?? "all"}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => {
                tick();
                setCategory(name);
              }}
              className={cn("min-h-[44px] items-center justify-center rounded-control px-4 active:opacity-80", selected ? "bg-primary" : "bg-secondary")}
            >
              <Text className={cn("text-[15px] leading-6", selected ? "font-body-bold text-primary-foreground" : "font-body-medium text-foreground")}>
                {name ?? "الكل"}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1, direction: "rtl" }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Stack.Screen options={{ title: "مكتبة الألعاب" }} />
      <HeaderActions
        actions={[
          { icon: "square.and.pencil", label: "محرر الترجمة", onPress: () => openPage("/editor", "محرر الترجمة") },
          { icon: "person.circle", label: "الحساب", onPress: () => openPage("/account", "الحساب") },
        ]}
      />
      <FlatList
        data={games}
        keyExtractor={(game) => game.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ ...readable, paddingTop: space.stack, paddingBottom: insets.bottom + space.group }}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <View className="pt-pause">
            <EmptyState
              title="لا توجد لعبة بهذا الاسم"
              action={{
                label: "عرض كل الألعاب",
                onPress: () => {
                  setQuery("");
                  setCategory(null);
                },
              }}
            />
          </View>
        }
        ItemSeparatorComponent={Separator}
        ListFooterComponent={
          <View className="items-center pt-group">
            <Pressable
              accessibilityRole="link"
              onPress={() => router.push("/privacy")}
              className="min-h-[44px] justify-center px-4 active:opacity-80"
            >
              <Text className="font-body-medium text-[15px] leading-6 text-primary">سياسة الخصوصية</Text>
            </Pressable>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.title}، ${item.subtitle}`}
            onPress={() => openGame(item)}
            className="min-h-[88px] flex-row items-center gap-inset px-margin py-stack active:bg-secondary"
          >
            <GameCover game={item} width={56} height={72} />
            <View className="flex-1 gap-inline">
              <Text className="font-display text-[17px] leading-7" style={{ textAlign: "left" }}>
                {item.title}
              </Text>
              <Text variant="caption" className="text-[15px] leading-6">
                {item.subtitle}
              </Text>
            </View>
            <SymbolView {...symbolProps("chevron.left")} size={20} tintColor={c.mutedForeground} />
          </Pressable>
        )}
      />
    </KeyboardAvoidingView>
  );
}

function Separator() {
  // Starts at the text edge, past the cover, and runs to the trailing margin.
  return <View className="h-hairline bg-border" style={{ marginStart: space.margin + 56 + space.inset, marginEnd: space.margin }} />;
}
