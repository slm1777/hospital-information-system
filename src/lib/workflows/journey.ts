import type { Step } from "./machine";

export type JourneyEvent = {
  toStatus: string;
  at: Date;
  userName: string;
};

export type JourneyNode = {
  id: string;
  label: string;
  state: "done" | "current" | "upcoming" | "skipped";
  at: Date | null;
  who: string;
};

export function buildJourney(steps: readonly Step[], events: JourneyEvent[], skip: readonly string[] = [], stopped = false) {
  const byStep = new Map(events.map((event) => [event.toStatus, event]));
  const skipped = new Set(skip);
  let currentSet = false;
  const nodes: JourneyNode[] = steps.map((step) => {
    const event = byStep.get(step.id);
    if (event) {
      return { id: step.id, label: step.label, state: "done" as const, at: event.at, who: event.userName };
    }
    if (skipped.has(step.id)) {
      return { id: step.id, label: step.label, state: "skipped" as const, at: null, who: "" };
    }
    if (!stopped && !currentSet) {
      currentSet = true;
      return { id: step.id, label: step.label, state: "current" as const, at: null, who: "" };
    }
    return { id: step.id, label: step.label, state: "upcoming" as const, at: null, who: "" };
  });
  return nodes;
}
