"use client";

import { useActionState, useState } from "react";
import Button from "@/components/ui/Button";
import FormField from "@/components/ui/FormField";
import { addAvailableSlots } from "@/app/admin/availability/actions";
import { slotTimeOptions, type DayHours } from "@/lib/validations/availability";

interface AddSlotsFormProps {
  minDate: string;
  // Opening hours indexed by JavaScript weekday number (0 is Sunday).
  hoursByWeekday: (DayHours | undefined)[];
}

export default function AddSlotsForm({
  minDate,
  hoursByWeekday,
}: AddSlotsFormProps) {
  const [state, formAction, pending] = useActionState(
    addAvailableSlots,
    undefined
  );
  const [date, setDate] = useState("");
  const [showAll, setShowAll] = useState(false);

  // The date is a plain calendar date, so read its weekday in UTC.
  const weekday = date ? new Date(`${date}T00:00:00Z`).getUTCDay() : NaN;
  const hours = Number.isNaN(weekday) ? undefined : hoursByWeekday[weekday];
  const { times, followsOpeningHours } = slotTimeOptions(hours, showAll);
  const hasHours = slotTimeOptions(hours).followsOpeningHours;

  return (
    <form action={formAction} className="space-y-5">
      <FormField
        label="Date"
        name="date"
        type="date"
        min={minDate}
        required
        value={date}
        onChange={(event) => setDate(event.target.value)}
        errors={state?.errors?.date}
      />

      <fieldset aria-describedby={state?.errors?.times ? "times-error" : undefined}>
        <legend className="mb-1.5 block font-semibold text-ink">
          Start times to open
        </legend>

        <p className="mb-3 text-sm text-muted">
          Each grooming appointment holds about three hours, so only open
          start times that are far enough apart.
        </p>

        {!date && (
          <p className="text-sm font-semibold text-ink">
            Choose a date to see its times.
          </p>
        )}

        {date && (
          <p role="status" className="mb-3 text-sm text-muted">
            {followsOpeningHours
              ? `Showing your opening hours for this day, ${hours?.startTime} to ${hours?.endTime}.`
              : hasHours
                ? "Showing all times, including outside your opening hours."
                : "You're not usually open this day, so all times are shown."}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {(date ? times : []).map((time) => (
            <label
              key={time}
              className="cursor-pointer rounded-full border-2 border-line-input bg-surface px-4 py-1.5 text-sm font-semibold text-ink has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-on-brand has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand"
            >
              <input
                type="checkbox"
                name="times"
                value={time}
                defaultChecked={state?.values?.times.includes(time)}
                className="sr-only"
              />
              {time}
            </label>
          ))}
        </div>

        {hasHours && (
          <button
            type="button"
            onClick={() => setShowAll((current) => !current)}
            className="mt-3 text-sm font-bold text-brand hover:underline"
          >
            {showAll
              ? "Show only opening hours"
              : "Show earlier and later times"}
          </button>
        )}

        {state?.errors?.times?.map((error) => (
          <p
            key={error}
            id="times-error"
            role="alert"
            className="mt-2 text-sm text-danger"
          >
            {error}
          </p>
        ))}
      </fieldset>

      {state?.message && (
        <p role="status" className="text-sm text-muted">
          {state.message}
        </p>
      )}

      <Button type="submit" disabled={pending}>
        {pending ? "Saving..." : "Open These Times"}
      </Button>
    </form>
  );
}
