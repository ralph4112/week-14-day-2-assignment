/**
 * Gemini functionDeclarations for the Duka Mart shopping assistant.
 * Each entry tells Gemini the tool name, what it does, and which inputs it expects.
 */

import { Type } from '@google/genai';

export const functionDeclarations = [
  {
    name: 'get_weather',
    description:
      'Get the current weather for a specific city in Kenya. Returns temperature in Celsius, conditions, humidity, and wind speed.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        city: {
          type: Type.STRING,
          description: 'The Kenyan city name to look up (e.g. Nairobi, Mombasa)',
        },
      },
      required: ['city'],
    },
  },
  {
    name: 'search_products',
    description:
      'Search for products in the Duka Mart catalog by name. Optionally filter by maximum price in KES. Returns matching products with name, price, availability, and category.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Product search term (e.g. phone, laptop, headphones)',
        },
        maxPrice: {
          type: Type.NUMBER,
          description: 'Optional maximum price in Kenyan Shillings (KES)',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'calculate',
    description:
      'Evaluate a mathematical expression. Supports basic arithmetic: addition, subtraction, multiplication, division, and parentheses.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        expression: {
          type: Type.STRING,
          description:
            'The math expression to evaluate, e.g. "50000 * 0.0065" or "(25000 + 3500) * 1.16"',
        },
      },
      required: ['expression'],
    },
  },
];

/** Gemini tools array: one Tool object wrapping all functionDeclarations */
export const tools = [{ functionDeclarations }];
