import { db } from "@/lib/db";
import { todayKey } from "@/lib/dates";
import { PeopleBoard } from "@/components/people/people-board";

export const metadata = { title: "People" };

export default async function PeoplePage() {
  const people = await db.person.findMany({ orderBy: { name: "asc" } });
  return (
    <PeopleBoard
      today={todayKey()}
      people={people.map((p) => ({
        id: p.id,
        name: p.name,
        relation: p.relation,
        birthDay: p.birthDay,
        birthMonth: p.birthMonth,
        birthYear: p.birthYear,
        contactEvery: p.contactEvery,
        lastContact: p.lastContact,
        notes: p.notes,
      }))}
    />
  );
}
