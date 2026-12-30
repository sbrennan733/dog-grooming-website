import { z } from "zod";

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

const SLOT_STEP_MINUTES = 30;

function toMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function toTime(total: number): string {
  const hours = Math.floor(total / 60).toString().padStart(2, "0");
  const minutes = (total % 60).toString().padStart(2, "0");
  return `${hours}:${minutes}`;
}

// Every half hour from `from` up to, but not including, `to`.
function halfHours(from: number, to: number): string[] {
  const times: string[] = [];
  const first = Math.ceil(from / SLOT_STEP_MINUTES) * SLOT_STEP_MINUTES;
  for (let minutes = first; minutes < to; minutes += SLOT_STEP_MINUTES) {
    times.push(toTime(minutes));
  }
  return times;
}

// For one-off early or late days that fall outside the usual opening hours.
const WIDE_DAY_TIMES = halfHours(6 * 60, 22 * 60);

export interface DayHours {
  isClosed: boolean;
  startTime: string | null;
  endTime: string | null;
}

// The start times the admin is offered for a day: the half hours within that
// weekday's opening hours. With `showAll`, or on a day with no usable hours
// (closed or not set), a wide range is offered instead so she can still open
// a one-off time.
export function slotTimeOptions(
  hours: DayHours | undefined,
  showAll = false
): { times: string[]; followsOpeningHours: boolean } {
  const within =
    hours && !hours.isClosed && hours.startTime && hours.endTime
      ? halfHours(toMinutes(hours.startTime), toMinutes(hours.endTime))
      : [];

  if (within.length > 0 && !showAll) {
    return { times: within, followsOpeningHours: true };
  }

  // "HH:mm" strings sort correctly as text.
  return {
    times: [...new Set([...WIDE_DAY_TIMES, ...within])].sort(),
    followsOpeningHours: false,
  };
}

export const addSlotsSchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Please choose a date." }),
  times: z
    .array(z.string().regex(timePattern))
    .min(1, { error: "Choose at least one start time." })
    // No more than the number of half hours in a day.
    .max(48),
});

export type AddSlotsFormState =
  | {
      errors?: {
        date?: string[];
        times?: string[];
      };
      message?: string;
      // Sent back after an error so the form keeps what was entered.
      values?: { date: string; times: string[] };
    }
  | undefined;
