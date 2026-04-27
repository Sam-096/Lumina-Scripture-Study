import { ChapterData, VerseAnalysis, WordAnalysis, Language, DeepBookMetadata } from "../types";
import { SUPPORTED_LANGUAGES } from "../constants";

const MODEL_FAST = "gemini-3.1-flash-lite-preview";

// --- Helper Functions ---

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const cleanJson = (text: string) => {
  if (!text) return "{}";
  let clean = text.trim();
  
  // Find the first '{' and last '}'
  const firstBrace = clean.indexOf('{');
  const lastBrace = clean.lastIndexOf('}');
  
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    clean = clean.substring(firstBrace, lastBrace + 1);
  } else {
      // If no braces found, and it looks like markdown, try to strip markdown lines
      if (clean.startsWith('```')) {
         const lines = clean.split('\n');
         // remove first line
         lines.shift();
         // remove last line if it is backticks
         if (lines[lines.length-1].trim().startsWith('```')) {
             lines.pop();
         }
         clean = lines.join('\n');
      }
  }
  
  return clean;
};

// Caching to improve speed
const chapterCache = new Map<string, ChapterData>();
const metadataCache = new Map<string, DeepBookMetadata>();
const verseCache = new Map<string, VerseAnalysis>();
const wordCache = new Map<string, WordAnalysis>();
const audioCache = new Map<string, string>();

async function withRetry<T>(fn: () => Promise<T>, retries = 5): Promise<T> {
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (error: any) {
      const isLastAttempt = i === retries - 1;
      
      let status: string | number | undefined;
      let message = "";
      
      if (typeof error.message === 'string' && error.message.startsWith('{')) {
         try {
             const parsed = JSON.parse(error.message);
             if (parsed.error) {
                status = parsed.error.code || parsed.error.status;
                message = parsed.error.message || "";
             }
         } catch (e) {}
      }

      if (!status) {
         status = error.status || error.response?.status || (error.error && error.error.code);
         message = (error.message || JSON.stringify(error)).toLowerCase();
      } else {
         message = message.toLowerCase();
      }
      
      const isRateLimit = status === 429 || 
                          status === 'RESOURCE_EXHAUSTED' ||
                          message.includes('429') || 
                          message.includes('quota') || 
                          message.includes('resource exhausted');

      const isTransient = status === 500 || 
                          status === 503 || 
                          message.includes('500') || 
                          message.includes('xhr error') || 
                          message.includes('fetch failed') ||
                          message.includes('network');

      if (!isLastAttempt && (isRateLimit || isTransient)) {
         const baseDelay = isRateLimit ? 2000 : 1000;
         const jitter = Math.random() * 500; 
         const delay = (baseDelay * Math.pow(2, i)) + jitter; 
         
         console.warn(`Gemini API Error (${isRateLimit ? 'Rate Limit/Quota' : 'Transient'}). Retrying in ${Math.round(delay)}ms...`);
         await sleep(delay);
         continue;
      }
      
      if (isRateLimit) {
          throw new Error("API Quota Exceeded (429). Please try again later.");
      }
      throw error;
    }
  }
  throw new Error("Max retries exceeded");
}

function getLanguageName(code: Language): string {
    return SUPPORTED_LANGUAGES.find(l => l.code === code)?.name || 'English';
}

const JSON_PROMPT_REQUIREMENT = `
IMPORTANT: You MUST return ONLY valid JSON. Absolutely NO markdown formatting, NO backticks, and NO conversational text before or after the JSON. The entire response must be parseable by JSON.parse().
`;

// --- API Functions ---

export const fetchChapterData = async (book: string, chapter: number, language: Language = 'en'): Promise<ChapterData> => {
  const cacheKey = `${book}-${chapter}-${language}`;
  if (chapterCache.has(cacheKey)) return chapterCache.get(cacheKey)!;

  const languageName = getLanguageName(language);
  const prompt = `
    Provide a comprehensive study guide for the Bible book of ${book}, Chapter ${chapter}.
    Translate all content, including the scripture text, into ${languageName}.
    If the language is English, use the King James Version (KJV).
    If the language is not English, use a standard, widely accepted translation for ${languageName}.
    
    Include:
    1. Metadata (Author, Audience, Date, Purpose, Overview, Key Words/Themes) in ${languageName}.
    2. The FULL text of the chapter, line by line, in ${languageName}.
    3. The FULL original scripture text (Hebrew for OT, Greek for NT) for EACH verse.
    4. The phonetic pronunciation (transliteration) for the original text of EACH verse.
    5. The 'book' field in the JSON should be the localized name of the book in ${languageName}.

    The required JSON schema is:
    {
      "book": "string",
      "chapter": number,
      "metadata": { "title": "string", "author": "string", "audience": "string", "date": "string", "purpose": "string", "overview": "string", "keyWords": ["string"], "keyThemes": ["string"], "keyVerse": "string" },
      "chapterOverview": "string",
      "verses": [ { "verseNumber": number, "text": "string", "originalText": "string", "pronunciation": "string" } ]
    }

    ${JSON_PROMPT_REQUIREMENT}
  `;

  const data = await withRetry(async () => {
    const response = await window.puter.ai.chat(prompt, { model: MODEL_FAST });
    const responseText = typeof response === 'string' ? response : (response?.message?.content || response?.text || response?.choices?.[0]?.message?.content || response?.message || '');
    if (responseText) {
        return JSON.parse(cleanJson(responseText)) as ChapterData;
    }
    throw new Error("Failed. Response: " + JSON.stringify(response));
  });

  chapterCache.set(cacheKey, data);
  return data;
};

