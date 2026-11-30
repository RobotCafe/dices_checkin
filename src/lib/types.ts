export type PassKind = "dropin" | "punch" | "season" | "pwyc";

export interface PassTypeConfig {
  label: string; // also the text matched (case-insensitive substring) against the Zeffy rate name
  kind: PassKind;
  punches?: number; // punch cards only
  /** Price shown on the public calendar, in cents. */
  priceCents?: number;
}

export interface WeeklyRule {
  weekday: number; // 0 = Sunday
  start: string; // "HH:MM", BC time
  end: string;
}
export interface ExtraSession {
  date: string; // YYYY-MM-DD
  start: string;
  end: string;
  note?: string;
}
/** When a program runs. Weekly rules apply within the season, minus `skip`; `extra` always applies. */
export interface Schedule {
  weekly: WeeklyRule[];
  skip: string[];
  extra: ExtraSession[];
}

export interface Program {
  id: string;
  name: string;
  /** tracked = named people, passes, check-in/out. headcount = anonymous counts only (no names stored). */
  mode: "tracked" | "headcount";
  zeffyCampaignId: string | null;
  seasonStart: string; // YYYY-MM-DD
  seasonEnd: string;
  /** People younger than this don't use a punch. null = everyone uses one. */
  freeUnderAge: number | null;
  passTypes: PassTypeConfig[];
  /** Substrings that identify each Zeffy per-ticket question. Empty name = the buyer is the attendee. */
  questions: { name: string; birth: string; dietary: string };
  archived?: boolean;
  color?: string;
  /** Short name for calendar cells and narrow columns ("Arts and Rec"). */
  shortName?: string;
  schedule?: Schedule;
  location?: string;
  description?: string;
  /** Shown on the Today card ("Lead: Sam Taylor"). */
  leadName?: string;
  imageUrl?: string;
  imageAlt?: string;
  /** Public Zeffy campaign page (take payment, register). */
  zeffyUrl?: string;
  /** "Read more" page on dices.ca. */
  moreUrl?: string;
  publicListed?: boolean;
}

export interface Household {
  id: string;
  contactName: string;
  email: string;
  phone?: string | null;
  programIds: string[];
  mergedInto: string | null; // soft delete
}

export interface Person {
  id: string;
  name: string;
  birthDate: string; // YYYY-MM-DD or ""
  dietary?: string[];
  householdId: string;
  programIds: string[];
  mergedInto: string | null;
}

export interface Pass {
  id: string;
  programId: string;
  kind: PassKind;
  personId: string;
  householdId: string;
  zeffyPaymentId: string | null; // null when created by staff
  purchasedAt: string; // ISO
  validFrom: string; // YYYY-MM-DD, BC time, inclusive
  validThrough: string;
  punchesTotal: number | null;
  status: "active" | "void";
  /** Answers to the program's notes question ("Other notes") on this ticket, from Zeffy. */
  notes?: { question: string; answer: string }[];
  /** The caregiver checkbox on this ticket, from Zeffy. */
  guardianConfirmed?: boolean;
}

export interface Visit {
  id: string;
  programId: string;
  personId: string;
  passId: string | null; // null on staff override
  sessionDate: string; // YYYY-MM-DD, BC time
  checkInAt: string; // ISO
  checkInBy: string;
  checkOutAt?: string;
  checkOutBy?: string;
  checkOutAuto?: boolean;
  punchCost: number;
  /** Set when the person came back the same day: id of that day's first visit. Costs nothing, not a new attendance. */
  returnOf?: string;
  override?: { reason: string; resolvedBy?: string; resolvedAt?: string };
  voided?: boolean;
  voidedBy?: string;
  voidReason?: string;
}

/** Anonymous attendance for headcount programs (food bank, hampers, ...). Doc id = `${programId}_${sessionDate}`. */
export interface Headcount {
  id: string;
  programId: string;
  sessionDate: string;
  count: number;
  updatedAt: string;
  updatedBy: string;
}

export interface StaffMember {
  email: string;
  role: "admin" | "staff";
  /** Program leads: only these programs. Absent/null = all programs. Admins always see all. */
  programIds?: string[] | null;
  invitedBy?: string;
  name?: string;
  invitedAt?: string;
  lastInviteAt?: string;
}
