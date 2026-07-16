const axios = require("axios");

const MAX_DIFF_LENGTH = 12000;

const PROVIDERS = {
  openrouter: {
    url: "https://openrouter.ai/api/v1/chat/completions",
    defaultModel: "google/gemma-4-31b-it:free",
    keyEnv: "OPENROUTER_API_KEY",
    modelEnv: "OPENROUTER_MODEL",
  },
  nvidia: {
    url: "https://integrate.api.nvidia.com/v1/chat/completions",
    defaultModel: "meta/llama-3.1-8b-instruct",
    keyEnv: "NVIDIA_API_KEY",
    modelEnv: "NVIDIA_MODEL",
  },
};

async function generatePRContent(diff) {
  const providerName = (process.env.AI_PROVIDER || "openrouter").toLowerCase();
  const provider = PROVIDERS[providerName];
  if (!provider) {
    throw new Error(`Unknown AI_PROVIDER "${providerName}". Use "openrouter" or "nvidia".`);
  }

  const apiKey = process.env[provider.keyEnv];
  const model = process.env[provider.modelEnv] || provider.defaultModel;
  if (!apiKey) {
    throw new Error(`${provider.keyEnv} is not set. Add it to your ~/.lazypull or project .env file.`);
  }

  const truncatedDiff =
    diff.length > MAX_DIFF_LENGTH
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
    provider.url,
    {
      model,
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
    throw new Error(`${providerName} returned an empty response.`);
  }

  try {
    const cleaned = content.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
    return JSON.parse(cleaned);
  } catch {
    throw new Error(`Failed to parse AI response as JSON:\n${content}`);
  }
}

module.exports = { generatePRContent };
