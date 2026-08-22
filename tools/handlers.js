/**
 * Mock data and handler functions that run when Claude requests a tool.
 * Handlers return plain objects that get JSON-stringified back as tool_result content.
 */

const AVAILABLE_CITIES = ['Nairobi', 'Mombasa', 'Kisumu', 'Nakuru', 'Eldoret'];

// Mock weather for five Kenyan cities used by get_weather
const weatherData = {
  Nairobi: {
    city: 'Nairobi',
    temperature: 22,
    conditions: 'Partly cloudy',
    humidity: 65,
    wind: 12,
    unit: 'C',
  },
  Mombasa: {
    city: 'Mombasa',
    temperature: 31,
    conditions: 'Sunny and humid',
    humidity: 78,
    wind: 18,
    unit: 'C',
  },
  Kisumu: {
    city: 'Kisumu',
    temperature: 28,
    conditions: 'Clear skies',
    humidity: 70,
    wind: 10,
    unit: 'C',
  },
  Nakuru: {
    city: 'Nakuru',
    temperature: 20,
    conditions: 'Light rain',
    humidity: 80,
    wind: 8,
    unit: 'C',
  },
  Eldoret: {
    city: 'Eldoret',
    temperature: 18,
    conditions: 'Cool and cloudy',
    humidity: 72,
    wind: 15,
    unit: 'C',
  },
};

// Mock Duka Mart catalog — at least 8 electronics products with KES pricing
const products = [
  {
    name: 'Samsung Galaxy A15',
    price: 22500,
    currency: 'KES',
    available: true,
    category: 'smartphones',
    description: 'Budget Android phone with a bright AMOLED display',
  },
  {
    name: 'Tecno Spark 20',
    price: 18500,
    currency: 'KES',
    available: true,
    category: 'smartphones',
    description: 'Affordable smartphone with a large battery',
  },
  {
    name: 'Infinix Hot 40',
    price: 19900,
    currency: 'KES',
    available: true,
    category: 'smartphones',
    description: 'Mid-range phone suitable for everyday use',
  },
  {
    name: 'HP Pavilion 15 Laptop',
    price: 75000,
    currency: 'KES',
    available: true,
    category: 'laptops',
    description: '15-inch laptop for school and office work',
  },
  {
    name: 'Lenovo IdeaPad Slim 3',
    price: 68000,
    currency: 'KES',
    available: true,
    category: 'laptops',
    description: 'Lightweight laptop under KES 80,000',
  },
  {
    name: 'JBL Flip 6 Portable Speaker',
    price: 14500,
    currency: 'KES',
    available: true,
    category: 'speakers',
    description: 'Waterproof Bluetooth speaker for outdoor use',
  },
  {
    name: 'Sony WH-CH520 Headphones',
    price: 8900,
    currency: 'KES',
    available: true,
    category: 'headphones',
    description: 'Wireless on-ear headphones with long battery life',
  },
  {
    name: 'Anker 20W USB-C Charger',
    price: 2500,
    currency: 'KES',
    available: true,
    category: 'chargers',
    description: 'Fast wall charger for phones and small devices',
  },
  {
    name: 'Baseus USB-C to USB-C Cable 1m',
    price: 1200,
    currency: 'KES',
    available: true,
    category: 'cables',
    description: 'Durable charging and data cable',
  },
  {
    name: 'Oraimo Power Bank 20000mAh',
    price: 4500,
    currency: 'KES',
    available: false,
    category: 'chargers',
    description: 'High-capacity portable battery pack (currently out of stock)',
  },
];

/**
 * Looks up mock weather for a Kenyan city (case-insensitive).
 * Returns an error object when the city is not in the mock dataset.
 */
export function getWeather({ city }) {
  if (!city || typeof city !== 'string') {
    return {
      error: `Weather data not available for '${city}'. Available cities: ${AVAILABLE_CITIES.join(', ')}.`,
    };
  }

  const key = Object.keys(weatherData).find(
    (name) => name.toLowerCase() === city.trim().toLowerCase()
  );

  if (!key) {
    return {
      error: `Weather data not available for '${city}'. Available cities: ${AVAILABLE_CITIES.join(', ')}.`,
    };
  }

  return weatherData[key];
}

/**
 * Coerces maxPrice when Claude sends a string like "80,000" instead of a number.
 */
function coerceMaxPrice(maxPrice) {
  if (maxPrice === undefined || maxPrice === null || maxPrice === '') {
    return undefined;
  }
  const num =
    typeof maxPrice === 'string'
      ? parseFloat(maxPrice.replace(/,/g, ''))
      : Number(maxPrice);
  return Number.isFinite(num) ? num : undefined;
}

/**
 * Filters the mock catalog by name (partial, case-insensitive) and optional max price.
 */
export function searchProducts({ query, maxPrice }) {
  if (!query || typeof query !== 'string') {
    return { results: [], message: `No products found matching '${query}'.` };
  }

  const priceLimit = coerceMaxPrice(maxPrice);
  const needle = query.trim().toLowerCase();

  const results = products.filter((product) => {
    const name = product.name.toLowerCase();
    const category = product.category.toLowerCase();

    // Avoid "phone" matching "Headphones" via substring — use word-ish matching on name
    const nameMatch =
      needle === 'phone' || needle === 'phones'
        ? /\bphones?\b/.test(name.replace(/headphones?/g, ''))
        : name.includes(needle);

    const categoryMatch =
      category === needle ||
      category === `${needle}s` ||
      ((needle === 'phone' || needle === 'phones') &&
        category === 'smartphones') ||
      (needle !== 'phone' &&
        needle !== 'phones' &&
        category.includes(needle));

    const priceMatch =
      priceLimit === undefined ? true : product.price <= priceLimit;
    return (nameMatch || categoryMatch) && priceMatch;
  });

  if (results.length === 0) {
    return {
      results: [],
      message: `No products found matching '${query}'.`,
    };
  }

  return { results, count: results.length };
}

/**
 * Safely evaluates a simple arithmetic expression (no raw eval).
 * Only allows digits, operators, parentheses, decimals, and spaces.
 */
export function calculate({ expression }) {
  if (!expression || typeof expression !== 'string') {
    return { error: `Invalid expression: '${expression}'` };
  }

  const trimmed = expression.trim();

  // Reject anything that is not basic arithmetic characters
  if (!/^[0-9+\-*/().\s]+$/.test(trimmed)) {
    return { error: `Invalid expression: '${expression}'` };
  }

  const sanitized = trimmed.replace(/\s+/g, '');

  try {
    // AI-generated: runs only the cleaned math string inside a Function so we never call raw eval
    const result = new Function(`"use strict"; return (${sanitized});`)();

    if (typeof result !== 'number' || !Number.isFinite(result)) {
      return { error: `Invalid expression: '${expression}'` };
    }

    return { expression: trimmed, result };
  } catch {
    return { error: `Invalid expression: '${expression}'` };
  }
}

/**
 * Maps tool names from Claude's tool_use blocks to the local handler functions.
 */
export const toolHandlers = {
  get_weather: getWeather,
  search_products: searchProducts,
  calculate: calculate,
};
