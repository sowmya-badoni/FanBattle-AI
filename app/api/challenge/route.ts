import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import type { AIChallenge, UserStats } from "@/lib/types";

export async function POST(request: Request) {
  const stats = (await request.json()) as UserStats;
  const fallback = buildFallback(stats);

  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json(fallback);
  }

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model: "gemini-2.0-flash",
      contents: `Create one concise gamified sports prediction challenge as JSON only.
User stats: ${JSON.stringify({
        xp: stats.xp,
        level: stats.level,
        streak: stats.streak,
        predictions: stats.predictions,
        accuracy: stats.predictions ? stats.correctWinners / stats.predictions : 0,
        badges: stats.badges,
        history: stats.history
      })}
Schema: {"title":"string","description":"string","rewardXp":number,"focus":"accuracy|streak|underdog|activity"}`
    });
    const text = response.text?.replace(/```json|```/g, "").trim();
    const challenge = text ? (JSON.parse(text) as AIChallenge) : fallback;
    return NextResponse.json(challenge);
  } catch {
    return NextResponse.json(fallback);
  }
}

function buildFallback(stats: UserStats): AIChallenge {
  if (stats.streak >= 2) {
    return {
      title: "Protect the Flame",
      description: "Predict the next match winner correctly to extend your active streak.",
      rewardXp: 90,
      focus: "streak"
    };
  }
  if (stats.predictions > 4 && stats.correctWinners / Math.max(stats.predictions, 1) < 0.5) {
    return {
      title: "Reset the Radar",
      description: "Make two conservative winner picks from higher-power teams today.",
      rewardXp: 70,
      focus: "accuracy"
    };
  }
  return {
    title: "Underdog Signal",
    description: "Find one lower-rated team with momentum and back them before kickoff.",
    rewardXp: 100,
    focus: "underdog"
  };
}
