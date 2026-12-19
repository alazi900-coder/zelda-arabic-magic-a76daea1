import { LinearGradient } from "expo-linear-gradient";
import { Text, View } from "react-native";

import type { PhoneGame } from "@/lib/games";
import { fonts, hairline, radius } from "@/lib/theme";

interface GameCoverProps {
  game: PhoneGame;
  width: number;
  height: number;
  /** Shows the game's name on the label; small covers carry the platform alone. */
  titled?: boolean;
}

/** The game's cartridge label: its own two colours with the platform lettered across the top. */
export function GameCover({ game, width, height, titled = false }: GameCoverProps) {
  const platform = game.platform.split(" / ")[0] ?? game.platform;
  return (
    <View
      accessible={false}
      style={{ width, height, borderRadius: radius.control, overflow: "hidden", borderWidth: hairline, borderColor: "rgba(255,255,255,0.16)" }}
    >
      {/* The darker colour sits under the lettering, so white reads on every label. */}
      <LinearGradient
        colors={[game.colors[1], game.colors[0], game.colors[0]]}
        locations={[0, 0.62, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.35, y: 1 }}
        style={{ flex: 1, justifyContent: "space-between", padding: titled ? 12 : 6 }}
      >
        <Text
          numberOfLines={1}
          style={{ fontFamily: fonts.display, fontSize: titled ? 13 : 10, lineHeight: titled ? 20 : 16, letterSpacing: 1, color: "rgba(255,255,255,0.92)", textAlign: "left" }}
        >
          {platform.toUpperCase()}
        </Text>
        {titled ? (
          <Text numberOfLines={3} style={{ fontFamily: fonts.display, fontSize: 17, lineHeight: 24, color: "#ffffff", textAlign: "left" }}>
            {game.title}
          </Text>
        ) : null}
      </LinearGradient>
    </View>
  );
}
