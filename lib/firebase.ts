"use client";

import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User
} from "firebase/auth";
import {
  collection,
  doc,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  type Firestore
} from "firebase/firestore";
import type { Match, Prediction, UserStats } from "@/lib/types";
import { seedUsers } from "@/lib/demo-data";
import { levelFromXp } from "@/lib/game-engine";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID
};

export const firebaseReady = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

let app: FirebaseApp | undefined;
let db: Firestore | undefined;

if (firebaseReady && typeof window !== "undefined") {
  app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  db = getFirestore(app);
}

export function getFirebaseAuth() {
  if (!app) return undefined;
  return getAuth(app);
}

export function getDb() {
  return db;
}

export function createUserStats(user: Pick<User, "uid" | "displayName" | "photoURL">): UserStats {
  return {
    uid: user.uid,
    displayName: user.displayName ?? "FanBattler",
    photoURL: user.photoURL ?? undefined,
    xp: 0,
    level: 1,
    streak: 0,
    bestStreak: 0,
    predictions: 0,
    correctWinners: 0,
    perfectScores: 0,
    comebackHits: 0,
    badges: [],
    lastActive: Date.now(),
    movement: 0,
    history: ["Joined FanBattle AI"]
  };
}

export async function signInWithGoogle() {
  const auth = getFirebaseAuth();
  if (!auth) return demoSignIn();
  const result = await signInWithPopup(auth, new GoogleAuthProvider());
  const stats = createUserStats(result.user);
  await upsertUser(stats, false);
  return stats;
}

export async function logout() {
  const auth = getFirebaseAuth();
  if (auth) await signOut(auth);
  localStorage.removeItem("fanbattle-user");
  window.dispatchEvent(new Event("fanbattle-storage"));
}

export function watchAuth(callback: (user: UserStats | null) => void) {
  const auth = getFirebaseAuth();
  if (!auth) {
    const local = readLocal<UserStats | null>("fanbattle-user", null);
    callback(local);
    const listener = () => callback(readLocal<UserStats | null>("fanbattle-user", null));
    window.addEventListener("fanbattle-storage", listener);
    return () => window.removeEventListener("fanbattle-storage", listener);
  }
  return onAuthStateChanged(auth, async (user) => {
    if (!user) {
      callback(null);
      return;
    }
    const stats = createUserStats(user);
    await upsertUser(stats, false);
    callback(stats);
  });
}

export async function upsertUser(user: UserStats, overwrite = true) {
  const database = getDb();
  const next = { ...user, level: levelFromXp(user.xp), lastActive: Date.now() };
  if (!database) {
    localStorage.setItem("fanbattle-user", JSON.stringify(next));
    const users = readLocal<UserStats[]>("fanbattle-users", seedUsers);
    const merged = overwrite
      ? [next, ...users.filter((item) => item.uid !== next.uid)]
      : users.some((item) => item.uid === next.uid)
        ? users
        : [next, ...users];
    localStorage.setItem("fanbattle-users", JSON.stringify(merged));
    window.dispatchEvent(new Event("fanbattle-storage"));
    return;
  }
  await setDoc(doc(database, "users", next.uid), next, { merge: true });
}

export async function saveMatches(matches: Match[]) {
  const database = getDb();
  if (!database) {
    localStorage.setItem("fanbattle-matches", JSON.stringify(matches));
    window.dispatchEvent(new Event("fanbattle-storage"));
    return;
  }
  await Promise.all(matches.map((match) => setDoc(doc(database, "matches", match.id), match, { merge: true })));
}

export async function savePrediction(prediction: Prediction) {
  const database = getDb();
  if (!database) {
    const predictions = readLocal<Prediction[]>("fanbattle-predictions", []);
    localStorage.setItem("fanbattle-predictions", JSON.stringify([prediction, ...predictions.filter((item) => item.id !== prediction.id)]));
    window.dispatchEvent(new Event("fanbattle-storage"));
    return;
  }
  await setDoc(doc(database, "predictions", prediction.id), prediction, { merge: true });
}

export function watchCollection<T>(name: "matches" | "users" | "predictions", callback: (items: T[]) => void) {
  const database = getDb();
  if (!database) {
    const key = `fanbattle-${name}`;
    callback(readLocal<T[]>(key, name === "users" ? (seedUsers as T[]) : []));
    const listener = () => callback(readLocal<T[]>(key, name === "users" ? (seedUsers as T[]) : []));
    window.addEventListener("fanbattle-storage", listener);
    return () => window.removeEventListener("fanbattle-storage", listener);
  }
  const ref = name === "users" ? query(collection(database, name), orderBy("xp", "desc")) : collection(database, name);
  return onSnapshot(ref, (snapshot) => callback(snapshot.docs.map((item) => item.data() as T)));
}

function demoSignIn() {
  const stats: UserStats = {
    ...createUserStats({
      uid: "demo-player",
      displayName: "Demo Captain",
      photoURL: null
    }),
    xp: 160,
    level: 1,
    streak: 1,
    history: ["Demo session ready"]
  };
  localStorage.setItem("fanbattle-user", JSON.stringify(stats));
  const users = readLocal<UserStats[]>("fanbattle-users", seedUsers);
  localStorage.setItem("fanbattle-users", JSON.stringify([stats, ...users.filter((item) => item.uid !== stats.uid)]));
  window.dispatchEvent(new Event("fanbattle-storage"));
  return stats;
}

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
