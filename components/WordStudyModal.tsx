import React, { useEffect, useState, useRef } from 'react';
import { X, ScrollText, BookOpen, GitFork, Languages, Volume2, Loader2, Square, Scale, PenTool, Binary, AlertTriangle, Minimize2, Maximize, Minus, Plus, Type, GripHorizontal, ArrowDownRight, ArrowUpLeft, ArrowUpRight, ArrowDownLeft } from 'lucide-react';
import { WordAnalysis, Language } from '../types';
import { fetchWordAudio } from '../services/geminiService';
import { getTranslation } from '../constants';

interface WordStudyModalProps {
  data: WordAnalysis | null;
  isLoading: boolean;
  error?: string | null;
  onClose: () => void;
  position: DOMRect | null;
  language: Language;
  onRetry?: () => void;
}

type ViewState = 'normal' | 'minimized' | 'maximized';

const formatText = (text: string) => {
  if (!text) return null;
  return text.split(/(\*\*.*?\*\*)/g).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index} className="font-bold text-slate-900 bg-indigo-50 px-1 rounded">{part.slice(2, -2)}</strong>;
    }
    return <span key={index}>{part}</span>;
  });
};

export const WordStudyModal: React.FC<WordStudyModalProps> = ({ data, isLoading, error, onClose, position, language, onRetry }) => {
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioCache, setAudioCache] = useState<string | null>(null);
  const [viewState, setViewState] = useState<ViewState>('normal');
  const [panelFontSize, setPanelFontSize] = useState(14); // Default base font size
  
  // Drag State
  const [windowPos, setWindowPos] = useState<{x: number, y: number}>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  // Resize State
  const [size, setSize] = useState({ width: 450, height: 500 });
  const [resizeDir, setResizeDir] = useState<string | null>(null);
  
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const t = getTranslation(language);

  // Reset logic when data changes
  useEffect(() => {
    setAudioCache(null);
    setIsPlaying(false);
    setIsLoadingAudio(false);
    setViewState('normal');
    stopAudio();
  }, [data]);

  useEffect(() => {
    return () => stopAudio();
  }, []);

  // Initialize position logic (runs when position prop updates, but respects subsequent drags)
  useEffect(() => {
    if (!position) {
        // Center if no position provided
        setWindowPos({ x: window.innerWidth / 2 - 225, y: window.innerHeight / 2 - 300 });
        return;
    }
    
    // Calculate smart position near word
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;
    const MODAL_WIDTH = 450; 
    const MODAL_HEIGHT = 500;
    const GAP = 12;

    let left = position.left + (position.width / 2) - (MODAL_WIDTH / 2);
    left = Math.max(20, Math.min(left, viewportWidth - MODAL_WIDTH - 20));
    
    let top = position.bottom + GAP;
    if (top + MODAL_HEIGHT > viewportHeight) {
        // If it doesn't fit below, try above
        if (position.top - MODAL_HEIGHT - GAP > 0) {
            top = position.top - MODAL_HEIGHT - GAP;
        } else {
            // If it doesn't fit above either, center Y
             top = (viewportHeight - MODAL_HEIGHT) / 2;
        }
    }
    setWindowPos({ x: left, y: top });

  }, [position]);

  // Drag & Resize Listeners with Bounds Checking
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (viewState === 'maximized') return;

      if (isDragging) {
        let newX = e.clientX - dragOffset.x;
        let newY = e.clientY - dragOffset.y;
        
        const width = size.width;
        const height = 50; // Minimal visible height check
        if (newX < 0) newX = 0;
        if (newX + width > window.innerWidth) newX = window.innerWidth - width;
        if (newY < 0) newY = 0;
        if (newY + height > window.innerHeight) newY = window.innerHeight - height;

        setWindowPos({ x: newX, y: newY });
      }

      if (resizeDir) {
         const minW = 320;
         const minH = 400;
         
         const rightEdge = windowPos.x + size.width;
         const bottomEdge = windowPos.y + size.height;

         let newX = windowPos.x;
         let newY = windowPos.y;
         let newW = size.width;
         let newH = size.height;

         if (resizeDir.includes('n')) {
             if (e.clientY < bottomEdge - minH) {
                 newY = e.clientY;
                 newH = bottomEdge - e.clientY;
             }
         }
         if (resizeDir.includes('s')) {
             newH = Math.max(minH, e.clientY - windowPos.y);
         }
         if (resizeDir.includes('w')) {
             if (e.clientX < rightEdge - minW) {
                 newX = e.clientX;
                 newW = rightEdge - e.clientX;
             }
         }
         if (resizeDir.includes('e')) {
             newW = Math.max(minW, e.clientX - windowPos.x);
         }

         setSize({ width: newW, height: newH });
         setWindowPos({ x: newX, y: newY });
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
  }, [isDragging, resizeDir, dragOffset, viewState, windowPos.x, windowPos.y, size.width, size.height]);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (viewState === 'maximized') return;
    setIsDragging(true);
    setDragOffset({
      x: e.clientX - windowPos.x,
      y: e.clientY - windowPos.y
    });
  };

  const startResize = (e: React.MouseEvent, dir: string) => {
    e.stopPropagation();
    e.preventDefault();
    setResizeDir(dir);
  };

  const stopAudio = () => {
    if (sourceRef.current) { try { sourceRef.current.stop(); } catch (e) {} sourceRef.current = null; }
    if (audioCtxRef.current) { try { audioCtxRef.current.close(); } catch (e) {} audioCtxRef.current = null; }
    setIsPlaying(false);
  };

  const handleToggleAudio = async () => {
    if (!data?.originalWord) return;
    if (isPlaying) { stopAudio(); return; }
    setIsLoadingAudio(true);
    try {
      let base64 = audioCache;
      if (!base64) { base64 = await fetchWordAudio(data.originalWord); setAudioCache(base64); }
      if (!base64) throw new Error("No audio");
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      audioCtxRef.current = ctx;
      const audioBuffer = await decodeAudioData(decode(base64), ctx, 24000, 1);
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);
      sourceRef.current = source;
      source.onended = () => { setIsPlaying(false); ctx.close(); audioCtxRef.current = null; };
      source.start(0);
      setIsLoadingAudio(false);
      setIsPlaying(true);
    } catch (e) { setIsLoadingAudio(false); setIsPlaying(false); }
  };

  const adjustFontSize = (delta: number) => {
    setPanelFontSize(prev => Math.min(Math.max(prev + delta, 12), 28));
  };

  const shouldRender = isLoading || data || error;
  if (!shouldRender) return null;

  // Render Minimized State
  if (viewState === 'minimized') {
    return (
      <div className="fixed bottom-4 left-4 z-[60] animate-in slide-in-from-bottom-10 fade-in duration-300">
         <div className="bg-indigo-600 text-white rounded-full shadow-2xl flex items-center p-1 pl-4 pr-1 border border-indigo-400">
            <div className="flex items-center gap-2 mr-4 cursor-pointer" onClick={() => setViewState('normal')}>
               <BookOpen size={14} className="text-indigo-200" />
               <span className="text-xs font-bold font-serif tracking-wide">{data?.originalWord || data?.word || t.loading}</span>
            </div>
            <div className="flex items-center gap-1">
               <button onClick={() => setViewState('normal')} className="p-1.5 hover:bg-indigo-500 rounded-full transition-colors" title="Restore">
                   <Minimize2 size={14} />
               </button>
               <button onClick={onClose} className="p-1.5 hover:bg-indigo-500 rounded-full text-indigo-200 hover:text-white transition-colors" title={t.close}>
                   <X size={14} />
               </button>
            </div>
         </div>
      </div>
    );
  }

  // Calculate Styles based on ViewState
  const style: React.CSSProperties = viewState === 'maximized' 
  ? {
      position: 'fixed', inset: 0, width: '100%', height: '100%', zIndex: 60, borderRadius: 0
  } 
  : {
      position: 'fixed', 
      left: windowPos.x, 
      top: windowPos.y, 
      width: `${size.width}px`,
      height: `${size.height}px`, // Use dynamic height state if needed, or max-height
      zIndex: 60, 
      maxHeight: '85vh', // Allow resize but cap at viewport
      borderRadius: '1rem'
  };

  return (
    <>
      <div 
        style={style} 
        className="bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col font-sans text-slate-800 animate-in fade-in zoom-in-95 duration-200 ring-1 ring-black/5 transition-shadow"
      >
        
        {/* Header */}
        <div 
            className={`px-4 py-3 flex justify-between items-center shrink-0 ${error ? 'bg-rose-50' : 'bg-indigo-600 text-white'} ${viewState !== 'maximized' ? 'cursor-move' : ''}`}
            onMouseDown={handleMouseDown}
        >
          <div className="flex items-center gap-3">
             <GripHorizontal size={16} className={error ? 'text-rose-300' : 'text-indigo-400'} />
             <div className="flex items-center gap-2">
                {!data && !error && <div className="w-2 h-2 rounded-full bg-white animate-pulse"></div>}
                <span className={`text-xs font-bold tracking-widest uppercase ${error ? 'text-rose-500' : 'text-indigo-100'}`}>{t.lexicon}</span>
             </div>
          </div>
          
          <div className="flex items-center gap-0.5" onMouseDown={e => e.stopPropagation()}>
              {/* Font Controls */}
              <div className={`flex items-center rounded-lg p-0.5 gap-0.5 border mr-2 ${error ? 'bg-rose-100 border-rose-200' : 'bg-indigo-500/50 border-indigo-400'}`}>
                <button onClick={() => adjustFontSize(-1)} className={`p-1 rounded hover:bg-black/10 transition-colors ${error ? 'text-rose-500' : 'text-indigo-200 hover:text-white'}`}><Minus size={12} /></button>
                <span className={`text-[10px] font-bold px-1 ${error ? 'text-rose-500' : 'text-indigo-200'}`}><Type size={12} /></span>
                <button onClick={() => adjustFontSize(1)} className={`p-1 rounded hover:bg-black/10 transition-colors ${error ? 'text-rose-500' : 'text-indigo-200 hover:text-white'}`}><Plus size={12} /></button>
             </div>

              <button onClick={() => setViewState('minimized')} className={`p-1 rounded hover:bg-indigo-500/50 transition-colors ${error ? 'text-rose-400' : 'text-indigo-200 hover:text-white'}`} title="Minimize">
                  <Minus size={16} />
              </button>
              <button onClick={() => setViewState(prev => prev === 'normal' ? 'maximized' : 'normal')} className={`p-1 rounded hover:bg-indigo-500/50 transition-colors ${error ? 'text-rose-400' : 'text-indigo-200 hover:text-white'}`} title={viewState === 'maximized' ? "Restore" : "Maximize"}>
                  {viewState === 'maximized' ? <Minimize2 size={16} /> : <Maximize size={16} />}
              </button>
              <button onClick={onClose} className={`p-1 rounded hover:bg-indigo-500/50 transition-colors ${error ? 'hover:bg-rose-200 text-rose-400' : 'hover:bg-indigo-500 text-indigo-200 hover:text-white'}`} title={t.close}>
                  <X size={16} />
              </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto custom-scrollbar relative bg-slate-50/50 flex-1" style={{ fontSize: `${panelFontSize}px` }}>
          {isLoading ? (
            <div className="space-y-5 animate-pulse">
              <div className="h-8 bg-slate-200 rounded w-1/2"></div>
              <div className="h-32 bg-slate-100 rounded-xl w-full border border-slate-200"></div>
              <div className="space-y-2">
                  <div className="h-4 bg-slate-100 rounded w-full"></div>
                  <div className="h-4 bg-slate-100 rounded w-3/4"></div>
              </div>
            </div>
          ) : error ? (
             <div className="text-center py-8">
                <div className="bg-rose-50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm">
                   <AlertTriangle size={32} className="text-rose-500" />
                </div>
                <p className="text-sm font-medium text-slate-600 mb-4">Analysis Unavailable</p>
                {onRetry && (
                    <button onClick={onRetry} className="px-4 py-2 bg-white border border-slate-200 hover:border-indigo-300 text-slate-800 rounded-full text-xs font-bold uppercase tracking-wide transition-all shadow-sm">Retry</button>
                )}
             </div>
          ) : data ? (
            <div className="space-y-6">
              
              {/* Title Row */}
              <div className="flex justify-between items-end border-b border-slate-200 pb-4">
                  <h3 className="text-[2em] font-serif font-bold text-slate-900 leading-tight">{data.word}</h3>
                  <span className="text-[0.7em] font-bold px-2 py-1 bg-indigo-50 text-indigo-600 rounded uppercase tracking-wider border border-indigo-100 mb-1 shadow-sm whitespace-nowrap">
                    {data.partOfSpeech}
                  </span>
              </div>
              
              <div className={`grid gap-6 ${viewState === 'maximized' ? 'md:grid-cols-2' : 'grid-cols-1'}`}>
                  {/* Left Column (if maximized) or Top */}
                  <div className="space-y-6">
                      {/* Original Language Card - Vibrant */}
                      <div className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-xl border border-orange-100 p-5 relative overflow-hidden group shadow-sm hover:shadow-md transition-all">
                          <div className="absolute -top-4 -right-4 opacity-[0.07] rotate-12 transition-transform group-hover:rotate-0 duration-700">
                              <BookOpen size={120} className="text-orange-900" />
                          </div>
                          <div className="relative z-10 text-center space-y-4">
                              <div className="text-[3em] font-serif text-orange-900 py-2 drop-shadow-sm leading-tight">{data.originalWord}</div>
                              <div className="flex items-center justify-center gap-3 bg-white/60 backdrop-blur-sm rounded-lg p-2 border border-white/50 mx-4 shadow-sm">
                                  <div className="text-right px-2 border-r border-orange-200">
                                    <span className="text-[0.7em] text-orange-800/50 font-bold uppercase block">{t.phonetic}</span>
                                    <span className="text-[1em] font-serif italic text-orange-900">{data.pronunciation}</span>
                                  </div>
                                  <button 
                                    onClick={handleToggleAudio}
                                    disabled={isLoadingAudio}
                                    className="w-8 h-8 flex items-center justify-center rounded-full bg-orange-100 text-orange-700 hover:bg-orange-500 hover:text-white transition-all shadow-sm active:scale-95"
                                  >
                                    {isLoadingAudio ? <Loader2 size={14} className="animate-spin"/> : isPlaying ? <Square size={12} fill="currentColor" /> : <Volume2 size={14} />}
                                  </button>
                              </div>
                          </div>
                      </div>
                      
                      {/* Definition */}
                      <div className="prose prose-sm max-w-none">
                        <h4 className="text-[0.8em] font-bold text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-2">
                            <ScrollText size={14} className="text-indigo-500"/> {t.definition}
                        </h4>
                        <p className="text-slate-700 font-medium leading-relaxed bg-white p-4 rounded-xl border border-slate-200 shadow-sm text-[1em]">
                          {formatText(data.definition)}
                        </p>
                      </div>
                  </div>

                  {/* Right Column (if maximized) or Bottom */}
                  <div className="space-y-6">
                      {/* Morphology Grid */}
                      <div>
                          <h4 className="text-[0.8em] font-bold text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                            <Languages size={14} className="text-emerald-500" /> {t.morphology}
                          </h4>
                          <div className="grid grid-cols-1 gap-2">
                            <div className="bg-white rounded-xl border border-slate-200 p-3 flex justify-between items-center shadow-sm hover:border-emerald-300 transition-colors">
                                <div className="flex items-center gap-2">
                                    <GitFork size={14} className="text-emerald-500"/>
                                    <span className="text-[0.8em] font-bold text-slate-500 uppercase">{t.rootWord}</span>
                                </div>
                                <span className="font-serif font-bold text-slate-900 text-[1.2em]">{data.rootWord}</span>
                            </div>
                            
                            {data.etymology && (
                                <div className="bg-white rounded-xl border border-slate-200 p-3 hover:border-blue-300 transition-colors shadow-sm">
                                    <div className="flex items-center gap-2 mb-1">
                                        <Binary size={12} className="text-blue-400"/>
                                        <span className="text-[0.7em] font-bold text-slate-400 uppercase">{t.etymology}</span>
                                    </div>
                                    <p className="text-[0.85em] text-slate-600 leading-relaxed">{formatText(data.etymology)}</p>
                                </div>
                            )}

                            <div className="bg-slate-100 p-3 rounded-xl border border-slate-200 mt-1">
                                <p className="text-[0.85em] text-slate-800 font-mono leading-relaxed">
                                    {formatText(data.morphology || data.grammar)}
                                </p>
                            </div>
                          </div>
                      </div>

                      {/* Syntax */}
                      {data.syntax && (
                          <div>
                              <h4 className="text-[0.8em] font-bold text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-2">
                                <PenTool size={14} className="text-cyan-500"/> {t.syntax}
                              </h4>
                              <div className="p-4 bg-cyan-50 rounded-xl border border-cyan-100 text-cyan-900 text-[0.85em] leading-relaxed shadow-sm">
                                  {formatText(data.syntax)}
                              </div>
                          </div>
                      )}
                  </div>
              </div>

              {/* Deep Dive */}
              {data.theologicalAnalysis && (
                  <div className="bg-slate-800 p-5 rounded-xl shadow-lg border border-slate-700 relative overflow-hidden">
                    <div className="absolute top-0 right-0 -mt-4 -mr-4 w-24 h-24 bg-indigo-500/20 rounded-full blur-xl"></div>
                    <div className="flex items-center gap-2 text-indigo-300 mb-3 relative z-10">
                      <Scale size={14} />
                      <span className="text-[0.8em] font-bold uppercase tracking-widest">{t.criticalStudy}</span>
                    </div>
                    <p className="text-[0.95em] text-slate-300 leading-relaxed font-serif relative z-10">
                        {formatText(data.theologicalAnalysis)}
                    </p>
                  </div>
              )}
            </div>
          ) : null}
        </div>

        {/* 4-Corner Resize Handles */}
        {viewState === 'normal' && (
          <>
             {/* Top Left */}
             <div className="absolute top-0 left-0 p-1 cursor-nw-resize text-indigo-300 hover:text-indigo-600 z-20" onMouseDown={(e) => startResize(e, 'nw')}>
                 <ArrowUpLeft size={16} />
             </div>
             {/* Top Right */}
             <div className="absolute top-0 right-0 p-1 cursor-ne-resize text-indigo-300 hover:text-indigo-600 z-20" onMouseDown={(e) => startResize(e, 'ne')}>
                 <ArrowUpRight size={16} />
             </div>
             {/* Bottom Left */}
             <div className="absolute bottom-0 left-0 p-1 cursor-sw-resize text-indigo-300 hover:text-indigo-600 z-20" onMouseDown={(e) => startResize(e, 'sw')}>
                 <ArrowDownLeft size={16} />
             </div>
             {/* Bottom Right */}
             <div className="absolute bottom-0 right-0 p-1 cursor-se-resize text-indigo-300 hover:text-indigo-600 z-20" onMouseDown={(e) => startResize(e, 'se')}>
                 <ArrowDownRight size={16} />
             </div>
          </>
        )}
      </div>
    </>
  );
};

function decode(base64: string) {
  const cleanBase64 = base64.replace(/\s/g, '');
  const binaryString = atob(cleanBase64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) { bytes[i] = binaryString.charCodeAt(i); }
  return bytes;
}

async function decodeAudioData(data: Uint8Array, ctx: AudioContext, sampleRate: number, numChannels: number): Promise<AudioBuffer> {
  let alignedData = data;
  if (data.byteLength % 2 !== 0) alignedData = data.slice(0, data.byteLength - 1);
  const dataInt16 = new Int16Array(alignedData.buffer, alignedData.byteOffset, alignedData.byteLength / 2);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) { channelData[i] = dataInt16[i * numChannels + channel] / 32768.0; }
  }
  return buffer;
}