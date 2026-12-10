// Teachers' Library: quizzes shared with every teacher (Supabase table arena_shared).
import * as S from "./store.js";

async function api() {
  const cloud = await import("./cloud.js");
  const c = await cloud.client(); if (!c) return null;
  const s = await cloud.session(); if (!s) return null;
  return { c, user: s.user };
}
export const authorName = (user) => {
  const n = user?.user_metadata?.full_name || user?.user_metadata?.name || String(user?.email || "").split("@")[0].replace(/[._-]+/g, " ");
  return n.replace(/\b\w/g, (x) => x.toUpperCase()).slice(0, 40);
};
// Should this quiz be in the shared library? AI quizzes: yes unless the author unshared it.
export const wantsShare = (q) => q.shared === true || (q.source === "ai" && q.shared !== false);

export async function shareQuiz(quiz) {
  const a = await api(); if (!a) throw new Error("not_signed_in");
  const row = { id: quiz.id, author: authorName(a.user), title: quiz.title, level: quiz.level || "", age: quiz.age || "", topic: quiz.topic || "",
    qcount: S.countQuestions(quiz), source: quiz.source || "", data: quiz, updated_at: new Date().toISOString() };
  const { error } = await a.c.from("arena_shared").upsert(row);
  if (error) throw error;
}
export async function unshareQuiz(id) {
  const a = await api(); if (!a) throw new Error("not_signed_in");
  const { error } = await a.c.from("arena_shared").delete().eq("id", id);
  if (error) throw error;
}
export async function listShared() {
  const a = await api(); if (!a) return { items: [], me: null, signedIn: false };
  const { data, error } = await a.c.from("arena_shared").select("id,owner,author,title,level,age,topic,qcount,source,created_at,updated_at").order("updated_at", { ascending: false }).limit(500);
  if (error) throw error;
  return { items: data || [], me: a.user.id, signedIn: true };
}
export async function getShared(id) {
  const a = await api(); if (!a) return null;
  const { data } = await a.c.from("arena_shared").select("data,author").eq("id", id).single();
  return data ? { ...S.normalizeQuiz({ ...data.data, id }), author: data.author } : null;
}