export const fetchBookDeepDive = async (book: string, chapter: number, language: Language = 'en'): Promise<DeepBookMetadata> => {
  const cacheKey = `deep-${book}-${chapter}-${language}`;
  if (metadataCache.has(cacheKey)) return metadataCache.get(cacheKey)!;

  const languageName = getLanguageName(language);
  const prompt = `
    Act as a World-Class Biblical Scholar and Historian.
    Provide a deep, critical, and theological deep-dive background analysis for the book of ${book}, focusing on the context for Chapter ${chapter}.
    Response Language: ${languageName}.

    CONTENT REQUIREMENTS:
    1. **AUTHOR**: 
       - **Biography**: Provide a COMPREHENSIVE biography covering the author's life from childhood to death. You MUST include specific Biblical references (e.g., Acts 9:1-19, Gal 1:15) and citations from historical evidence/church tradition (e.g., Eusebius, Josephus, Clement) to support the biographical details.
       - Where writing FROM? WHY writing? WHO is audience?
       - How many books did he write? (Include total count and list).
       - What is his specific theology in THIS book?
       - Contemporary Scripture: What other books existed?
       - Biblical Figures: Key figures active (Paul, Peter, etc).
       - Historical Figures: Emperors/Governors in power.
    2. **DATE**: Critical dating explanation and scholarly consensus.
       - Canonical Status: When was it accepted? Were there disputes?
    3. **THEME**: Main message, specific chapter themes, key words, key verse, key places mentioned/relevant, and a theological soundness summary.

    The required JSON schema is:
    {
      "author": { "name": "string", "biography": "string", "location": "string", "purpose": "string", "audience": "string", "totalWorks": "string", "theologicalPerspective": "string", "contemporaryScripture": "string", "biblicalFigures": "string", "historicalFigures": "string" },
      "date": { "dating": "string", "timeline": "string", "canonicalStatus": "string" },
      "theme": { "mainMessage": "string", "chapterThemes": ["string"], "keyWords": ["string"], "keyVerse": "string", "places": ["string"], "theologicalSoundness": "string" }
    }

    ${JSON_PROMPT_REQUIREMENT}
  `;

  const data = await withRetry(async () => {
    const response = await window.puter.ai.chat(prompt, { model: MODEL_FAST });
    const responseText = typeof response === 'string' ? response : (response?.message?.content || response?.text || response?.choices?.[0]?.message?.content || response?.message || '');
    if (responseText) {
        try {
            return JSON.parse(cleanJson(responseText)) as DeepBookMetadata;
        } catch (e) {
            console.error("Deep Metadata Parse Error", e);
            throw new Error("Failed to parse deep metadata response");
        }
    }
    throw new Error("Failed to fetch deep metadata");
  });

  metadataCache.set(cacheKey, data);
  return data;
};

