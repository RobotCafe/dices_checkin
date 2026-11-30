// The data every screen works from. The demo fills it in memory; the live app will fill it from Firestore.
import type { Headcount, Household, Pass, Person, Program, StaffMember, Visit } from "@/lib/types";

export interface Review {
  id: string;
  date: string; // YYYY-MM-DD
  title: string; // "Payment · Punch card"
  reason: string;
  resolved?: boolean;
}

export interface InviteTemplate {
  subject: string;
  body: string; // placeholders: {name} {programs} {link} {email} {inviter}
}

export interface Store {
  programs: Program[];
  households: Household[];
  people: Person[];
  passes: Pass[];
  visits: Visit[];
  headcounts: Headcount[];
  staff: (StaffMember & { name: string })[];
  reviews: Review[];
  inviteTemplate: InviteTemplate;
}

export interface Me {
  name: string;
  email: string;
  role: "admin" | "staff";
  /** null = every program */
  programIds: string[] | null;
}

export const PASS_LABEL: Record<Pass["kind"], string> = {
  season: "Year Supporter",
  punch: "Punch card",
  dropin: "Drop-in",
  pwyc: "Pay what you can",
};
