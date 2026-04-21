import React, { useState, useRef, useEffect } from 'react';
import { VerseAnalysis, BibleVerse, Language } from '../types';
import { BookOpen, Globe, Heart, Scale, Lightbulb, Sparkles, Link as LinkIcon, Volume2, Square, Loader2, AlertTriangle, RefreshCw, X, MapPin, History, Landmark, PenTool, MessageCircle, Users, Coins, Gavel, Pickaxe, Maximize, Minimize2, Minus, Plus, Type, GripHorizontal, ArrowDownRight, ArrowUpLeft, ArrowUpRight, ArrowDownLeft } from 'lucide-react';
import { Loader } from './Loader';
import { BIBLE_BOOKS, getTranslation } from '../constants';
import { fetchTextAudio } from '../services/geminiService';
import { base64ToUint8Array, pcmToWav } from '../utils/audioHelpers';

interface Props {
  verse: BibleVerse | null;
  data: VerseAnalysis | null;
  isLoading: boolean;
  error?: string | null;
  bookName: string;
  chapterNumber: number;
  language: Language;
  onClose: () => void;
  onNavigate: (book: string, chapter: number) => void;
  onRetry?: () => void;
}

type ViewState = 'normal' | 'minimized' | 'maximized';

const formatText = (text: string) => {
  if (!text) return null;
  return text.split(/(\*\*.*?\*\*)/g).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index} className="font-bold text-slate-900 bg-amber-100/50 px-0.5 rounded">{part.slice(2, -2)}</strong>;
    }
    return <span key={index}>{part}</span>;
  });
};

