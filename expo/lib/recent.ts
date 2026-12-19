import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import { findGame, type PhoneGame } from "./games";

const KEY = "recent-games";
const LIMIT = 6;

async function readIds(): Promise<string[]> {
  try {
    const parsed: unknown = JSON.parse((await AsyncStorage.getItem(KEY)) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/** Moves a game to the front of the recently opened ones. */
export async function rememberGame(id: string): Promise<void> {
  const ids = [id, ...(await readIds()).filter((other) => other !== id)].slice(0, LIMIT);
  await AsyncStorage.setItem(KEY, JSON.stringify(ids)).catch(() => undefined);
}

/** Games whose tools were opened on this phone, newest first; read again whenever the screen is shown. */
export function useRecentGames(): PhoneGame[] {
  const [games, setGames] = useState<PhoneGame[]>([]);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      void readIds().then((ids) => {
        if (active) setGames(ids.map(findGame).filter((game): game is PhoneGame => game !== undefined));
      });
      return () => {
        active = false;
      };
    }, []),
  );
  return games;
}
