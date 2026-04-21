import React, { useState, useRef, useEffect } from 'react';
import { Play, Pause, SkipBack, SkipForward, Loader2, Mic, Volume2, BookOpen, Layers, Zap, ChevronDown, GripHorizontal, X, Minimize2, Maximize2, Move } from 'lucide-react';
import { fetchTextAudio, fetchVerseAnalysis } from '../services/geminiService';
import { BibleVerse, Language, AudioExperienceMode, ChapterData } from '../types';
import { getTranslation } from '../constants';

interface AudioPlayerProps {
  verses: BibleVerse[];
  book: string;
  chapter: number;
  language: Language;
  chapterMetadata?: ChapterData['metadata'];
  onClose: () => void;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({ verses, book, chapter, language, chapterMetadata, onClose }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [statusText, setStatusText] = useState("");
  
  // View State
  const [viewMode, setViewMode] = useState<'normal' | 'minimized'>('normal');
  const [position, setPosition] = useState<{x: number, y: number}>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  
  const [voice, setVoice] = useState<'male' | 'female'>('male');
  const [mode, setMode] = useState<AudioExperienceMode>('scripture_only');
  const [isModeDropdownOpen, setIsModeDropdownOpen] = useState(false);
  const modeDropdownRef = useRef<HTMLDivElement>(null);
  
  const t = getTranslation(language);
  
  const [playlistCache, setPlaylistCache] = useState<Record<number, string[]>>({});
  const playlistCacheRef = useRef(playlistCache);
  playlistCacheRef.current = playlistCache;
  
  const [queueIndex, setQueueIndex] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeFetches = useRef<Map<number, Promise<string[] | null>>>(new Map());

  // Initialize Position
  useEffect(() => {
     const initialX = window.innerWidth - 400; // Default right margin
     const initialY = window.innerHeight - 200; // Default bottom margin
     setPosition({ x: Math.max(20, initialX), y: Math.max(100, initialY) });
  }, []);

  // Drag Logic with Bounds Checking
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      
      let newX = e.clientX - dragOffset.x;
      let newY = e.clientY - dragOffset.y;
      
      // Bounds check
      const width = 360;
      const height = viewMode === 'minimized' ? 50 : 200;
      if (newX < 0) newX = 0;
      if (newX + width > window.innerWidth) newX = window.innerWidth - width;
      if (newY < 0) newY = 0;
      if (newY + height > window.innerHeight) newY = window.innerHeight - height;

      setPosition({
        x: newX,
        y: newY
      });
    };
    
    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, dragOffset, viewMode]);

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setDragOffset({
      x: e.clientX - position.x,
      y: e.clientY - position.y
    });
  };

  // Reset everything when context changes
  useEffect(() => {
    setCurrentIndex(0);
    setQueueIndex(0);
    setIsPlaying(false);
    setIsLoading(false);
    setPlaylistCache(prev => {
        Object.values(prev).forEach((urls: string[]) => {
            urls.forEach(url => URL.revokeObjectURL(url));
        });
        return {};
    });
    activeFetches.current.clear();
  }, [book, chapter, language, mode, voice]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (modeDropdownRef.current && !modeDropdownRef.current.contains(event.target as Node)) {
        setIsModeDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // --- Generation Logic ---
  const generatePlaylistForVerse = async (index: number): Promise<string[]> => {
      if (index >= verses.length) return [];
      const verse = verses[index];
      const segments: string[] = [];

      if (mode === 'full_study' && index === 0 && chapterMetadata) {
         try {
             const introText = `Introduction to ${book}. Author: ${chapterMetadata.author}. Theme: ${chapterMetadata.keyThemes[0]}. ${chapterMetadata.overview.substring(0, 150)}...`;
             const introUrl = await fetchTextAudio(introText, voice, language, 'metadata');
             segments.push(introUrl);
         } catch (e) {}
      }

      if (mode === 'bilingual' || mode === 'full_study') {
          try {
              const origUrl = await fetchTextAudio(verse.originalText, voice, language, 'original');
              segments.push(origUrl);
          } catch (e) {}
      }

      try {
          const transUrl = await fetchTextAudio(verse.text, voice, language, 'translated');
          segments.push(transUrl);
      } catch (e) { return segments; }

      if (mode === 'full_study') {
          try {
              setStatusText("Analyzing...");
              const analysis = await fetchVerseAnalysis(book, chapter, verse.verseNumber, verse.text, language);
              const narrative = `Meaning: ${analysis.meaning}. Context: ${analysis.historicalBackground.substring(0, 150)}. Application: ${analysis.lifeApplication.substring(0, 150)}. Prayer: ${analysis.prayer}`;
              const analysisUrl = await fetchTextAudio(narrative, voice, language, 'analysis');
              segments.push(analysisUrl);
          } catch (e) {}
      }
      return segments;
  };

  const fetchVersePlaylist = async (index: number): Promise<string[] | null> => {
      if (playlistCacheRef.current[index]) return playlistCacheRef.current[index];
      if (activeFetches.current.has(index)) return activeFetches.current.get(index)!;

      const fetchPromise = generatePlaylistForVerse(index);
      activeFetches.current.set(index, fetchPromise);
      
      try {
          const result = await fetchPromise;
          activeFetches.current.delete(index);
          return result;
      } catch (e) {
          activeFetches.current.delete(index);
          return [];
      }
  };

  // --- Buffering & Playback Effects ---
  useEffect(() => {
      const lookahead = mode === 'full_study' ? 1 : 2;
      const bufferNext = async () => {
        for (let i = 1; i <= lookahead; i++) {
            const nextIdx = currentIndex + i;
            if (nextIdx < verses.length && !playlistCacheRef.current[nextIdx]) {
                fetchVersePlaylist(nextIdx).then(playlist => {
                    if (playlist && playlist.length > 0) {
                        setPlaylistCache(prev => ({ ...prev, [nextIdx]: playlist }));
                    }
                }).catch(() => {});
            }
        }
      };
      bufferNext();
  }, [currentIndex, mode, voice, verses.length]);

  useEffect(() => {
      let mounted = true;
      const playQueue = async () => {
          if (!audioRef.current || !isPlaying) {
              if (audioRef.current) audioRef.current.pause();
              return;
          }
          const currentPlaylist = playlistCache[currentIndex];
          if (currentPlaylist && currentPlaylist.length > 0) {
              const segmentUrl = currentPlaylist[queueIndex];
              if (!segmentUrl) { handleEnded(); return; }
              
              const currentSrc = audioRef.current.getAttribute('src');
              if (currentSrc !== segmentUrl) {
                  audioRef.current.src = segmentUrl;
                  try {
                      setStatusText(getSegmentLabel(queueIndex, mode, currentIndex));
                      await audioRef.current.play();
                  } catch (e: any) {
                      if (!e.message?.includes('interrupted')) setIsPlaying(false);
                  }
              } else if (audioRef.current.paused) {
                  try { await audioRef.current.play(); } catch (e) {}
              }
          } else {
              setIsLoading(true);
              setStatusText(mode === 'full_study' ? t.analyzing : t.buffering);
              try {
                  const newPlaylist = await fetchVersePlaylist(currentIndex);
                  if (mounted && newPlaylist && newPlaylist.length > 0) {
                      setPlaylistCache(prev => ({ ...prev, [currentIndex]: newPlaylist }));
                  } else if (mounted) { setIsPlaying(false); }
              } catch (e) { if (mounted) setIsPlaying(false); } 
              finally { if (mounted) setIsLoading(false); }
          }
      };
      playQueue();
      return () => { mounted = false; };
  }, [currentIndex, queueIndex, isPlaying, playlistCache[currentIndex]]);

  const handleEnded = () => {
      const currentPlaylist = playlistCache[currentIndex];
      if (!currentPlaylist) return;
      if (queueIndex < currentPlaylist.length - 1) {
          setQueueIndex(prev => prev + 1);
      } else if (currentIndex < verses.length - 1) {
          setCurrentIndex(prev => prev + 1);
          setQueueIndex(0);
      } else {
          setIsPlaying(false);
          setCurrentIndex(0);
          setQueueIndex(0);
      }
  };

  const getSegmentLabel = (qIdx: number, m: AudioExperienceMode, vIdx: number) => {
      if (m === 'scripture_only') return t.modeScripture;
      if (m === 'bilingual') return qIdx === 0 ? t.originalAudio : t.translatedAudio;
      if (m === 'full_study') {
          let idx = qIdx;
          if (vIdx === 0 && chapterMetadata) { if (idx === 0) return "Book Info"; idx--; }
          if (idx === 0) return t.originalAudio;
          if (idx === 1) return t.translatedAudio;
          return t.verseStudy;
      }
      return t.nowPlaying;
  };

  const handleModeSelect = (newMode: AudioExperienceMode) => {
    setMode(newMode);
    setIsModeDropdownOpen(false);
  };

  const progressPercent = (currentIndex / (verses.length - 1)) * 100;

  if (viewMode === 'minimized') {
      return (
         <div 
            className="fixed z-50 bg-white/90 backdrop-blur-xl rounded-full shadow-2xl border border-slate-200 flex items-center p-1 pr-4 gap-3 animate-in zoom-in-95 cursor-move"
            style={{ left: position.x, top: position.y }}
            onMouseDown={handleMouseDown}
         >
             <audio ref={audioRef} onEnded={handleEnded} preload="auto" />
             
             <div className="w-8 h-8 bg-slate-900 rounded-full flex items-center justify-center text-white shrink-0">
                 <Volume2 size={14} />
             </div>
             
             <div className="flex flex-col">
                 <span className="text-[10px] font-bold uppercase tracking-widest text-slate-800">{t.audioBible}</span>
                 <span className="text-[9px] font-medium text-slate-500">{book} {chapter}:{currentIndex + 1}</span>
             </div>

             <button 
                 onClick={() => setIsPlaying(!isPlaying)}
                 className="w-8 h-8 flex items-center justify-center rounded-full bg-amber-500 text-white hover:bg-amber-600 transition-colors ml-2"
             >
                 {isLoading ? <Loader2 size={14} className="animate-spin" /> : isPlaying ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
             </button>
             
             <div className="h-4 w-px bg-slate-200 mx-1"></div>
             
             <button onClick={() => setViewMode('normal')} className="text-slate-400 hover:text-slate-700">
                 <Maximize2 size={14} />
             </button>
             <button onClick={onClose} className="text-slate-400 hover:text-rose-500">
                 <X size={14} />
             </button>
         </div>
      );
  }

  return (
    <div 
        className="fixed z-50 w-[360px] bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-slate-200/50 flex flex-col ring-1 ring-black/5 transition-shadow animate-in fade-in zoom-in-95"
        style={{ left: position.x, top: position.y }}
    >
        <audio ref={audioRef} onEnded={handleEnded} preload="auto" />
        
        {/* Header / Handle */}
        <div 
            className="flex items-center justify-between px-3 py-2 border-b border-slate-100 cursor-move bg-slate-50/50 rounded-t-2xl"
            onMouseDown={handleMouseDown}
        >
            <div className="flex items-center gap-2 text-slate-400">
                <GripHorizontal size={14} />
                <span className="text-[10px] font-bold uppercase tracking-widest">Audio Player</span>
            </div>
            <div className="flex items-center gap-1">
                <button onClick={() => setViewMode('minimized')} className="p-1 hover:bg-slate-200 rounded text-slate-400 hover:text-slate-600"><Minimize2 size={12}/></button>
                <button onClick={onClose} className="p-1 hover:bg-rose-100 rounded text-slate-400 hover:text-rose-500"><X size={12}/></button>
            </div>
        </div>

        <div className="p-3 flex flex-col gap-3">
            {/* Top Row: Info & Progress */}
            <div className="flex items-center gap-3">
            <div className="bg-gradient-to-br from-amber-400 to-amber-600 w-8 h-8 rounded-full flex items-center justify-center text-white shadow-sm shrink-0">
                <BookOpen size={14} />
            </div>
            
            <div className="flex-1 flex flex-col justify-center">
                <div className="flex justify-between items-end mb-1">
                        <span className="text-[10px] font-bold text-slate-800 font-serif tracking-wide">
                            {book} {chapter}:{currentIndex + 1}
                        </span>
                        <span className={`text-[9px] font-bold uppercase tracking-widest ${isLoading ? 'text-amber-500 animate-pulse' : 'text-slate-400'}`}>
                            {isLoading ? statusText : isPlaying ? statusText : t.audioBible}
                        </span>
                </div>
                
                {/* Progress Bar */}
                <div className="relative h-1.5 bg-slate-200/60 rounded-full overflow-hidden cursor-pointer group">
                    <div className="absolute inset-0 w-full h-full opacity-0 group-hover:opacity-100 transition-opacity z-10">
                        <input 
                                type="range" min="0" max={verses.length - 1} value={currentIndex} 
                                onChange={(e) => { setCurrentIndex(parseInt(e.target.value)); setQueueIndex(0); }}
                                className="w-full h-full cursor-pointer opacity-0"
                        />
                    </div>
                    {/* Buffer Indicators */}
                    <div className="absolute inset-0 flex gap-[1px]">
                        {verses.map((_, idx) => (
                            <div key={idx} className={`flex-1 transition-colors duration-500 ${playlistCache[idx] ? 'bg-amber-300/40' : 'bg-transparent'}`} />
                        ))}
                    </div>
                    {/* Active Progress */}
                    <div className="absolute left-0 top-0 h-full bg-gradient-to-r from-amber-400 to-amber-500 transition-all duration-300 ease-out rounded-full" style={{ width: `${progressPercent}%` }} />
                </div>
            </div>
            </div>

            {/* Bottom Row: Controls */}
            <div className="flex items-center justify-between pt-1">
                
                {/* Left: Settings */}
                <div className="flex items-center gap-2">
                    <button 
                        onClick={() => setVoice(prev => prev === 'male' ? 'female' : 'male')}
                        className="px-2 py-1.5 h-7 text-[9px] font-bold uppercase tracking-wider rounded-lg bg-slate-50 border border-slate-200 text-slate-500 hover:bg-white hover:border-amber-300 hover:text-amber-700 transition-all flex items-center gap-1.5 shadow-sm"
                        title={voice === 'male' ? t.maleVoice : t.femaleVoice}
                    >
                        {voice === 'male' ? <Volume2 size={12} className="text-indigo-500"/> : <Mic size={12} className="text-rose-500"/>}
                        <span className="hidden xs:inline">{voice === 'male' ? 'Male' : 'Female'}</span>
                    </button>

                    <div className="relative" ref={modeDropdownRef}>
                        <button 
                            onClick={() => setIsModeDropdownOpen(!isModeDropdownOpen)}
                            className="px-2 py-1.5 h-7 text-[9px] font-bold uppercase tracking-wider rounded-lg bg-slate-50 border border-slate-200 text-slate-500 hover:bg-white hover:border-amber-300 hover:text-amber-700 transition-all flex items-center gap-1.5 shadow-sm"
                        >
                            {mode === 'scripture_only' ? <BookOpen size={12} className="text-blue-500"/> : mode === 'bilingual' ? <Layers size={12} className="text-amber-500"/> : <Zap size={12} className="text-purple-500"/>}
                            <span className="truncate max-w-[60px] sm:max-w-none">{mode === 'scripture_only' ? 'Scripture' : mode === 'bilingual' ? 'Bilingual' : 'Deep Dive'}</span>
                            <ChevronDown size={10} className={`transition-transform text-slate-400 ${isModeDropdownOpen ? 'rotate-180' : ''}`} />
                        </button>
                        
                        {isModeDropdownOpen && (
                            <div className="absolute top-full left-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-slate-100 z-50 overflow-hidden p-1 animate-in fade-in zoom-in-95 duration-200">
                                {[
                                    { id: 'scripture_only', icon: BookOpen, label: t.modeScripture, desc: "Translated text audio only", col: "blue" },
                                    { id: 'bilingual', icon: Layers, label: t.modeBilingual, desc: "Original Hebrew/Greek + Translation", col: "amber" },
                                    { id: 'full_study', icon: Zap, label: t.modeFullStudy, desc: "Intro, Text & Deep Analysis", col: "purple" }
                                ].map((opt) => (
                                    <button 
                                        key={opt.id} 
                                        onClick={() => handleModeSelect(opt.id as any)}
                                        className={`w-full text-left px-3 py-2 rounded-lg flex items-start gap-2.5 transition-all ${mode === opt.id ? `bg-${opt.col}-50 text-${opt.col}-900` : 'hover:bg-slate-50 text-slate-700'}`}
                                    >
                                        <opt.icon size={14} className={`mt-0.5 ${mode === opt.id ? `text-${opt.col}-600` : 'text-slate-400'}`} />
                                        <div>
                                            <span className="text-[10px] font-bold block mb-0.5">{opt.label}</span>
                                            <span className="text-[9px] opacity-60 block font-medium leading-tight">{opt.desc}</span>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Center: Playback */}
                <div className="flex items-center gap-2">
                <button onClick={() => currentIndex > 0 && setCurrentIndex(c => c - 1)} disabled={currentIndex === 0} className="p-1 text-slate-400 hover:text-slate-800 disabled:opacity-20 transition-colors hover:scale-110 transform">
                    <SkipBack size={18} fill="currentColor" />
                </button>

                <button 
                    onClick={() => setIsPlaying(!isPlaying)}
                    className={`w-9 h-9 flex items-center justify-center rounded-full transition-all shadow-md hover:scale-105 active:scale-95
                        ${isLoading 
                            ? 'bg-slate-100 text-slate-400' 
                            : isPlaying 
                                ? 'bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-amber-200' 
                                : 'bg-slate-900 text-white hover:bg-slate-800'
                        }`}
                >
                    {isLoading ? <Loader2 size={16} className="animate-spin" /> : isPlaying ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" className="ml-0.5" />}
                </button>

                <button onClick={() => currentIndex < verses.length - 1 && setCurrentIndex(c => c + 1)} disabled={currentIndex === verses.length - 1} className="p-1 text-slate-400 hover:text-slate-800 disabled:opacity-20 transition-colors hover:scale-110 transform">
                    <SkipForward size={18} fill="currentColor" />
                </button>
                </div>
            </div>
        </div>
    </div>
  );
};