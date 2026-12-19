import { describe, expect, it } from "vitest";
import { LIBRARY_GAMES } from "@/lib/game-library";
import { GAMES } from "../../expo/lib/games";

describe("phone app game list", () => {
  it("offers the same games and tool pages as the website library", () => {
    const fromSite = LIBRARY_GAMES.map(g => ({
      id: g.id, title: g.title, subtitle: g.subtitle, description: g.description, category: g.category,
      platform: g.platform, toolPath: g.toolPath, toolLabel: g.toolLabel, extraTools: g.extraTools ?? [], colors: [...g.colors],
    }));
    expect(GAMES.map(g => ({ ...g, colors: [...g.colors] }))).toEqual(fromSite);
  });
});
