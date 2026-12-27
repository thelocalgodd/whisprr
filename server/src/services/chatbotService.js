const AppError = require("../utils/AppError");
const { groqApiKey, groqModel } = require("../config/env");
const crisisResources = require("../config/crisisResources");
const { screenText } = require("./crisisService");

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const TIMEOUT_MS = 15 * 1000;
const MAX_TEXT_LENGTH = 2000;
const HISTORY_LENGTH = 10;

const { emergency, mentalHealth } = crisisResources.immediate;

const CRISIS_REPLY = `I am an automated program, so I cannot keep you safe. Please contact a person now. In Ghana, call the Mental Health Authority on ${mentalHealth} (toll-free, 24 hours), or ${emergency} for an emergency. If you can, stay with someone you trust.`;

const SYSTEM_PROMPT = `You are an automated listening chatbot in a student prototype for people in Ghana.
- Use kind, simple and non-judgmental language. Use at most 150 words.
- You are a program. Do not claim to be a person, a peer or a counsellor.
- Do not diagnose. Do not recommend medication.
- Do not ask for names, addresses, schools or phone numbers.
- If the user mentions suicide, self-harm, abuse or danger, tell them to call ${mentalHealth} (Mental Health Authority Ghana, toll-free, 24 hours) or ${emergency} (emergencies). Do not give any other phone number.
- Say that you cannot give emergency help.`;

const FIXED_REPLIES = [
  [/\b(sad|down|depressed)\b/i, "That sounds hard. What has been on your mind?"],
  [/\b(anxious|anxiety|worried|stress(ed)?)\b/i, "Worry can feel heavy. Slow breathing can help some people. What is worrying you?"],
  [/\bthank(s| you)?\b/i, "You are welcome."],
  [/\b(hello|hi|hey)\b/i, "Hello. How are you feeling today?"],
];
const DEFAULT_REPLY = `Thank you for sharing that. I only have fixed replies, so I may not understand you. To speak to a trained person in Ghana, call ${mentalHealth}.`;

const isAiEnabled = () => Boolean(groqApiKey);

const readText = (text) => {
  if (typeof text !== "string" || !text.trim()) {
    throw new AppError(400, "Message text is required");
  }
  if (text.length > MAX_TEXT_LENGTH) {
    throw new AppError(400, `Message too long (max ${MAX_TEXT_LENGTH} characters)`);
  }
  return text.trim();
};

const readHistory = (history) =>
  (Array.isArray(history) ? history : [])
    .filter(
      (item) =>
        ["user", "assistant"].includes(item?.role) &&
        typeof item.content === "string"
    )
    .slice(-HISTORY_LENGTH)
    .map(({ role, content }) => ({
      role,
      content: content.slice(0, MAX_TEXT_LENGTH),
    }));

const fixedReply = (text) =>
  FIXED_REPLIES.find(([pattern]) => pattern.test(text))?.[1] || DEFAULT_REPLY;

const askGroq = async (text, history) => {
  const response = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${groqApiKey}`,
    },
    body: JSON.stringify({
      model: groqModel,
      temperature: 0.7,
      max_tokens: 600,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        ...history,
        { role: "user", content: text },
      ],
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Groq returned status ${response.status}`);

  const reply = (await response.json()).choices?.[0]?.message?.content;
  if (!reply) throw new Error("Groq returned an empty reply");
  return reply;
};

/**
 * Chatbot messages are not stored. Crisis text gets a fixed reply and
 * never goes to Groq.
 */
const reply = async ({ io, user, message, history }) => {
  const text = readText(message);

  const crisis = await screenText({ text, io, user, source: "chatbot" });
  if (crisis) return { reply: CRISIS_REPLY, source: "crisis", crisis };

  if (isAiEnabled()) {
    try {
      return {
        reply: await askGroq(text, readHistory(history)),
        source: "ai",
        crisis: null,
      };
    } catch (error) {
      console.error("Chatbot AI call failed:", error.message);
    }
  }
  return { reply: fixedReply(text), source: "fixed", crisis: null };
};

module.exports = { reply, isAiEnabled };
