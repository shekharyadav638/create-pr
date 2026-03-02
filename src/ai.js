const axios = require("axios");

const OPENAI_URL = "https://api.openai.com/v1/chat/completions";

// Cap the diff sent to the AI to stay within token limits
const MAX_DIFF_LENGTH = 12000;

/**
 * Sends the git diff to OpenAI and returns a JSON object with:
 *   - summary  : one-line summary of what changed
 *   - description : multi-paragraph detailed description
 */
async function generatePRContent(diff) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not set. Add it to your .env file.");
  }

  const truncatedDiff = diff.length > MAX_DIFF_LENGTH
    ? diff.slice(0, MAX_DIFF_LENGTH) + "\n...[diff truncated]"
    : diff;

  const prompt = `You are a senior software engineer reviewing a git diff for a pull request.

Given the following diff, produce:
1. **summary** – A single concise sentence summarising the change (no prefix, no period at the end).
2. **description** – A detailed PR description in Markdown covering:
   - What was changed
   - Why it was changed (infer from context)
   - Impact of the change
   - Testing instructions

Respond ONLY with valid JSON in this exact shape (no markdown fences):
{"summary": "...", "description": "..."}

--- DIFF START ---
${truncatedDiff}
--- DIFF END ---`;

  const { data } = await axios.post(
    OPENAI_URL,
    {
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.3,
    },
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
    }
  );

  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("OpenAI returned an empty response.");
  }

  try {
    return JSON.parse(content);
  } catch {
    throw new Error(`Failed to parse AI response as JSON:\n${content}`);
  }
}

module.exports = { generatePRContent };
