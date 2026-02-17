const fs = require("fs");
const path = require("path");

const CONDITIONS_PATH = path.join(__dirname, "..", "data", "conditions.json");

let CACHE = null;

// Load once and cache
function loadConditions() {
  if (CACHE) return CACHE;

  try {
    const raw = fs.readFileSync(CONDITIONS_PATH, "utf8");
    CACHE = JSON.parse(raw);
  } catch (err) {
    console.error("Error loading conditions.json:", err.message);
    CACHE = {};
  }

  return CACHE;
}

// Normalize condition key
function normalizeKey(k = "") {
  return k.toLowerCase().trim();
}

function getGuidance(detectedConditions = []) {
  const db = loadConditions();
  const out = {};

  for (const c of detectedConditions) {
    const key = normalizeKey(c);
    if (db[key]) {
      out[key] = db[key];
    }
  }

  return out;
}

module.exports = { getGuidance };
