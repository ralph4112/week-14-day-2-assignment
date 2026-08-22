/**
 * Week 14 Day 2 — Tool Use / Function Calling (Gemini)
 * Runs Gemini with get_weather, search_products, and calculate tools,
 * including a full function-calling loop and a Duka Mart shopping assistant.
 */

import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import { tools } from './tools/definitions.js';
import { toolHandlers } from './tools/handlers.js';

const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const MAX_TOOL_ROUNDS = 5;
const AVAILABLE_TOOL_NAMES = Object.keys(toolHandlers).join(', ');

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

/**
 * Calls generateContent with simple retries on 429 rate-limit responses.
 */
async function generateWithRetry(payload, retries = 4) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await ai.models.generateContent(payload);
    } catch (err) {
      lastError = err;
      const status = err?.status;
      const message = String(err?.message ?? err);
      const retryable = status === 429 || /RESOURCE_EXHAUSTED|quota|rate/i.test(message);
      if (!retryable || attempt === retries) {
        throw err;
      }
      const match = message.match(/retry in ([0-9.]+)s/i);
      const delayMs = match
        ? Math.ceil(parseFloat(match[1]) * 1000) + 500
        : 2000 * (attempt + 1);
      console.log(`Rate limited — retrying in ${Math.ceil(delayMs / 1000)}s...`);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

/**
 * Runs one Gemini functionCall: looks up the handler, executes it, and builds
 * a functionResponse part (including call id for Gemini 3.x).
 */
function executeFunctionCall(functionCall) {
  const { name, args, id } = functionCall;
  const input = args ?? {};

  // Log in a readable shape similar to: Tool call: get_weather({ city: 'Nairobi' })
  const inputPreview = Object.entries(input)
    .map(([key, value]) =>
      typeof value === 'string' ? `${key}: '${value}'` : `${key}: ${value}`
    )
    .join(', ');
  console.log(`Tool call: ${name}({ ${inputPreview} })`);

  const handler = toolHandlers[name];
  let result;

  if (!handler) {
    result = {
      error: `Unknown tool: '${name}'. Available tools: ${AVAILABLE_TOOL_NAMES}.`,
    };
    console.log(`Result: ${JSON.stringify(result)}`);
  } else {
    try {
      result = handler(input);
      console.log(`Result: ${JSON.stringify(result)}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.log(`Result (error): ${message}`);
      result = { error: message };
    }
  }

  // Gemini 3.x expects function responses as user-role parts with matching call id
  const functionResponse = {
    name,
    response: result,
  };
  if (id) {
    functionResponse.id = id;
  }

  return { functionResponse };
}

/**
 * Shared generateContent config: tools + optional system instruction.
 */
function buildConfig(systemPrompt) {
  const config = { tools };
  if (systemPrompt) {
    config.systemInstruction = systemPrompt;
  }
  return config;
}

/**
 * Shared Gemini function-calling loop using contents history:
 * while the model returns functionCalls, execute them, append model + user
 * functionResponse turns, and stop after MAX_TOOL_ROUNDS or plain text.
 */
async function runToolLoop(userMessage, systemPrompt) {
  const config = buildConfig(systemPrompt);
  const contents = [{ role: 'user', parts: [{ text: userMessage }] }];
  let rounds = 0;

  let response = await generateWithRetry({
    model: MODEL,
    contents,
    config,
  });

  while (rounds < MAX_TOOL_ROUNDS) {
    const functionCalls = response.functionCalls ?? [];
    if (!functionCalls.length) {
      break;
    }

    rounds += 1;

    // Keep the model's functionCall turn in history
    const modelContent = response.candidates?.[0]?.content;
    if (modelContent) {
      contents.push(modelContent);
    }

    const functionResponseParts = functionCalls.map(executeFunctionCall);
    // Gemini 3.x: send results as a user turn (not role "function")
    contents.push({ role: 'user', parts: functionResponseParts });

    response = await generateWithRetry({
      model: MODEL,
      contents,
      config,
    });
  }

  // Bonus rate limit: if Gemini still wants tools after MAX_TOOL_ROUNDS, force a final text answer
  const leftoverCalls = response.functionCalls ?? [];
  if (leftoverCalls.length) {
    console.log(
      `MAX_TOOL_ROUNDS (${MAX_TOOL_ROUNDS}) reached — asking Gemini for a best-effort answer.`
    );

    const modelContent = response.candidates?.[0]?.content;
    if (modelContent) {
      contents.push(modelContent);
    }
    contents.push({
      role: 'user',
      parts: leftoverCalls.map(executeFunctionCall),
    });
    contents.push({
      role: 'user',
      parts: [
        {
          text: 'You have reached the maximum number of tool calls for this turn. Please provide your best answer with the information available.',
        },
      ],
    });

    response = await generateWithRetry({
      model: MODEL,
      contents,
      config,
    });
  }

  return response.text ?? '';
}

/**
 * Task 2: chat helper with no custom system prompt — Gemini may call tools
 * when needed or answer general questions directly.
 */
export async function chatWithTools(userMessage) {
  console.log('\n' + '='.repeat(60));
  console.log(`User: ${userMessage}`);
  console.log('='.repeat(60));

  const finalText = await runToolLoop(userMessage);

  console.log(`\nAssistant: ${finalText}\n`);
  return finalText;
}

/**
 * Task 3: Duka Mart shopping assistant that uses all three tools
 * (products, weather, calculator) with Kenyan KES pricing.
 */
export async function shoppingAssistant(userMessage) {
  console.log('\n' + '#'.repeat(60));
  console.log(`Shopping Assistant — User: ${userMessage}`);
  console.log('#'.repeat(60));

  const systemPrompt =
    'You are a helpful shopping assistant for Duka Mart, a Kenyan electronics retailer. Use your tools to search products, check weather (for outdoor product recommendations), and calculate prices including 16% VAT or currency conversions. Always show prices in KES.';

  const finalText = await runToolLoop(userMessage, systemPrompt);

  console.log(`\nShopping Assistant: ${finalText}\n`);
  return finalText;
}

async function main() {
  if (!process.env.GEMINI_API_KEY) {
    console.error('Missing GEMINI_API_KEY in .env');
    process.exit(1);
  }

  // Small pause between demos so free-tier RPM limits are less likely to trip
  const pause = (ms = 1500) => new Promise((resolve) => setTimeout(resolve, ms));

  console.log(`=== Task 2: chatWithTools demos (model: ${MODEL}) ===`);

  await chatWithTools('What is the weather like in Nairobi right now?');
  await pause();
  await chatWithTools('Find me a phone under KES 25,000');
  await pause();
  await chatWithTools(
    'How much is 50,000 KES in USD if the rate is 0.0065?'
  );
  await pause();
  await chatWithTools(
    'What is the weather in Mombasa and find a laptop under KES 80,000'
  );
  await pause();
  await chatWithTools('What is the capital of Kenya?'); // Should NOT trigger tools
  await pause();

  // Bonus error-handling demos
  await chatWithTools('Check the weather in Atlantis');
  await pause();
  await chatWithTools(
    'Find all electronics under KES 5,000, calculate VAT for each, and check weather in all 5 cities'
  );
  await pause();

  console.log('\n=== Task 3: shoppingAssistant demos ===');

  await shoppingAssistant('Find me a laptop under KES 80,000');
  await pause();
  await shoppingAssistant(
    'What is the weather in Nairobi? Recommend something I can use outdoors.'
  );
  await pause();
  await shoppingAssistant(
    'How much would a Samsung Galaxy A15 cost with 16% VAT?'
  );
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
