"use client";

import { useState } from "react";
import { inputClassName, labelClassName } from "@/components/ui/form-styles";

export interface CustomerSummary {
  id: string;
  name: string;
  email: string;
  emailConfirmed: boolean;
  // Already formatted; null until a groom has been marked completed.
  lastGroom: string | null;
  dogs: {
    id: string;
    name: string;
    // Breed, size and age on one line.
    details: string;
    hasLongDoubleCoat: boolean;
    notes: string | null;
  }[];
}

// Searching happens in the browser, so customers' names never appear in the
// page address or server logs.
export default function CustomerList({
  customers,
}: {
  customers: CustomerSummary[];
}) {
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();

  const matches = query
    ? customers.filter((customer) =>
        [
          customer.name,
          customer.email,
          ...customer.dogs.map((dog) => dog.name),
        ].some((value) => value.toLowerCase().includes(query))
      )
    : customers;

  return (
    <>
      <div className="mb-6">
        <label htmlFor="customer-search" className={labelClassName}>
          Search by owner, email or dog name
        </label>
        <input
          id="customer-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className={inputClassName}
        />
      </div>

      <p role="status" className="mb-4 text-sm text-muted">
        {matches.length} {matches.length === 1 ? "customer" : "customers"}
      </p>

      <ul className="space-y-4">
        {matches.map((customer) => (
          <li
            key={customer.id}
            className="rounded-3xl bg-surface p-6 shadow-soft [overflow-wrap:anywhere]"
          >
            <h2 className="text-xl text-ink">{customer.name}</h2>

            <p className="text-muted">
              <a
                href={`mailto:${customer.email}`}
                className="font-semibold text-brand hover:underline"
              >
                {customer.email}
              </a>
              {!customer.emailConfirmed && " (not confirmed yet)"}
            </p>

            <p className="mb-4 text-sm text-muted">
              {customer.lastGroom
                ? `Last groom: ${customer.lastGroom}`
                : "No completed grooms yet"}
            </p>

            {customer.dogs.length === 0 ? (
              <p className="text-sm text-muted">No dogs added yet.</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {customer.dogs.map((dog) => (
                  <li key={dog.id} className="rounded-2xl bg-surface-alt p-4">
                    <p className="font-semibold text-ink">{dog.name}</p>
                    <p className="text-sm text-muted">{dog.details}</p>

                    {dog.hasLongDoubleCoat && (
                      <p className="text-sm text-muted">
                        Long-haired, double-coated
                      </p>
                    )}

                    {dog.notes && (
                      <p className="mt-2 whitespace-pre-wrap text-sm text-ink">
                        {dog.notes}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
