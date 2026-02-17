const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const { simplifySections } = require("../services/simplifier");
const { tagUmlsConcepts } = require("../services/umlsDiseaseTagger");

const {
  conditionsFromUmls,
  bestDefinitionForCondition
} = require("../services/umlsConditionExtractor");

const { detectConditions } = require("../services/conditionDetector");
const { getGuidance } = require("../services/guidanceMapper");
const { detectRadiologyFindings } = require("../services/radiologyFindingsDetector");

const { extractText } = require("../services/textExtractor");
const { detectReportType } = require("../services/reportTypeDetector");
const { extractSections } = require("../services/sectionExtractor");

const router = express.Router();

// ✅ Always save uploads to backend/src/uploads (absolute path)
const UPLOAD_DIR = path.join(__dirname, "..", "uploads");
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`),
});

const upload = multer({ storage });

router.post("/", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const filePath = req.file.path;
    const ext = path.extname(req.file.originalname).toLowerCase().replace(".", "");

    // 1) Extract text
    const extractedText = await extractText(filePath, ext);

    // 2) Report type + sections
    const reportType = detectReportType(extractedText);
    const sections = extractSections(extractedText);

    // 3) Simplify sections
    const simplified_sections = simplifySections(sections);

    // 4) UMLS mentions (optional)
    let umls_mentions = [];
    if (process.env.UMLS_API_KEY) {
      umls_mentions = await tagUmlsConcepts({ extractedText, sections });
    }

    // 5) Radiology findings
    const radiology_findings = detectRadiologyFindings(extractedText);

    // 6) Detect conditions (keywords + UMLS)
    const detected_from_keywords = detectConditions(extractedText);
    const detected_from_umls = conditionsFromUmls(umls_mentions);

    const detected_conditions = Array.from(
      new Set([...detected_from_keywords, ...detected_from_umls])
    );

    // 7) Guidance from local JSON
    const guidance = getGuidance(detected_conditions);

    // 8) Build ONE disease_explanations (merged)
    const disease_explanations = {};

    for (const c of detected_conditions) {
      const g = guidance[c];

      // UMLS definition fallback (if available)
      const umlsDef = process.env.UMLS_API_KEY
        ? bestDefinitionForCondition(umls_mentions, c)
        : "";

      disease_explanations[c] = {
        meaning: g?.meaning || g?.overview || umlsDef || "",
        why_it_matters: g?.why_it_matters || "",
        common_symptoms: g?.common_symptoms || [],
        when_to_seek_help: g?.when_to_seek_help || [],
      };
    }

    // Optional: include synonyms/confidence per condition from UMLS
    // (only if you want it in disease_explanations)
    for (const mention of umls_mentions) {
      const key = (mention.name || "").toLowerCase().trim();
      if (!key) continue;

      // attach extra info without breaking existing meaning
      disease_explanations[key] = {
        ...(disease_explanations[key] || {}),
        synonyms: mention.synonyms || [],
        confidence: mention.confidence,
        meaning: disease_explanations[key]?.meaning || mention.definition || ""
      };
    }

    // 9) Return response (NO duplicate keys)
    return res.json({
      filename: req.file.originalname,
      stored_path: filePath,
      text_length: extractedText.length,
      report_type: reportType,
      sections,
      simplified_sections,
      umls_mentions,
      detected_conditions,
      radiology_findings,
      guidance,
      disease_explanations,
      extracted_text_preview: extractedText.slice(0, 800),
      disclaimer: "Educational only. Not medical advice. Consult a qualified doctor.",
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Server error", details: err.message });
  }
});

module.exports = router;
