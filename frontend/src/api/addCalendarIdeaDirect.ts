import type { CalendarEvent } from "../types/calendar";

export type DirectCalendarIdeaData = {
  date: string;
  title: string;
  description?: string | null;
  platform: "BOOKTOK" | "DEVTOK";
  difficulty: 1 | 2 | 3;
};

export const addCalendarIdeaDirect = async (
  data: DirectCalendarIdeaData,
): Promise<CalendarEvent> => {
  const response = await fetch("/api/scheduled-posts", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    throw new Error("Failed to add calendar idea");
  }

  return response.json();
};
