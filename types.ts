
export interface BookMetadata {
  title: string;
  author: string;
  audience: string;
  date: string;
  purpose: string;
  overview: string;
  keyWords: string[];
  keyThemes: string[];
  keyVerse: string;
}

export interface DeepBookMetadata {
  author: {
    name: string;
    biography: string; // Comprehensive bio from childhood to death with biblical/historical refs
    location: string; // Where he was writing from
    purpose: string; // Why he was writing
    audience: string;
    totalWorks: string; // How many books he wrote
    theologicalPerspective: string; // His theology in this book
    contemporaryScripture: string; // NT books already written
    biblicalFigures: string; // Key NT people active at the time and their location
    historicalFigures: string; // Secular/Historical figures active
  };
  date: {
    dating: string; // Critical explanation
    timeline: string; // Context within history
    canonicalStatus: string; // Acceptance into the canon
  };
  theme: {
    mainMessage: string;
    chapterThemes: string[];
    keyWords: string[]; // With definitions/implications
    keyVerse: string;
    places: string[]; // Significant places mentioned
    theologicalSoundness: string; // Doctrinal context
  };
}

export interface BibleVerse {
  verseNumber: number;
  text: string;
  originalText: string; // Full original Hebrew/Greek text
  pronunciation: string; // Phonetic transliteration
}

export interface ChapterData {
  book: string;
  chapter: number;
  metadata: BookMetadata;
  chapterOverview: string;
  verses: BibleVerse[];
}

export interface WordAnalysis {
  word: string;
  originalWord: string;
  pronunciation: string;
  rootWord: string;
  partOfSpeech: string;
  grammar: string; // General grammar overview
  morphology: string; // Detailed parsing (Tense, Voice, Mood, Case, etc.)
  syntax: string; // Function within the specific clause/sentence
  etymology: string; // Origin/composition of the word
  definition: string; // Strong's or lexicon
  contextualMeaning: string;
  theologicalAnalysis: string; // Critical advanced study
}

export interface CrossReference {
  reference: string;
  text: string;
  connection: string;
}

export interface VerseAnalysis {
  meaning: string;
  historicalBackground: string;
  culturalBackground: string;
  politicalBackground: string;
  economicBackground: string;
  religiousBackground: string;
  socialBackground: string;
  geographicalBackground: string;
  literatureBackground: string;
  archeologicalBackground: string;
  philosophicalBackground: string;
  exegeticalInterpretation: string;
  figuresOfSpeech: { phrase: string; meaning: string; reason: string }[];
  crossReferences: CrossReference[];
  theologicalStand: string;
  personalReflection: string;
  lifeApplication: string;
  prayer: string;
}

export interface WordHistoryItem {
  id: string;
  timestamp: number;
  book: string;
  chapter: number;
  verse: number;
  analysis: WordAnalysis;
}

export type AudioExperienceMode = 'scripture_only' | 'bilingual' | 'full_study';

export type Language = 
  | 'af' | 'am' | 'ar' | 'az' | 'be' | 'bg' | 'bn' | 'bs' | 'ca' | 'ceb'
  | 'co' | 'cs' | 'cy' | 'da' | 'de' | 'el' | 'en' | 'eo' | 'es' | 'et'
  | 'eu' | 'fa' | 'fi' | 'fil' | 'fr' | 'fy' | 'ga' | 'gd' | 'gl' | 'gu'
  | 'ha' | 'haw' | 'he' | 'hi' | 'hmn' | 'hr' | 'ht' | 'hu' | 'hy' | 'id'
  | 'ig' | 'is' | 'it' | 'ja' | 'jv' | 'ka' | 'kk' | 'km' | 'kn' | 'ko'
  | 'ku' | 'ky' | 'la' | 'lb' | 'lo' | 'lt' | 'lv' | 'mg' | 'mi' | 'mk'
  | 'ml' | 'mn' | 'mr' | 'ms' | 'mt' | 'my' | 'ne' | 'nl' | 'no' | 'ny'
  | 'or' | 'pa' | 'pl' | 'ps' | 'pt' | 'ro' | 'ru' | 'rw' | 'sd' | 'si'
  | 'sk' | 'sl' | 'sm' | 'sn' | 'so' | 'sq' | 'sr' | 'st' | 'su' | 'sv'
  | 'sw' | 'ta' | 'te' | 'tg' | 'th' | 'tk' | 'tl' | 'tr' | 'tt' | 'ug'
  | 'uk' | 'ur' | 'uz' | 'vi' | 'xh' | 'yi' | 'yo' | 'zh' | 'zu';

export interface TranslationDictionary {
  appName: string;
  history: string;
  book: string;
  chapter: string;
  verse: string;
  close: string;
  lexicon: string;
  originalText: string;
  phonetic: string;
  listen: string;
  stop: string;
  loading: string;
  morphology: string;
  rootWord: string;
  grammar: string;
  definition: string;
  contextualUsage: string;
  verseStudy: string;
  context: string;
  background: string;
  refs: string;
  application: string;
  coreMeaning: string;
  exegetical: string;
  theological: string;
  figuresOfSpeech: string;
  crossReferences: string;
  personalReflection: string;
  lifeApplication: string;
  prayer: string;
  clearHistory: string;
  noHistory: string;
  clickToAnalyze: string;
  buffering: string;
  nowPlaying: string;
  audioBible: string;
  maleVoice: string;
  femaleVoice: string;
  endOfChapter: string;
  opening: string;
  consulting: string;
  analyzing: string;
  unableToRetrieve: string;
  author: string;
  date: string;
  theme: string;
  selectLanguage: string;
  searchLanguages: string;
  syntax: string;
  etymology: string;
  criticalStudy: string;
  readAnalysis: string;
  originalAudio: string;
  translatedAudio: string;
  mode: string;
  modeScripture: string;
  modeBilingual: string;
  modeFullStudy: string;
  // Background Titles
  historicalBg: string;
  culturalBg: string;
  geographicalBg: string;
  politicalBg: string;
  economicBg: string;
  religiousBg: string;
  socialBg: string;
  literatureBg: string;
  archeologicalBg: string;
  philosophicalBg: string;
  // Metadata Modal
  authorBio: string;
  contemporaries: string;
  criticalDating: string;
  keyThemes: string;
  theologicalSoundness: string;
}

export interface AppState {
  selectedBook: string;
  selectedChapter: number;
  chapterData: ChapterData | null;
  loadingChapter: boolean;
  selectedVerseAnalysis: VerseAnalysis | null;
  loadingVerseAnalysis: boolean;
  selectedWordAnalysis: WordAnalysis | null;
  loadingWordAnalysis: boolean;
}

declare global {
  interface Window {
    puter: any;
  }
}