export const VerseAnalysisPanel: React.FC<Props> = ({ verse, data, isLoading, error, bookName, chapterNumber, language, onClose, onNavigate, onRetry }) => {
  const [activeTab, setActiveTab] = useState<'context' | 'background' | 'refs' | 'apply'>('context');
  const [isPlayingReadout, setIsPlayingReadout] = useState(false);
  const [loadingReadout, setLoadingReadout] = useState(false);
  const [viewState, setViewState] = useState<ViewState>('normal');
  const [panelFontSize, setPanelFontSize] = useState(14); // Default base font size
  
  // Drag State
  const [position, setPosition] = useState<{x: number, y: number}>({ x: window.innerWidth - 850, y: 80 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  // Resize State
  const [size, setSize] = useState({ width: 800, height: 600 });
  const [resizeDir, setResizeDir] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const t = getTranslation(language);

  useEffect(() => {
    return () => {
        if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current = null;
        }
    };
  }, [verse]);

  // Initialize position on mount (responsive)
  useEffect(() => {
     const width = window.innerWidth;
     // If we have a wide screen (e.g. > 1440px), place it in the right whitespace
     if (width > 1600) {
         setPosition({ x: width - 840, y: 90 });
     } else {
         // Otherwise overlay on the right side but keep visible
         setPosition({ x: Math.max(20, width - 820), y: 90 });
     }
  }, []);

  // Drag & Resize Logic
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (viewState === 'maximized') return;

      if (isDragging) {
        let newX = e.clientX - dragOffset.x;
        let newY = e.clientY - dragOffset.y;
        
        const windowWidth = window.innerWidth;
        const windowHeight = window.innerHeight;
        
        if (newX < 0) newX = 0;
        if (newX + 100 > windowWidth) newX = windowWidth - 100; 
        if (newY < 0) newY = 0;
        if (newY + 40 > windowHeight) newY = windowHeight - 40;

        setPosition({ x: newX, y: newY });
      }

      if (resizeDir) {
        const minW = 400;
        const minH = 300;
        
        // Capture boundaries based on current position/size
        const rightEdge = position.x + size.width;
        const bottomEdge = position.y + size.height;

        let newX = position.x;
        let newY = position.y;
        let newW = size.width;
        let newH = size.height;

        // Calculate new dimensions/position based on direction
        if (resizeDir.includes('n')) { // Top
            if (e.clientY < bottomEdge - minH) {
                newY = e.clientY;
                newH = bottomEdge - e.clientY;
            }
        }
        if (resizeDir.includes('s')) { // Bottom
            newH = Math.max(minH, e.clientY - position.y);
        }
        if (resizeDir.includes('w')) { // Left
            if (e.clientX < rightEdge - minW) {
                newX = e.clientX;
                newW = rightEdge - e.clientX;
            }
        }
        if (resizeDir.includes('e')) { // Right
            newW = Math.max(minW, e.clientX - position.x);
        }

        setSize({ width: newW, height: newH });
        setPosition({ x: newX, y: newY });
      }
    };
    
    const handleMouseUp = () => {
      setIsDragging(false);
      setResizeDir(null);
    };

    if (isDragging || resizeDir) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, resizeDir, dragOffset, viewState, position.x, position.y, size.width, size.height]);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (viewState === 'maximized') return;
    setIsDragging(true);
    setDragOffset({
      x: e.clientX - position.x,
      y: e.clientY - position.y
    });
  };

  const startResize = (e: React.MouseEvent, dir: string) => {
    e.stopPropagation();
    e.preventDefault();
    setResizeDir(dir);
  };

  const adjustFontSize = (delta: number) => {
    setPanelFontSize(prev => Math.min(Math.max(prev + delta, 12), 28));
  };

  if (!verse) return null;

  const handleRefClick = (refStr: string) => {
    const lastSpaceIndex = refStr.lastIndexOf(' ');
    if (lastSpaceIndex === -1) return;
    const bookPart = refStr.substring(0, lastSpaceIndex).trim();
    const numbersPart = refStr.substring(lastSpaceIndex + 1).trim();
    const foundBook = BIBLE_BOOKS.find(b => b.toLowerCase() === bookPart.toLowerCase());
    if (foundBook && numbersPart.includes(':')) {
        const [chapterStr] = numbersPart.split(':');
        const chapter = parseInt(chapterStr);
        if (!isNaN(chapter)) onNavigate(foundBook, chapter);
    }
  };

  const toggleReadAnalysis = async () => {
      if (isPlayingReadout) {
          if (audioRef.current) audioRef.current.pause();
          setIsPlayingReadout(false);
          return;
      }
      if (!data) return;
      setLoadingReadout(true);
      try {
          const narrative = `Analysis of ${bookName} ${chapterNumber}:${verse.verseNumber}. Scripture: ${verse.text}. Meaning: ${data.meaning}. Exegetical: ${data.exegeticalInterpretation}. Historical: ${data.historicalBackground}. Cultural: ${data.culturalBackground}. Life Application: ${data.lifeApplication}. Prayer: ${data.prayer}.`;
          const base64 = await fetchTextAudio(narrative, 'male', language, 'analysis');
          const url = URL.createObjectURL(pcmToWav(base64ToUint8Array(base64)));
          
          if (!audioRef.current) {
              audioRef.current = new Audio();
              audioRef.current.onended = () => setIsPlayingReadout(false);
          }
          audioRef.current.src = url;
          await audioRef.current.play();
          setIsPlayingReadout(true);
      } catch (e) { console.error(e); } finally { setLoadingReadout(false); }
  };

  if (viewState === 'minimized') {
      return (
          <div className="fixed bottom-4 right-4 z-50 animate-in slide-in-from-bottom-10 fade-in duration-300">
              <div className="bg-slate-900 text-white rounded-full shadow-2xl flex items-center p-1 pl-4 pr-1 border border-slate-700">
                  <div className="flex items-center gap-2 mr-4 cursor-pointer" onClick={() => setViewState('normal')}>
                      <Sparkles size={14} className="text-amber-400" />
                      <span className="text-xs font-bold font-serif tracking-wide">{bookName} {chapterNumber}:{verse.verseNumber}</span>
                  </div>
                  <div className="flex items-center gap-1">
                      <button onClick={() => setViewState('normal')} className="p-1.5 hover:bg-slate-700 rounded-full transition-colors" title="Restore">
                          <Minimize2 size={14} />
                      </button>
                      <button onClick={onClose} className="p-1.5 hover:bg-slate-700 rounded-full text-slate-400 hover:text-rose-400 transition-colors" title={t.close}>
                          <X size={14} />
                      </button>
                  </div>
              </div>
          </div>
      );
  }

  // View Styles
  const style: React.CSSProperties = viewState === 'maximized' 
    ? { 
        position: 'fixed', 
        inset: 0, 
        width: '100%', 
        height: '100%', 
        borderRadius: 0 
      }
    : {
        position: 'fixed',
        left: position.x,
        top: position.y,
        width: `${size.width}px`,
        height: `${size.height}px`,
        maxWidth: '98vw',
        maxHeight: '95vh',
        borderRadius: '1rem'
      };

  return (
    <div 
        style={style}
        className="bg-white shadow-2xl z-50 flex flex-col overflow-hidden ring-1 ring-black/10"
    >
      
      {/* Header with Drag Handle */}
      <div 
        className={`bg-slate-900 text-white px-4 py-3 flex justify-between items-center shrink-0 shadow-md z-10 ${viewState !== 'maximized' ? 'cursor-move' : ''}`}
        onMouseDown={handleMouseDown}
      >
        <div className="flex items-center gap-3">
            <GripHorizontal size={16} className="text-slate-600" />
            <div>
                <h2 className="font-serif text-sm font-bold flex items-center gap-2 text-amber-400">
                    <Sparkles size={14} />
                    {t.verseStudy}
                </h2>
            </div>
        </div>
        
        <div className="flex items-center gap-2">
             {/* Font Controls */}
             <div className="flex items-center bg-slate-800 rounded-lg p-0.5 gap-0.5 border border-slate-700 mr-2" onMouseDown={e => e.stopPropagation()}>
                <button onClick={() => adjustFontSize(-1)} className="p-1 rounded hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"><Minus size={12} /></button>
                <span className="text-[10px] text-slate-400 font-bold px-1"><Type size={12} /></span>
                <button onClick={() => adjustFontSize(1)} className="p-1 rounded hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"><Plus size={12} /></button>
             </div>

             {data && !isLoading && !error && (
                <button 
                    onClick={(e) => { e.stopPropagation(); toggleReadAnalysis(); }}
                    disabled={loadingReadout}
                    className="hidden sm:flex items-center gap-2 px-2 py-1 rounded-full bg-slate-800 border border-slate-700 hover:border-amber-500 text-slate-300 hover:text-white transition-all shadow-sm text-[10px] font-bold uppercase tracking-wider mr-2"
                >
                    {loadingReadout ? <Loader2 size={10} className="animate-spin" /> : isPlayingReadout ? <Square size={10} fill="currentColor" /> : <Volume2 size={12} />}
                    <span>Read</span>
                </button>
             )}
             
             {/* Controls */}
             <div className="flex items-center bg-slate-800 rounded-lg p-0.5 gap-0.5 border border-slate-700" onMouseDown={e => e.stopPropagation()}>
                 <button 
                    onClick={() => setViewState('minimized')} 
                    className="p-1 rounded hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
                 >
                    <Minus size={14} />
                 </button>
                 
                 <button 
                    onClick={() => setViewState(prev => prev === 'normal' ? 'maximized' : 'normal')} 
                    className="p-1 rounded hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
                 >
                    {viewState === 'maximized' ? <Minimize2 size={14} /> : <Maximize size={14} />}
                 </button>

                 <button 
                    onClick={onClose} 
                    className="p-1 rounded hover:bg-rose-900/50 text-slate-400 hover:text-rose-400 transition-colors"
                 >
                     <X size={14} />
                 </button>
             </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto relative custom-scrollbar bg-slate-50" style={{ fontSize: `${panelFontSize}px` }}>
        {isLoading ? (
            <div className="h-full flex items-center justify-center">
                <Loader text={t.consulting} />
            </div>
        ) : error ? (
             <div className="h-full flex flex-col items-center justify-center p-8 text-center">
                 <div className="bg-rose-100 p-4 rounded-full mb-4 shadow-md">
                    <AlertTriangle size={32} className="text-rose-500" />
                 </div>
                 <h3 className="text-lg font-bold text-slate-800 mb-2">Insight Unavailable</h3>
                 <p className="text-slate-500 mb-6 max-w-xs text-sm">
                     {error.includes('429') ? "The archives are busy. Please wait a moment." : "Unable to retrieve the scrolls."}
                 </p>
                 {onRetry && (
                     <button onClick={onRetry} className="flex items-center gap-2 px-6 py-2 bg-slate-900 text-white rounded-full hover:shadow-lg transition-all text-xs font-bold uppercase tracking-widest hover:scale-105">
                        <RefreshCw size={14} /> Try Again
                     </button>
                 )}
             </div>
        ) : data ? (
          <div className="p-6 pb-24 space-y-8">
            
            {/* Core Verse Card */}
            <div className="bg-gradient-to-br from-white to-amber-50 p-6 rounded-2xl border border-amber-100 shadow-md relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-32 h-32 bg-amber-100 rounded-full blur-3xl -mr-16 -mt-16 opacity-50"></div>
                <p className="font-serif text-[1.2em] text-slate-800 leading-relaxed italic relative z-10">
                    "{verse.text}"
                </p>
                <div className="mt-5 pt-4 border-t border-amber-200/50 relative z-10">
                    <p className="text-slate-700 font-sans leading-relaxed">
                        <span className="font-bold text-amber-600 uppercase text-xs tracking-widest block mb-1 flex items-center gap-1"><Sparkles size={10}/> {t.coreMeaning}</span> 
                        {formatText(data.meaning)}
                    </p>
                </div>
            </div>

            {/* Tabs Navigation */}
            <div className="flex p-1.5 bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto no-scrollbar gap-1">
                {[
                    { id: 'context', label: t.context, icon: BookOpen, color: 'text-blue-600' },
                    { id: 'background', label: t.background, icon: History, color: 'text-amber-600' },
                    { id: 'refs', label: t.refs, icon: LinkIcon, color: 'text-purple-600' },
                    { id: 'apply', label: t.application, icon: Heart, color: 'text-emerald-600' }
                ].map((tab) => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id as any)}
                        className={`flex-1 py-2.5 px-3 rounded-lg text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all whitespace-nowrap border
                            ${activeTab === tab.id 
                                ? 'bg-slate-50 border-slate-200 text-slate-900 shadow-sm translate-y-[1px]' 
                                : 'border-transparent text-slate-400 hover:text-slate-600 hover:bg-slate-50'}`}
                    >
                        <tab.icon size={14} className={activeTab === tab.id ? tab.color : ''}/>
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Tab Content */}
            <div className="space-y-6 animate-fade-in-up">

                {activeTab === 'context' && (
                    <>
                        <Section title={t.exegetical} icon={<Scale size={16} />} content={data.exegeticalInterpretation} color="blue" />
                        <Section title={t.theological} icon={<Landmark size={16} />} content={data.theologicalStand} color="indigo" />
                        {data.figuresOfSpeech.length > 0 && (
                             <div className="space-y-3">
                                <h4 className="text-xs font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2 ml-1 mb-2">
                                    <Lightbulb size={14} className="text-yellow-500"/> {t.figuresOfSpeech}
                                </h4>
                                {data.figuresOfSpeech.map((fig, idx) => (
                                    <div key={idx} className="bg-white p-4 rounded-xl border-l-4 border-yellow-400 shadow-sm">
                                        <span className="font-serif font-bold text-slate-900 text-[1.1em] block mb-1">"{formatText(fig.phrase)}"</span>
                                        <span className="text-slate-600 block mb-2 leading-relaxed">{formatText(fig.meaning)}</span>
                                        <span className="text-[10px] text-yellow-600 font-bold uppercase tracking-widest block">{formatText(fig.reason)}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </>
                )}

                {activeTab === 'background' && (
                    <div className="grid grid-cols-1 gap-4">
                        {[
                            { t: t.historicalBg, c: data.historicalBackground, i: History, col: 'amber' },
                            { t: t.culturalBg, c: data.culturalBackground, i: Globe, col: 'orange' },
                            { t: t.geographicalBg, c: data.geographicalBackground, i: MapPin, col: 'green' },
                            { t: t.politicalBg, c: data.politicalBackground, i: Gavel, col: 'red' },
                            { t: t.economicBg, c: data.economicBackground, i: Coins, col: 'emerald' },
                            { t: t.religiousBg, c: data.religiousBackground, i: BookOpen, col: 'violet' },
                            { t: t.socialBg, c: data.socialBackground, i: Users, col: 'blue' },
                            { t: t.literatureBg, c: data.literatureBackground, i: PenTool, col: 'cyan' },
                            { t: t.archeologicalBg, c: data.archeologicalBackground, i: Pickaxe, col: 'stone' },
                            { t: t.philosophicalBg, c: data.philosophicalBackground, i: Lightbulb, col: 'yellow' }
                        ].map((bg, idx) => (
                             bg.c && (
                                <div key={idx} className={`bg-white p-5 rounded-xl border-l-4 border-${bg.col}-400 shadow-sm hover:shadow-md transition-shadow`}>
                                    <div className={`flex items-center gap-2 mb-2 text-${bg.col}-600`}>
                                        <bg.i size={16} />
                                        <h5 className="text-xs font-bold uppercase tracking-widest text-slate-500">{bg.t}</h5>
                                    </div>
                                    <p className="text-slate-700 leading-relaxed">{formatText(bg.c)}</p>
                                </div>
                             )
                        ))}
                    </div>
                )}

                {activeTab === 'refs' && (
                    <div className="space-y-4">
                        {data.crossReferences && data.crossReferences.length > 0 ? (
                            data.crossReferences.map((ref, idx) => (
                                <div key={idx} className="bg-white border border-slate-200 rounded-xl p-4 hover:border-purple-400 hover:shadow-md transition-all group">
                                    <div className="flex justify-between items-center mb-2">
                                        <button 
                                            onClick={() => handleRefClick(ref.reference)}
                                            className="font-bold font-serif text-purple-700 group-hover:text-purple-600 flex items-center gap-1 transition-colors text-[1.1em]"
                                        >
                                            {ref.reference} <LinkIcon size={14} />
                                        </button>
                                        <span className="text-[10px] text-purple-400 font-bold uppercase bg-purple-50 px-2 py-1 rounded-md">Connected</span>
                                    </div>
                                    <p className="font-serif text-slate-600 italic mb-3 pl-3 border-l-2 border-purple-100">"{formatText(ref.text)}"</p>
                                    <p className="text-[0.9em] text-slate-500 border-t border-slate-50 pt-2">{formatText(ref.connection)}</p>
                                </div>
                            ))
                        ) : (
                             <div className="text-center py-10 text-slate-400 italic">No cross-references identified.</div>
                        )}
                    </div>
                )}

                {activeTab === 'apply' && (
                    <>
                        <Section title={t.personalReflection} icon={<MessageCircle size={16} />} content={data.personalReflection} italic color="rose" />
                        <Section title={t.lifeApplication} icon={<Globe size={16} />} content={data.lifeApplication} color="emerald" />
                        
                        <div className="bg-gradient-to-br from-slate-800 to-slate-900 text-amber-50 p-6 rounded-2xl shadow-xl mt-8 relative overflow-hidden border border-slate-700">
                            <div className="absolute top-0 right-0 -mt-4 -mr-4 w-32 h-32 bg-amber-500/20 rounded-full blur-3xl"></div>
                            <h4 className="font-serif text-[1.1em] mb-4 flex items-center gap-2 text-amber-400 relative z-10">
                                <Sparkles size={16} /> {t.prayer}
                            </h4>
                            <p className="font-serif italic leading-loose text-slate-200 relative z-10 opacity-90 text-[1.1em]">
                                "{formatText(data.prayer)}"
                            </p>
                        </div>
                    </>
                )}
            </div>
          </div>
        ) : null}
      </div>

      {/* 4-Corner Resize Handles */}
      {viewState === 'normal' && (
          <>
            {/* Top Left */}
            <div 
                className="absolute top-0 left-0 p-1 cursor-nw-resize text-slate-400 hover:text-amber-500 z-20"
                onMouseDown={(e) => startResize(e, 'nw')}
            >
               <ArrowUpLeft size={16} />
            </div>
            {/* Top Right */}
            <div 
                className="absolute top-0 right-0 p-1 cursor-ne-resize text-slate-400 hover:text-amber-500 z-20"
                onMouseDown={(e) => startResize(e, 'ne')}
            >
               <ArrowUpRight size={16} />
            </div>
            {/* Bottom Left */}
            <div 
                className="absolute bottom-0 left-0 p-1 cursor-sw-resize text-slate-400 hover:text-amber-500 z-20"
                onMouseDown={(e) => startResize(e, 'sw')}
            >
               <ArrowDownLeft size={16} />
            </div>
            {/* Bottom Right */}
            <div 
                className="absolute bottom-0 right-0 p-1 cursor-se-resize text-slate-400 hover:text-amber-500 z-20"
                onMouseDown={(e) => startResize(e, 'se')}
            >
               <ArrowDownRight size={16} />
            </div>
          </>
      )}
    </div>
  );
};

const Section: React.FC<{ title: string; icon: React.ReactNode; content: string; italic?: boolean, color: string }> = ({ title, icon, content, italic, color }) => (
    <div className={`bg-white p-5 rounded-xl border-t-4 border-${color}-500 shadow-sm hover:shadow-md transition-shadow`}>
        <h4 className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-3 flex items-center gap-2">
            <span className={`text-${color}-600`}>{icon}</span>
            {title}
        </h4>
        <div className={`text-slate-700 leading-relaxed ${italic ? 'italic font-serif' : ''}`}>
            {formatText(content)}
        </div>
    </div>
);