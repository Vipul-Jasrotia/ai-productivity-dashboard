// src/api.js
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

// Ordered list of free fallback models
const MODEL_FALLBACKS = [
  "deepseek/deepseek-r1-0528:free",
  "deepseek/deepseek-chat-v3-0324:free",
  // "nvidia/llama-3.1-nemotron-ultra-253b-v1:free",
  // "mistralai/pixtral-12b:free",
  // "meta-llama/llama-3.2-11b-vision-instruct:free",
  "google/gemma-3-27b-it:free",
  "cypher-alpha:free",
  "openrouter/quasar-alpha"
];

function getKey() {
  return localStorage.getItem("openrouter_key") || "";
}

/**
 * Calls OpenRouter API with automatic fallback between free models
 * @param {Object} params
 * @param {string} [params.model] - Preferred model
 * @param {Array} [params.messages] - Conversation messages
 * @returns {Promise<Object>} API response or error
 */
export async function callOpenRouter({ model, messages = [] } = {}) {
  const key = getKey();
  if (!key) {
    return { error: "No API key configured. Please paste your OpenRouter key in the top-right." };
  }

  const modelsToTry = model ? [model] : MODEL_FALLBACKS;

  for (let m of modelsToTry) {
    try {
      const r = await fetch(OPENROUTER_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${key}`,
        },
        body: JSON.stringify({ model: m, messages }),
      });

      const data = await r.json();

      if (r.ok) {
        return { data, model: m }; // success
      }

      // If error is rate-limit, try next model
      if (r.status === 429) {
        console.warn(`Model ${m} rate-limited, trying next...`);
        continue;
      }

      // For other errors, stop here
      return { error: data || { message: `HTTP ${r.status}` } };
    } catch (err) {
      return { error: err.message || String(err) };
    }
  }

  return { error: "All free models are unavailable. Please try again later." };
}