export const fetchVerseAnalysis = async (book: string, chapter: number, verse: number, text: string, language: Language = 'en'): Promise<VerseAnalysis> => {
  const cacheKey = `${book}-${chapter}-${verse}-${language}`;
  if (verseCache.has(cacheKey)) return verseCache.get(cacheKey)!;

  const languageName = getLanguageName(language);
  const prompt = `
    Perform a deep theological, historical, and cultural analysis of ${book} ${chapter}:${verse}.
    Text: "${text}".
    
    IMPORTANT: Provide all responses, descriptions, and analysis in ${languageName}.

    Include detailed insights for the following backgrounds:
    - Historical Background
    - Cultural Background
    - Political Background
    - Economic Background
    - Religious Background
    - Social Background
    - Geographical Background
    - Literature Background (Genre, Literary Devices, Canon)
    - Archeological Background (Findings, Material Culture)
    - Philosophical Background (Relevant thoughts/debates of the time)

    Also Include:
    - Detailed Meaning & Context
    - Exegetical & Contextual Interpretation
    - Identify Figures of Speech
    - 3-5 Key Cross References (linking scripture with scripture, format: "Book Chapter:Verse"). The 'text' of the reference should be in ${languageName}.
    - Theological Stand
    - Personal Reflections
    - Contextual Life Applications
    - A Prayer based on the word.

    The required JSON schema is:
    {
      "meaning": "string", "historicalBackground": "string", "culturalBackground": "string", "politicalBackground": "string", "economicBackground": "string", "religiousBackground": "string", "socialBackground": "string", "geographicalBackground": "string", "literatureBackground": "string", "archeologicalBackground": "string", "philosophicalBackground": "string", "exegeticalInterpretation": "string",
      "figuresOfSpeech": [ { "phrase": "string", "meaning": "string", "reason": "string" } ],
      "crossReferences": [ { "reference": "string", "text": "string", "connection": "string" } ],
      "theologicalStand": "string", "personalReflection": "string", "lifeApplication": "string", "prayer": "string"
    }

    ${JSON_PROMPT_REQUIREMENT}
  `;

  const data = await withRetry(async () => {
    const response = await window.puter.ai.chat(prompt, { model: MODEL_FAST });
    const responseText = typeof response === 'string' ? response : (response?.message?.content || response?.text || response?.choices?.[0]?.message?.content || response?.message || '');
    if (responseText) {
        return JSON.parse(cleanJson(responseText)) as VerseAnalysis;
    }
    throw new Error("Failed to fetch verse analysis");
  });

  verseCache.set(cacheKey, data);
  return data;
};

export const fetchWordAnalysis = async (book: string, chapter: number, verse: number, word: string, language: Language = 'en'): Promise<WordAnalysis> => {
  const cacheKey = `${book}-${chapter}-${verse}-${word}-${language}`;
  if (wordCache.has(cacheKey)) return wordCache.get(cacheKey)!;

  const languageName = getLanguageName(language);
  const prompt = `
    Act as an expert Biblical Linguist and Theologian.
    Perform a Critical Advanced Study of the specific word "${word}" found in ${book} ${chapter}:${verse}.
    
    IMPORTANT: Provide all analysis in ${languageName}, but keep 'originalWord' in Hebrew/Greek.
    
    Your analysis must be deep, academic, and precise:
    
    1. **Morphology & Grammar**: Provide a detailed parsing (Tense, Voice, Mood, Case, Gender, Number, Person, Stem/Binyan).
    2. **Syntax**: Explain the syntactic function of this word within the clause structure (e.g., Predicate Nominative, Objective Genitive, Waw Consecutive, etc.).
    3. **Etymology**: Breakdown the root word and its historical development.
    4. **Definition**: Standard lexical definition (Strong's/BDAG/HALOT).
    5. **Contextual Meaning**: What it specifically means in THIS verse.
    6. **Critical Theological Analysis**: Explain the theological weight of this word. Why did the author choose this specific word over synonyms? What are the implications?

    The required JSON schema is:
    {
      "word": "string", "originalWord": "string", "pronunciation": "string", "rootWord": "string", "partOfSpeech": "string", "grammar": "string", "morphology": "string", "syntax": "string", "etymology": "string", "definition": "string", "contextualMeaning": "string", "theologicalAnalysis": "string"
    }

    ${JSON_PROMPT_REQUIREMENT}
  `;

  const data = await withRetry(async () => {
    const response = await window.puter.ai.chat(prompt, { model: MODEL_FAST });
    const responseText = typeof response === 'string' ? response : (response?.message?.content || response?.text || response?.choices?.[0]?.message?.content || response?.message || '');
    if (responseText) {
        return JSON.parse(cleanJson(responseText)) as WordAnalysis;
    }
    throw new Error("Failed to fetch word analysis");
  });

  wordCache.set(cacheKey, data);
  return data;
};

export const fetchWordAudio = async (word: string): Promise<string> => {
  if (audioCache.has(word)) return audioCache.get(word)!;

  const data = await withRetry(async () => {
    const audio = await window.puter.ai.txt2speech(word, { provider: "openai", voice: "alloy" });
    if (audio && audio.src) {
        return audio.src;
    }
    throw new Error("Failed to generate audio: No data returned");
  });

  audioCache.set(word, data);
  return data;
};

export const fetchTextAudio = async (
    text: string, 
    voice: 'male' | 'female', 
    language: Language = 'en', 
    type: 'translated' | 'original' | 'analysis' | 'metadata' = 'translated'
): Promise<string> => {
    const cacheKey = `${text.substring(0, 50)}-${voice}-${language}-${type}`;
    if (audioCache.has(cacheKey)) return audioCache.get(cacheKey)!;

    const voiceName = voice === 'male' ? 'alloy' : 'nova';
  
    const data = await withRetry(async () => {
        const audio = await window.puter.ai.txt2speech(text, { provider: "openai", voice: voiceName });
        if (audio && audio.src) {
            return audio.src;
        }
        throw new Error("Failed to generate audio");
    });

    audioCache.set(cacheKey, data);
    return data;
};