import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  createPrompter,
  describeDatabaseUrl,
  extractDatabaseUrl,
} from "./prompt";

// Lists customer accounts and permanently deletes the ones you pick, along
// with their dogs, bookings, signed consent forms, reviews and any messages
// they sent through the contact form. Used to clear out test accounts.
//
// Two ways to run it:
//
// 1. Guided, for the live (hosted) database. It asks for the database
//    address, hiding what you type:
//
//      npm run delete-customers:live
//
// 2. Against whichever database DATABASE_URL points at (your local one):
//
//      npm run delete-customers
//
// Admin accounts are never listed or deleted. Customers with payment records
// are skipped, because those may have to be kept for accounting.

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const prompter = createPrompter();
const ask = prompter.ask;

function createClient(): PrismaClient {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

async function chooseAndDelete(prisma: PrismaClient): Promise<void> {
  const customers = await prisma.user.findMany({
    where: { role: "CUSTOMER" },
    select: {
      id: true,
      name: true,
      email: true,
      createdAt: true,
      _count: { select: { dogs: true, bookings: true, reviews: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  const adminCount = await prisma.user.count({ where: { role: "ADMIN" } });

  if (customers.length === 0) {
    console.log("\nThere are no customer accounts. Nothing to delete.");
    return;
  }

  console.log(`\n${customers.length} customer account(s):\n`);
  customers.forEach((customer, index) => {
    console.log(
      `${String(index + 1).padStart(3)}. ${customer.name} <${customer.email}>`
    );
    console.log(
      `       created ${formatDate(customer.createdAt)}, ${customer._count.dogs} dog(s), ${customer._count.bookings} booking(s), ${customer._count.reviews} review(s)`
    );
  });
  console.log(
    `\n(${adminCount} admin account(s) are never shown or deleted.)\n`
  );

  const answer = await ask(
    "Type the numbers to delete, separated by commas (e.g. 1,3), or press Enter to cancel: "
  );
  if (!answer) {
    fail("Cancelled. Nothing was deleted.");
  }

  const picked = new Set<number>();
  for (const part of answer.split(",")) {
    const number = Number(part.trim());
    if (!Number.isInteger(number) || number < 1 || number > customers.length) {
      fail(`"${part.trim()}" isn't one of the numbers above. Nothing was deleted.`);
    }
    picked.add(number);
  }

  const chosen = [...picked].map((number) => customers[number - 1]);

  // Payment records may have to be kept, so those customers are never removed.
  const deletable: typeof chosen = [];
  for (const customer of chosen) {
    const payments = await prisma.payment.count({
      where: { booking: { userId: customer.id } },
    });
    if (payments > 0) {
      console.log(
        `\nSkipping ${customer.email}: they have payment records, which may need to be kept.`
      );
    } else {
      deletable.push(customer);
    }
  }

  if (deletable.length === 0) {
    fail("\nNothing left to delete.");
  }

  console.log("\nThese will be deleted for good (this can't be undone):\n");
  for (const customer of deletable) {
    console.log(`  - ${customer.name} <${customer.email}>`);
  }

  const confirm = await ask(
    `\nType delete to permanently remove ${deletable.length} account(s): `
  );
  if (confirm !== "delete") {
    fail("Cancelled. Nothing was deleted.");
  }

  for (const customer of deletable) {
    // Bookings go first (their consent records and reviews are removed with
    // them), then the dogs they reference, then the messages sent from this
    // address, then the account itself.
    await prisma.$transaction([
      prisma.booking.deleteMany({ where: { userId: customer.id } }),
      prisma.dog.deleteMany({ where: { ownerId: customer.id } }),
      prisma.contactMessage.deleteMany({ where: { email: customer.email } }),
      prisma.user.delete({ where: { id: customer.id, role: "CUSTOMER" } }),
    ]);
    console.log(`Deleted ${customer.email}`);
  }

  console.log(
    `\nDone. ${deletable.length} account(s) deleted, and those email addresses can be used to register again.`
  );
}

async function guided(): Promise<void> {
  console.log("Delete customer accounts from the live database.\n");
  console.log(
    "In Neon, open the project's Connect panel, turn off connection pooling,"
  );
  console.log("and copy the connection string. Paste it below (it stays hidden).\n");

  const pasted = await ask("Database address: ", true);
  const databaseUrl = extractDatabaseUrl(pasted);

  if (!databaseUrl) {
    fail(
      "That doesn't look like a database address. It should start with postgresql://"
    );
  }

  const details = describeDatabaseUrl(databaseUrl);
  if (!details) {
    fail(
      "The address is missing the user or password. Tick 'Show password' in Neon before copying."
    );
  }

  console.log(
    `\nConnecting to ${details.host} as ${details.user} (database ${details.database}).`
  );

  process.env.DATABASE_URL = databaseUrl;
  const prisma = createClient();

  try {
    await chooseAndDelete(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

async function local(): Promise<void> {
  const prisma = createClient();

  try {
    await chooseAndDelete(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

function explain(error: unknown): string | undefined {
  const code = (error as { code?: string })?.code;

  if (code === "P1000") {
    return "The database rejected the user name or password. In Neon, copy the WHOLE connection string again (tick 'Show password' first) and paste it here.";
  }
  if (
    code === "P1001" ||
    code === "P1002" ||
    code === "ECONNREFUSED" ||
    code === "ENOTFOUND"
  ) {
    return "Couldn't reach the database. Check the address, and that you copied the full string from Neon.";
  }
  return undefined;
}

const run = process.argv.includes("--live") ? guided : local;

run()
  .catch((error) => {
    const friendly = explain(error);
    if (friendly) {
      console.error(`\n${friendly}`);
    } else {
      console.error(error);
    }
    process.exitCode = 1;
  })
  .finally(() => {
    prompter.close();
  });
