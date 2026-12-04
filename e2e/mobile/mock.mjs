// Fake session cookie and Supabase responses shared by the browser specs. Nothing leaves the machine.
const LONG = "Introduction à la multiplication des nombres décimaux et résolution de problèmes de la vie courante";
const NOW = new Date().toISOString();
const PAST = new Date(Date.now() - 3 * 86400000).toISOString();
const FUTURE = new Date(Date.now() + 3 * 86400000).toISOString();
const uid = "11111111-1111-4111-8111-111111111111";
export const FIXTURES = {
  profiles: [{ id: "p1", user_id: uid, full_name: "Élève Exemple Très Long Nom Complet", student_code: "48213", avatar_url: null, phone: "+243810000000", onboarding_completed: true, dyslexia_mode: false, created_at: NOW, date_of_birth: "2012-04-05", city: "Kinshasa", country: "RDC" }],
  courses: [1, 2, 3].map((n) => ({ id: `c${n}`, title: `${LONG} ${n}`, description: LONG.repeat(2), subject: "Mathématiques", level: "6ème primaire", is_premium: n === 2, is_published: true, teacher_id: uid, created_at: NOW, image_url: null, deadline: null })),
  course_enrollments: [1, 2].map((n) => ({ id: `e${n}`, user_id: uid, course_id: `c${n}`, created_at: NOW, status: "active", courses: { id: `c${n}`, title: `${LONG} ${n}`, subject: "Mathématiques", level: "6ème primaire" } })),
  results: [1, 2, 3].map((n) => ({ id: `r${n}`, user_id: uid, exercise_id: `x${n}`, is_correct: n !== 2, points_earned: n !== 2 ? 10 : 0, answer: "42", created_at: NOW, exercises: { question: `${LONG} ?` } })),
  notifications: [1, 2].map((n) => ({ id: `n${n}`, user_id: uid, type: "info", title: `${LONG}`, message: LONG.repeat(2), is_read: n === 2, created_at: NOW })),
  assignments: [
    { id: "a1", course_id: "c1", title: `${LONG} — devoir fermé`, description: LONG, due_date: PAST, allow_resubmit: true, allow_late_submission: false, created_at: NOW, courses: { title: LONG, subject: "Mathématiques", teacher_id: uid } },
    { id: "a2", course_id: "c2", title: `${LONG} — devoir en retard autorisé`, description: LONG, due_date: PAST, allow_resubmit: true, allow_late_submission: true, created_at: NOW, courses: { title: LONG, subject: "Mathématiques", teacher_id: uid } },
    { id: "a3", course_id: "c1", title: `${LONG} — devoir ouvert`, description: LONG, due_date: FUTURE, allow_resubmit: true, allow_late_submission: false, created_at: NOW, courses: { title: LONG, subject: "Mathématiques", teacher_id: uid } },
  ],
  homework_submissions: [{ id: "h1", assignment_id: "a3", user_id: uid, file_url: "x", file_name: "devoir-de-mathematiques-tres-long-nom-de-fichier.pdf", status: "pending", is_late: false, grade: null, created_at: NOW, assignments: { title: LONG, due_date: FUTURE, course_id: "c1", allow_resubmit: true, courses: { title: LONG, subject: "Math", teacher_id: uid } } }],
  profile_labels: [{ user_id: uid, full_name: "Élève Exemple" }],
  lesson_progress: [{ id: "lp1", user_id: uid, lesson_id: "l9", completed_at: NOW }],
  lessons: [{ id: "l9", title: "Les fractions décimales", course_id: "c1" }],
  reward_ledger: [{ id: "rl1", user_id: uid, kind: "game_xp", amount: 12, created_at: NOW }],
  badges: [{ id: "b1", name: "Premier pas", description: "Terminer un exercice", icon: "star" }],
  user_badges: [{ id: "ub1", user_id: uid, badge_id: "b1", earned_at: NOW, badges: { id: "b1", name: "Premier pas", description: "Terminer un exercice", icon: "star" } }],
  subscriptions: [{ id: "s1", user_id: uid, tier: "free", is_active: true, created_at: NOW }],
  parent_student: [{ student_id: uid, parent_id: uid, status: "active" }],
  children_info: [{ id: "ch1", parent_id: uid, full_name: "Enfant Exemple", class_level: "5ème", age: 10, created_at: NOW }],
  live_sessions: [{ id: "l1", course_id: "c1", teacher_id: uid, title: LONG, description: LONG, meeting_url: "https://example.com/meet", scheduled_at: NOW, duration_minutes: 60, status: "scheduled" }],
  platform_settings: [],
  forum_posts: [{ id: "f1", user_id: uid, title: LONG, content: LONG.repeat(3), created_at: NOW, profiles: { full_name: "Auteur" } }],
};

export function sessionCookie(role) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const exp = Math.floor(Date.now() / 1000) + 3600 * 24;
  const jwt = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: uid, role: "authenticated", exp, aud: "authenticated", email: `${role}@example.test` })}.sig`;
  const session = {
    access_token: jwt, refresh_token: "refresh", token_type: "bearer", expires_in: 86400, expires_at: exp,
    user: { id: uid, aud: "authenticated", role: "authenticated", email: `${role}@example.test`, app_metadata: {}, user_metadata: { full_name: "Élève Exemple Très Long Nom Complet" }, created_at: NOW },
  };
  return { name: "sb-example-auth-token", value: "base64-" + b64(session), domain: "localhost", path: "/" };
}

export async function mockSupabase(context, role) {
  await context.route(/example\.supabase\.co/, async (route) => {
    const url = new URL(route.request().url());
    const method = route.request().method();
    const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "content-type": "application/json" };
    if (method === "OPTIONS") return route.fulfill({ status: 204, headers: { ...headers, "access-control-allow-methods": "*" } });
    if (url.pathname.startsWith("/auth/v1/user")) return route.fulfill({ status: 200, headers, body: JSON.stringify({ id: uid, email: `${role}@example.test` }) });
    if (url.pathname.startsWith("/rest/v1/rpc/")) return route.fulfill({ status: 200, headers, body: "[]" });
    if (url.pathname.startsWith("/rest/v1/")) {
      const table = url.pathname.split("/")[3];
      let rows = table === "user_roles" ? [{ user_id: uid, role }] : (FIXTURES[table] ?? []);
      if (method !== "GET") return route.fulfill({ status: 201, headers, body: "[]" });
      const object = (route.request().headers()["accept"] ?? "").includes("vnd.pgrst.object");
      if (object) {
        if (!rows.length) return route.fulfill({ status: 406, headers, body: JSON.stringify({ code: "PGRST116", message: "0 rows", details: "", hint: "" }) });
        return route.fulfill({ status: 200, headers, body: JSON.stringify(rows[0]) });
      }
      return route.fulfill({ status: 200, headers: { ...headers, "content-range": `0-${Math.max(rows.length - 1, 0)}/${rows.length}` }, body: JSON.stringify(rows) });
    }
    return route.fulfill({ status: 200, headers, body: "{}" });
  });
}

