import React, { useState, useEffect, useRef } from 'react';
import { ChevronRight, Library, History as HistoryIcon, Type, Minus, Plus, AlertTriangle, RefreshCw, BookOpen, Star, Volume2 } from 'lucide-react';
import { fetchChapterData, fetchVerseAnalysis, fetchWordAnalysis, fetchBookDeepDive } from './services/geminiService';
import { BIBLE_BOOKS, getTranslation } from './constants';
import { ChapterData, VerseAnalysis, WordAnalysis, BibleVerse, WordHistoryItem, Language, DeepBookMetadata } from './types';
import { VerseAnalysisPanel } from './components/VerseAnalysisPanel';
import { WordStudyModal } from './components/WordStudyModal';
import { HistorySidebar } from './components/HistorySidebar';
import { Loader } from './components/Loader';
import { AudioPlayer } from './components/AudioPlayer';
import { LanguageSelector } from './components/LanguageSelector';
import { MetadataModal } from './components/MetadataModal';

const App: React.FC = () => {
  // State
  const [language, setLanguage] = useState<Language>('en');
  const [selectedBook, setSelectedBook] = useState<string>("John");
  const [selectedChapter, setSelectedChapter] = useState<number>(1);
  const [selectedVerseNum, setSelectedVerseNum] = useState<string>(""); // For dropdown
  const [chapterData, setChapterData] = useState<ChapterData | null>(null);
  const [loadingChapter, setLoadingChapter] = useState<boolean>(false);
  const [chapterError, setChapterError] = useState<string | null>(null);
  const [fontSize, setFontSize] = useState<number>(22);

  // Deep Metadata State
  const [deepMetadata, setDeepMetadata] = useState<DeepBookMetadata | null>(null);
  const [loadingMetadata, setLoadingMetadata] = useState<boolean>(false);
  const [metadataError, setMetadataError] = useState<string | null>(null);
  const [metadataModalOpen, setMetadataModalOpen] = useState<boolean>(false);
  const [metadataActiveTab, setMetadataActiveTab] = useState<'author' | 'date' | 'theme'>('author');

  // Analysis State
  const [selectedVerse, setSelectedVerse] = useState<BibleVerse | null>(null);
  const [verseAnalysis, setVerseAnalysis] = useState<VerseAnalysis | null>(null);
  const [loadingVerse, setLoadingVerse] = useState<boolean>(false);
  const [verseError, setVerseError] = useState<string | null>(null);
  const [showVersePanel, setShowVersePanel] = useState<boolean>(false);

  const [wordAnalysis, setWordAnalysis] = useState<WordAnalysis | null>(null);
  const [loadingWord, setLoadingWord] = useState<boolean>(false);
  const [wordError, setWordError] = useState<string | null>(null);
  const [wordModalPos, setWordModalPos] = useState<DOMRect | null>(null);
  const [activeWordId, setActiveWordId] = useState<string | null>(null); // Format: "verseNum-wordIdx"

  // Audio Player State
  const [showAudioPlayer, setShowAudioPlayer] = useState(true);

  // History State
  const [showHistory, setShowHistory] = useState<boolean>(false);
  const [wordHistory, setWordHistory] = useState<WordHistoryItem[]>([]);
  
  const t = getTranslation(language);

  // Effects
  useEffect(() => {
    loadChapter();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBook, selectedChapter, language]);

  // Load history from local storage on mount
  useEffect(() => {
    const storedHistory = localStorage.getItem('lumina_word_history');
    if (storedHistory) {
        try {
            setWordHistory(JSON.parse(storedHistory));
        } catch (e) {
            console.error("Failed to parse history", e);
        }
    }
  }, []);

  // Reset verse selection when book/chapter changes
  useEffect(() => {
    setSelectedVerseNum("");
    setActiveWordId(null);
    setShowVersePanel(false);
    setVerseError(null);
    setWordError(null);
    setChapterError(null);
    setDeepMetadata(null); // Reset deep metadata on chapter change
    setShowAudioPlayer(true); // Re-open player on new chapter
  }, [selectedBook, selectedChapter]);

  const loadChapter = async () => {
    setLoadingChapter(true);
    setChapterData(null);
    setChapterError(null);
    try {
      const data = await fetchChapterData(selectedBook, selectedChapter, language);
      setChapterData(data);
    } catch (error: any) {
      console.error("Error loading chapter:", error);
      setChapterError(error.message || "Failed to load chapter");
    } finally {
      setLoadingChapter(false);
    }
  };

  const handleOpenMetadata = async (tab: 'author' | 'date' | 'theme') => {
      setMetadataActiveTab(tab);
      setMetadataModalOpen(true);
      
      // If we already have deep data for this book/chapter, don't fetch again
      if (deepMetadata) return;

      setLoadingMetadata(true);
      setMetadataError(null);
      try {
          const data = await fetchBookDeepDive(selectedBook, selectedChapter, language);
          setDeepMetadata(data);
      } catch (error: any) {
          console.error("Error loading deep metadata:", error);
          setMetadataError(error.message || "Failed to load deep analysis");
      } finally {
          setLoadingMetadata(false);
      }
  };

  const addToHistory = (analysis: WordAnalysis, book: string, chapter: number, verse: number) => {
    const newItem: WordHistoryItem = {
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
        timestamp: Date.now(),
        book,
        chapter,
        verse,
        analysis
    };
    
    // Prepend new item, keeping max 50
    const updatedHistory = [newItem, ...wordHistory].slice(0, 50);
    setWordHistory(updatedHistory);
    localStorage.setItem('lumina_word_history', JSON.stringify(updatedHistory));
  };

  const clearHistory = () => {
      setWordHistory([]);
      localStorage.removeItem('lumina_word_history');
  };

  const handleVerseSelect = (vNum: string) => {
    setSelectedVerseNum(vNum);
    const element = document.getElementById(`verse-${vNum}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleVerseClick = async (verse: BibleVerse) => {
    setSelectedVerse(verse);
    setShowVersePanel(true);
    setVerseAnalysis(null);
    setVerseError(null);
    setLoadingVerse(true);
    setActiveWordId(null); // Clear word highlight when changing verse focus

    try {
      const analysis = await fetchVerseAnalysis(selectedBook, selectedChapter, verse.verseNumber, verse.text, language);
      setVerseAnalysis(analysis);
    } catch (error: any) {
      console.error("Error analyzing verse:", error);
      setVerseError(error.message || "Failed to load analysis");
    } finally {
      setLoadingVerse(false);
    }
  };

  const handleWordClick = async (e: React.MouseEvent, word: string, verse: BibleVerse, wordIdx: number) => {
    e.stopPropagation(); // Prevent verse click
    
    const target = e.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    setWordModalPos(rect);
    
    // Set visual highlight
    setActiveWordId(`${verse.verseNumber}-${wordIdx}`);
    
    setWordAnalysis(null);
    setWordError(null);
    setLoadingWord(true);

    try {
      const analysis = await fetchWordAnalysis(selectedBook, selectedChapter, verse.verseNumber, word, language);
      setWordAnalysis(analysis);
      addToHistory(analysis, selectedBook, selectedChapter, verse.verseNumber);
    } catch (error: any) {
      console.error("Error analyzing word:", error);
      setWordError(error.message || "Failed to load analysis");
    } finally {
      setLoadingWord(false);
    }
  };

  const handleHistoryItemClick = (item: WordHistoryItem) => {
      setWordAnalysis(item.analysis);
      setWordError(null);
      setWordModalPos(null); // Null position triggers centered modal
      setActiveWordId(null); 
      if (window.innerWidth < 768) {
          setShowHistory(false);
      }
  };

  const handleNavigate = (book: string, chapter: number) => {
    setSelectedBook(book);
    setSelectedChapter(chapter);
    setShowVersePanel(false); 
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeWordModal = () => {
      setWordAnalysis(null);
      setWordError(null);
      setWordModalPos(null);
      setActiveWordId(null);
  };

  const adjustFontSize = (delta: number) => {
      setFontSize(prev => Math.max(14, Math.min(60, prev + delta)));
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 font-sans selection:bg-amber-300 selection:text-amber-900 overflow-x-hidden">
      
      {/* --- Header --- */}
      <header className="sticky top-0 z-40 w-full bg-slate-900 border-b border-slate-800 shadow-lg text-white">
        <div className="w-full px-6 md:px-10 h-16 flex items-center justify-between">
          
          {/* Logo Area */}
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-3 group cursor-default">
                <div className="w-9 h-9 bg-gradient-to-br from-amber-400 to-amber-600 rounded-lg flex items-center justify-center shadow-amber-900/50 shadow-lg">
                    <Library size={20} className="text-white" />
                </div>
                <h1 className="font-serif text-xl font-bold tracking-wide text-white drop-shadow-md hidden sm:block">{t.appName}</h1>
            </div>
            
            {/* History Toggle */}
            <button 
                onClick={() => setShowHistory(true)}
                className="hidden md:flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-amber-400 transition-colors py-1.5 px-3 rounded-full hover:bg-slate-800"
            >
                <HistoryIcon size={14} />
                <span>{t.history}</span>
            </button>

            {/* Restore Audio Player if closed */}
            {!showAudioPlayer && chapterData && (
                 <button 
                    onClick={() => setShowAudioPlayer(true)}
                    className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400 hover:text-emerald-300 transition-colors py-1.5 px-3 rounded-full bg-slate-800 border border-slate-700"
                 >
                    <Volume2 size={14} />
                    <span>Player</span>
                 </button>
            )}
          </div>

          {/* Controls Area */}
          <div className="flex items-center gap-4">
             
             {/* Font Size */}
             <div className="hidden sm:flex items-center bg-slate-800 rounded-full px-3 py-1 border border-slate-700 shadow-inner">
                <button onClick={() => adjustFontSize(-2)} className="p-1 text-slate-400 hover:text-white transition-colors"><Minus size={14} /></button>
                <Type size={14} className="text-slate-500 mx-2" />
                <button onClick={() => adjustFontSize(2)} className="p-1 text-slate-400 hover:text-white transition-colors"><Plus size={14} /></button>
             </div>

             <div className="h-6 w-px bg-slate-700 hidden sm:block"></div>

             <LanguageSelector currentLanguage={language} onSelect={setLanguage} />
             
             {/* Navigation Dropdowns */}
             <div className="flex items-center gap-1 bg-slate-800 p-1 rounded-lg border border-slate-700 shadow-inner">
                <select
                    value={selectedBook}
                    onChange={(e) => { setSelectedBook(e.target.value); setSelectedChapter(1); }}
                    className="bg-transparent border-none text-sm font-semibold focus:ring-0 cursor-pointer py-1 pl-2 pr-6 text-slate-200 hover:text-amber-400 transition-colors outline-none appearance-none"
                    style={{ backgroundImage: 'none' }}
                >
                    {BIBLE_BOOKS.map(b => <option key={b} value={b} className="text-slate-900">{b}</option>)}
                </select>
                
                <span className="text-slate-600">/</span>
                
                <select
                    value={selectedChapter}
                    onChange={(e) => setSelectedChapter(parseInt(e.target.value))}
                    className="bg-transparent border-none text-sm font-semibold focus:ring-0 cursor-pointer py-1 px-2 text-slate-200 hover:text-amber-400 transition-colors outline-none appearance-none"
                    style={{ backgroundImage: 'none' }}
                >
                    {Array.from({ length: 150 }, (_, i) => i + 1).map(c => (
                    <option key={c} value={c} className="text-slate-900">{c}</option>
                    ))}
                </select>

                 {/* Verse Dropdown (Conditional) */}
                 {chapterData && (
                    <>
                        <span className="text-slate-600">/</span>
                        <select
                            value={selectedVerseNum}
                            onChange={(e) => handleVerseSelect(e.target.value)}
                            className="bg-transparent border-none text-sm font-semibold focus:ring-0 cursor-pointer py-1 px-2 text-slate-200 hover:text-amber-400 transition-colors outline-none appearance-none min-w-[30px]"
                            disabled={loadingChapter}
                        >
                            <option value="" disabled className="text-slate-500">V</option>
                            {chapterData.verses.map(v => (
                            <option key={v.verseNumber} value={v.verseNumber} className="text-slate-900">{v.verseNumber}</option>
                            ))}
                        </select>
                    </>
                 )}
             </div>
          </div>
        </div>
      </header>

      {/* --- Floating Audio Player --- */}
      {showAudioPlayer && chapterData && !loadingChapter && !chapterError && (
          <AudioPlayer 
            verses={chapterData.verses}
            book={selectedBook}
            chapter={selectedChapter}
            language={language}
            chapterMetadata={chapterData.metadata}
            onClose={() => setShowAudioPlayer(false)}
          />
      )}

      <div className="flex relative w-full">
        
        {/* Sidebar */}
        <HistorySidebar 
            isOpen={showHistory} 
            onClose={() => setShowHistory(false)} 
            history={wordHistory}
            onSelect={handleHistoryItemClick}
            onClear={clearHistory}
            language={language}
        />

        {/* Main Content */}
        <main className="flex-1 transition-all duration-300 p-2 sm:p-4 md:p-6 lg:p-8 min-h-[calc(100vh-64px)] w-full">
          
          {loadingChapter && (
             <div className="h-[60vh] flex items-center justify-center">
                <Loader text={`${t.opening} ${selectedBook}...`} />
             </div>
          )}
          
          {!loadingChapter && chapterError && (
            <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-8 animate-fade-in-up">
                <div className="bg-rose-100 p-6 rounded-full mb-6 shadow-lg">
                    <AlertTriangle size={48} className="text-rose-600" />
                </div>
                <h2 className="font-serif text-2xl font-bold text-slate-800 mb-4">Connection Issue</h2>
                <p className="text-slate-600 max-w-md mb-8 text-base">
                    {chapterError}
                </p>
                <button 
                    onClick={loadChapter}
                    className="flex items-center gap-3 px-8 py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-full font-bold tracking-wide transition-all shadow-xl hover:shadow-2xl transform hover:-translate-y-1"
                >
                    <RefreshCw size={20} />
                    <span>Try Again</span>
                </button>
            </div>
          )}

          {!loadingChapter && !chapterError && chapterData && (
            <div className="w-full max-w-full mx-auto space-y-12 pb-24 animate-fade-in-up px-2 sm:px-4 lg:px-12">
              
              {/* Book Metadata Header - Vibrant Card */}
              <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white shadow-2xl p-8 md:p-12 text-center w-full">
                 {/* Background decoration */}
                 <div className="absolute top-0 left-0 w-full h-full overflow-hidden opacity-20 pointer-events-none">
                    <div className="absolute -top-24 -right-24 w-64 h-64 bg-amber-500 rounded-full blur-3xl"></div>
                    <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-indigo-500 rounded-full blur-3xl"></div>
                 </div>

                 <div className="relative z-10">
                    <h1 className="font-serif text-5xl md:text-6xl font-bold text-transparent bg-clip-text bg-gradient-to-b from-amber-100 to-amber-400 mb-4 drop-shadow-sm">{chapterData.book}</h1>
                    
                    <div className="flex items-center justify-center gap-3 font-serif text-xl mb-8">
                        <span className="italic text-slate-400 opacity-80">{t.chapter}</span>
                        <span className="font-bold text-white text-5xl">{chapterData.chapter}</span>
                    </div>

                    <p className="text-slate-300 leading-relaxed text-lg italic max-w-5xl mx-auto font-serif border-t border-white/10 pt-6">
                        "{chapterData.chapterOverview}"
                    </p>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-8 pt-8 border-t border-white/10 w-full max-w-6xl mx-auto">
                        <button 
                            onClick={() => handleOpenMetadata('author')}
                            className="bg-white/5 backdrop-blur-sm p-4 rounded-xl border border-white/10 hover:bg-white/10 hover:border-amber-400/50 transition-all cursor-pointer group"
                        >
                            <p className="uppercase tracking-widest text-[10px] text-amber-400 font-bold mb-1 flex items-center justify-center gap-1">
                                {t.author} <ChevronRight size={10} className="opacity-0 group-hover:opacity-100 transition-opacity -ml-3 group-hover:ml-0"/>
                            </p>
                            <p className="font-serif font-medium text-slate-200">{chapterData.metadata.author}</p>
                        </button>

                        <button 
                            onClick={() => handleOpenMetadata('date')}
                            className="bg-white/5 backdrop-blur-sm p-4 rounded-xl border border-white/10 hover:bg-white/10 hover:border-amber-400/50 transition-all cursor-pointer group"
                        >
                            <p className="uppercase tracking-widest text-[10px] text-amber-400 font-bold mb-1 flex items-center justify-center gap-1">
                                {t.date} <ChevronRight size={10} className="opacity-0 group-hover:opacity-100 transition-opacity -ml-3 group-hover:ml-0"/>
                            </p>
                            <p className="font-serif font-medium text-slate-200">{chapterData.metadata.date}</p>
                        </button>

                        <button 
                            onClick={() => handleOpenMetadata('theme')}
                            className="bg-white/5 backdrop-blur-sm p-4 rounded-xl border border-white/10 hover:bg-white/10 hover:border-amber-400/50 transition-all cursor-pointer group"
                        >
                            <p className="uppercase tracking-widest text-[10px] text-amber-400 font-bold mb-1 flex items-center justify-center gap-1">
                                {t.theme} <ChevronRight size={10} className="opacity-0 group-hover:opacity-100 transition-opacity -ml-3 group-hover:ml-0"/>
                            </p>
                            <p className="font-serif font-medium text-slate-200">{chapterData.metadata.keyThemes[0]}</p>
                        </button>
                    </div>
                 </div>
              </div>

              {/* Scripture Text */}
              <div className="space-y-4 w-full">
                {chapterData.verses.map((verse) => {
                  const isVerseSelected = showVersePanel && selectedVerse?.verseNumber === verse.verseNumber;
                  
                  return (
                  <div 
                    id={`verse-${verse.verseNumber}`}
                    key={verse.verseNumber} 
                    className={`group relative pl-10 md:pl-16 pr-6 py-8 rounded-2xl transition-all duration-300 cursor-pointer border-l-4
                       ${isVerseSelected 
                          ? 'bg-amber-50 border-amber-500 shadow-lg scale-[1.005]' 
                          : 'bg-white border-transparent hover:border-amber-200 hover:shadow-md hover:bg-slate-50/50'
                       }`}
                    onClick={() => handleVerseClick(verse)}
                  >
                    <div className={`absolute left-2 md:left-4 top-8 text-xl font-bold font-serif w-8 text-center ${isVerseSelected ? 'text-amber-600' : 'text-slate-700'}`}>
                        {verse.verseNumber}
                    </div>
                    
                    <div className="flex flex-col gap-4">
                        {/* Original Scripture Block */}
                        <div className="mb-3 pb-4 border-b border-slate-100">
                            <p 
                                className="font-serif text-slate-700 leading-relaxed font-medium" 
                                dir="auto"
                                style={{ fontSize: `${fontSize * 0.9}px`, lineHeight: '1.7' }}
                            >
                                {verse.originalText}
                            </p>
                            <p 
                                className="font-serif text-slate-500 italic mt-2"
                                style={{ fontSize: `${fontSize * 0.8}px` }}
                            >
                                {verse.pronunciation}
                            </p>
                        </div>

                        {/* Translated English/Language Text */}
                        <p 
                            className={`font-serif leading-loose transition-colors duration-300 ${isVerseSelected ? 'text-slate-900' : 'text-slate-700'}`}
                            style={{ fontSize: `${fontSize}px`, lineHeight: '1.9' }}
                        >
                        {verse.text.split(" ").map((word, idx) => {
                            const cleanWord = word.replace(/[^\w\s\u0900-\u097F\u4E00-\u9FFF\u00C0-\u00FF]/gi, ''); 
                            const wordId = `${verse.verseNumber}-${idx}`;
                            const isWordActive = activeWordId === wordId;

                            return (
                                <span key={idx} className="inline-block relative group/word">
                                <span 
                                    className={`transition-all duration-200 rounded px-1 cursor-pointer border-b-2 border-transparent
                                        ${isWordActive 
                                            ? 'bg-yellow-300 text-slate-900 font-bold shadow-sm border-yellow-500' 
                                            : 'hover:bg-amber-100 hover:text-amber-900 hover:border-amber-300'
                                        }`}
                                    onClick={(e) => handleWordClick(e, cleanWord, verse, idx)}
                                >
                                    {word}
                                </span>
                                {" "}
                                </span>
                            );
                        })}
                        </p>
                    </div>

                    {/* Action Hint */}
                    <div className={`absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest transition-all duration-300
                        ${isVerseSelected ? 'opacity-100 text-amber-600 translate-x-0' : 'opacity-0 translate-x-4 text-slate-300'}`}>
                        {t.analyzing} <ChevronRight size={14} />
                    </div>
                  </div>
                );
                })}
              </div>

              <div className="h-32 flex items-center justify-center">
                 <div className="flex items-center gap-4 text-slate-300">
                    <div className="h-px w-12 bg-slate-200"></div>
                    <span className="font-serif italic text-sm">{t.endOfChapter}</span>
                    <div className="h-px w-12 bg-slate-200"></div>
                 </div>
              </div>

            </div>
          )}
        </main>

        {/* Right Side Panel (Verse Analysis) */}
        {showVersePanel && (
          <VerseAnalysisPanel 
            verse={selectedVerse} 
            data={verseAnalysis} 
            isLoading={loadingVerse} 
            error={verseError}
            bookName={selectedBook}
            chapterNumber={selectedChapter}
            onClose={() => setShowVersePanel(false)}
            onNavigate={handleNavigate}
            language={language}
            onRetry={() => selectedVerse && handleVerseClick(selectedVerse)}
          />
        )}
      </div>

      {/* Word Analysis Modal/Popover */}
      <WordStudyModal 
        data={wordAnalysis} 
        isLoading={loadingWord}
        error={wordError}
        position={wordModalPos}
        onClose={closeWordModal}
        language={language}
        onRetry={() => {
             closeWordModal();
        }}
      />

      {/* Deep Metadata Modal */}
      <MetadataModal 
        isOpen={metadataModalOpen}
        onClose={() => setMetadataModalOpen(false)}
        isLoading={loadingMetadata}
        error={metadataError}
        data={deepMetadata}
        initialTab={metadataActiveTab}
        book={selectedBook}
        language={language}
        onRetry={() => handleOpenMetadata(metadataActiveTab)}
      />

    </div>
  );
};

export default App;