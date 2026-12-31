import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import ButtonLink from "@/components/ui/ButtonLink";
import CustomerList, {
  type CustomerSummary,
} from "@/components/admin/CustomerList";
import { dogSizeLabels } from "@/lib/dog-size";
import { formatDateString } from "@/lib/format-date";
import { getZonedParts } from "@/lib/timezone";

export const metadata: Metadata = {
  title: "Customers",
  robots: { index: false, follow: false },
};

export default async function CustomersPage() {
  await requireAdmin();

  // Only the fields the page shows: this data is sent to the browser, so
  // things like password hashes must never be selected.
  const users = await prisma.user.findMany({
    where: { role: "CUSTOMER" },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      dogs: {
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          breed: true,
          age: true,
          size: true,
          hasLongDoubleCoat: true,
          notes: true,
        },
      },
      bookings: {
        where: { status: "COMPLETED" },
        orderBy: { scheduledAt: "desc" },
        take: 1,
        select: { scheduledAt: true },
      },
    },
  });

  const customers: CustomerSummary[] = users.map((user) => ({
    id: user.id,
    name: user.name,
    email: user.email,
    emailConfirmed: user.emailVerified !== null,
    lastGroom: user.bookings[0]
      ? formatDateString(getZonedParts(user.bookings[0].scheduledAt).date)
      : null,
    dogs: user.dogs.map((dog) => ({
      id: dog.id,
      name: dog.name,
      details: `${dog.breed} · ${dogSizeLabels[dog.size]} · ${dog.age} ${dog.age === 1 ? "year" : "years"} old`,
      hasLongDoubleCoat: dog.hasLongDoubleCoat,
      notes: dog.notes,
    })),
  }));

  return (
    <div className="bg-background px-6 py-20">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-4xl text-ink">Customers</h1>

          <ButtonLink href="/admin" variant="secondary">
            Back to Bookings
          </ButtonLink>
        </div>

        {customers.length === 0 ? (
          <p className="text-muted">No customers have signed up yet.</p>
        ) : (
          <CustomerList customers={customers} />
        )}
      </div>
    </div>
  );
}
