"use client";

import { useQuery } from "convex/react";
import { useEffect, useState } from "react";
import { api } from "@/convex/_generated/api";
import { useIsHydrated } from "@/components/marketing/useIsHydrated";
import { SignalBand } from "./SignalBand";

const HALF_HOUR = 30 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

function nextHalfHour() {
  return Math.ceil(Date.now() / HALF_HOUR) * HALF_HOUR;
}

/** Conversations started and leads captured over the last 7 days. */
export function ActivityBand() {
  const [end, setEnd] = useState(nextHalfHour);
  const isHydrated = useIsHydrated();
  const activity = useQuery(api.activity.getWeeklyActivity, { end });

  useEffect(() => {
    const timer = setInterval(() => setEnd(nextHalfHour()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const total = (counts: number[]) => counts.reduce((sum, n) => sum + n, 0);
  const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "short" });
  const labels = isHydrated
    ? [
        ...[7, 6, 5, 4, 3, 2, 1].map((ago) => weekday.format(end - ago * DAY)),
        "Now",
      ]
    : [];

  return (
    <SignalBand
      input={activity?.conversations}
      output={activity?.leads}
      labels={labels}
      summary={
        activity
          ? `Last 7 days: ${total(activity.conversations)} conversations started, ${total(activity.leads)} leads captured`
          : "Loading the last 7 days of activity"
      }
    />
  );
}
