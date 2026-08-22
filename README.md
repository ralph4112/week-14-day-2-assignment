# Week 14 Day 2 — Tool Use / Function Calling (Gemini)

Gemini function-calling assignment: define tools, run a full tool-execution loop, and build a Duka Mart shopping assistant.

## Setup

```bash
npm install
cp .env.example .env
# Add your Gemini API key to .env
```

## Run

```bash
npm start
```

## Project structure

```
week-14-day-2-assignment/
├── index.js                 # chatWithTools + shoppingAssistant + tool loop
├── tools/
│   ├── definitions.js       # Gemini functionDeclarations schemas
│   └── handlers.js          # Mock weather/products + calculate handlers
├── .env.example
└── package.json
```

## Tools

| Tool | Purpose |
|------|---------|
| `get_weather` | Mock weather for Nairobi, Mombasa, Kisumu, Nakuru, Eldoret |
| `search_products` | Search 10 Duka Mart electronics products (KES) |
| `calculate` | Safe arithmetic (VAT, currency conversion, discounts) |

## Features

- Full Gemini function-calling loop (`functionCalls()` until plain text)
- Parallel tool calls in one turn
- Sequential multi-round tool use
- `MAX_TOOL_ROUNDS = 5` guard with best-effort final answer
- Bonus: error payloads for unknown tools / handler failures, `maxPrice` coercion
- Uses `@google/genai` with `GEMINI_API_KEY` / `GEMINI_MODEL` (default `gemini-3.5-flash-lite`)
