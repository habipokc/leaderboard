import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PlayerRow } from "./PlayerRow";
import type { LeaderboardRow } from "../lib/types";

afterEach(cleanup); // globals kapalı → otomatik cleanup yok, elle kaydet

const baseRow: LeaderboardRow = {
  rank: 7,
  playerId: "01HZX9ABCDEF01HZX9ABCDEF00",
  username: "Ada Lovelace",
  country: "TR",
  score: 1234567,
};

describe("PlayerRow", () => {
  it("renders username, rank badge and tr-TR formatted score", () => {
    render(<PlayerRow row={baseRow} />);
    expect(screen.getByText("Ada Lovelace")).toBeTruthy();
    expect(screen.getByText("7")).toBeTruthy(); // RankBadge
    expect(screen.getByText("1.234.567")).toBeTruthy(); // formatScore
  });

  it("shows the 'sen' badge only when the row is the current player", () => {
    render(<PlayerRow row={{ ...baseRow, isMe: true }} />);
    expect(screen.getByText("sen")).toBeTruthy();
  });

  it("does not show the 'sen' badge for other players", () => {
    render(<PlayerRow row={baseRow} />);
    expect(screen.queryByText("sen")).toBeNull();
  });

  it("calls onSelect with the row when clicked", () => {
    const onSelect = vi.fn();
    render(<PlayerRow row={baseRow} onSelect={onSelect} />);
    fireEvent.click(screen.getByRole("button"));
    expect(onSelect).toHaveBeenCalledWith(baseRow);
  });
});
