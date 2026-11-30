/**
 * The details asked for at registration (identity, contact, school or family). They travel with
 * the sign-up as account metadata and are written to the profile tables on first sign-in, because
 * no session exists yet when e-mail confirmation is required. The role comes only from the page
 * and is checked separately; nothing here can grant a role.
 */
export type SignupRole = "student" | "parent";

export type SignupProfile = {
  gender: "" | "male" | "female" | "other";
  dateOfBirth: string;
  phone: string;
  address: string;
  country: string;
  city: string;
  preferredLanguage: "fr" | "en" | "sw" | "ln";
  // student
  schoolName: string;
  classLevel: string;
  learningLanguage: "fr" | "en" | "sw" | "ln";
  subjectsInterest: string;
  weakSubjects: string;
  academicGoals: string;
  guardianName: string;
  guardianPhone: string;
  guardianEmail: string;
  // parent
  occupation: string;
  relationship: "parent" | "mother" | "father" | "guardian" | "other";
  numChildren: number;
};

const LANGUAGES = ["fr", "en", "sw", "ln"] as const;
const RELATIONSHIPS = ["parent", "mother", "father", "guardian", "other"] as const;
const GENDERS = ["", "male", "female", "other"] as const;

function text(value: unknown, max: number, required = false): string | null {
  if (value === undefined || value === null || value === "") return required ? null : "";
  if (typeof value !== "string" || /[\u0000-\u001f\u007f]/.test(value)) return null;
  const clean = value.trim().replace(/\s+/g, " ");
  if (clean.length > max) return null;
  if (required && clean.length === 0) return null;
  return clean;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T | null {
  if (value === undefined || value === null || value === "") return fallback;
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

export function parseSignupProfile(role: SignupRole, raw: unknown): SignupProfile | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;
  const student = role === "student";

  const phone = text(input.phone, 30, true);
  const city = text(input.city, 80, true);
  const address = text(input.address, 200);
  const country = text(input.country, 60);
  const schoolName = text(input.schoolName, 120, student);
  const classLevel = text(input.classLevel, 60, student);
  const subjectsInterest = text(input.subjectsInterest, 300);
  const weakSubjects = text(input.weakSubjects, 300);
  const academicGoals = text(input.academicGoals, 500);
  const guardianName = text(input.guardianName, 80);
  const guardianPhone = text(input.guardianPhone, 30);
  const guardianEmail = text(input.guardianEmail, 120);
  const occupation = text(input.occupation, 80);
  const gender = oneOf(input.gender, GENDERS, "");
  const preferredLanguage = oneOf(input.preferredLanguage, LANGUAGES, "fr");
  const learningLanguage = oneOf(input.learningLanguage, LANGUAGES, "fr");
  const relationship = oneOf(input.relationship, RELATIONSHIPS, "parent");

  let dateOfBirth = "";
  if (input.dateOfBirth !== undefined && input.dateOfBirth !== null && input.dateOfBirth !== "") {
    if (typeof input.dateOfBirth !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(input.dateOfBirth)) return null;
    const time = Date.parse(`${input.dateOfBirth}T00:00:00Z`);
    if (Number.isNaN(time) || time > Date.now() || time < Date.UTC(1900, 0, 1)) return null;
    dateOfBirth = input.dateOfBirth;
  }

  let numChildren = 1;
  if (input.numChildren !== undefined && input.numChildren !== null && input.numChildren !== "") {
    const n = Number(input.numChildren);
    if (!Number.isInteger(n) || n < 1 || n > 20) return null;
    numChildren = n;
  }

  if (guardianEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guardianEmail)) return null;

  const all = [phone, city, address, country, schoolName, classLevel, subjectsInterest, weakSubjects, academicGoals, guardianName, guardianPhone, guardianEmail, occupation, gender, preferredLanguage, learningLanguage, relationship];
  if (all.some((value) => value === null)) return null;

  return {
    gender: gender as SignupProfile["gender"],
    dateOfBirth,
    phone: phone as string,
    address: address as string,
    country: (country as string) || "RDC",
    city: city as string,
    preferredLanguage: preferredLanguage as SignupProfile["preferredLanguage"],
    schoolName: student ? (schoolName as string) : "",
    classLevel: student ? (classLevel as string) : "",
    learningLanguage: learningLanguage as SignupProfile["learningLanguage"],
    subjectsInterest: subjectsInterest as string,
    weakSubjects: weakSubjects as string,
    academicGoals: academicGoals as string,
    guardianName: guardianName as string,
    guardianPhone: guardianPhone as string,
    guardianEmail: guardianEmail as string,
    occupation: student ? "" : (occupation as string),
    relationship: relationship as SignupProfile["relationship"],
    numChildren,
  };
}

const list = (value: string) => value.split(",").map((item) => item.trim()).filter(Boolean);

/** Rows to write on first sign-in. Column names are those of the existing profile tables. */
export function signupProfileRows(role: SignupRole, profile: SignupProfile, fullName: string, userId: string) {
  const base = {
    full_name: fullName,
    gender: profile.gender || null,
    date_of_birth: profile.dateOfBirth || null,
    phone: profile.phone,
    address: profile.address || null,
    country: profile.country,
    city: profile.city,
    preferred_language: profile.preferredLanguage,
    onboarding_completed: true,
    onboarding_step: 99,
  };
  if (role === "student") {
    return {
      profile: base,
      student: {
        user_id: userId,
        school_name: profile.schoolName,
        class_level: profile.classLevel,
        learning_language: profile.learningLanguage,
        academic_goals: profile.academicGoals,
        subjects_of_interest: list(profile.subjectsInterest),
        weak_subjects: list(profile.weakSubjects),
        guardian_info: { name: profile.guardianName, phone: profile.guardianPhone, email: profile.guardianEmail },
      },
      parent: null,
    };
  }
  return {
    profile: base,
    student: null,
    parent: {
      user_id: userId,
      occupation: profile.occupation,
      relationship_to_child: profile.relationship,
      number_of_children: profile.numChildren,
      communication_language: profile.preferredLanguage,
    },
  };
}
