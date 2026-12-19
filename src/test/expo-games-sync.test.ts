import { describe, expect, it } from "vitest";
import { LIBRARY_CATEGORIES, LIBRARY_GAMES } from "@/lib/game-library";
import { CATEGORIES, GAMES } from "../../expo/lib/games";

describe("phone app game list", () => {
  it("offers the website categories that contain games", () => {
    expect(CATEGORIES).toEqual(LIBRARY_CATEGORIES.filter(category =>
      LIBRARY_GAMES.some(game => game.category === category),
    ));
  });
  it("offers the same games and tool pages as the website library", () => {
    const fromSite = LIBRARY_GAMES.map(g => ({
      id: g.id, title: g.title, subtitle: g.subtitle, description: g.description, category: g.category,
      platform: g.platform, toolPath: g.toolPath, toolLabel: g.toolLabel, extraTools: g.extraTools ?? [], colors: [...g.colors],
    }));
    expect(GAMES.map(g => ({ ...g, colors: [...g.colors] }))).toEqual(fromSite);
  });
});
