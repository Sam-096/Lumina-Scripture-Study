
import React, { useState, useEffect } from 'react';
import { X, User, Calendar, BookOpen, MapPin, Users, History, Anchor, Scale, MessageCircle, AlertTriangle, Library, Sparkles, ScrollText } from 'lucide-react';
import { DeepBookMetadata, Language } from '../types';
import { getTranslation } from '../constants';
import { Loader } from './Loader';

interface MetadataModalProps {
  isOpen: boolean;
  onClose: () => void;
  isLoading: boolean;
  error: string | null;
  data: DeepBookMetadata | null;
  initialTab: 'author' | 'date' | 'theme';
  book: string;
  language: Language;
  onRetry: () => void;
}

const formatText = (text: string) => {
  if (!text) return null;
  return text.split(/(\*\*.*?\*\*)/g).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index} className="font-bold text-slate-900 bg-amber-50 px-1 rounded">{part.slice(2, -2)}</strong>;
    }
    return <span key={index}>{part}</span>;
  });
};

export const MetadataModal: React.FC<MetadataModalProps> = ({ 
  isOpen, onClose, isLoading, error, data, initialTab, book, language, onRetry 
}) => {
  const [activeTab, setActiveTab] = useState<'author' | 'date' | 'theme'>(initialTab);
  const t = getTranslation(language);

  // Sync tab when prop changes
  useEffect(() => {
    if (isOpen) {
        setActiveTab(initialTab);
    }
  }, [initialTab, isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity" onClick={onClose} />
      
      <div className="relative bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-300 border border-slate-200 ring-1 ring-black/5">
        
        {/* Header */}
        <div className="bg-slate-900 text-white p-6 border-b border-slate-800 flex justify-between items-center shrink-0">
          <div>
              <h2 className="font-serif text-2xl font-bold flex items-center gap-3 text-amber-400">
                  <BookOpen size={24} />
                  {book}
              </h2>
              <p className="text-slate-400 text-sm mt-1 uppercase tracking-widest font-bold">Deep Background Analysis</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-800 rounded-full text-slate-400 hover:text-white transition-colors">
            <X size={24} />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-200 bg-slate-50 shrink-0 overflow-x-auto no-scrollbar">
            {[
                { id: 'author', label: t.authorBio, icon: User, color: 'text-blue-600' },
                { id: 'date', label: t.criticalDating, icon: Calendar, color: 'text-emerald-600' },
                { id: 'theme', label: t.keyThemes, icon: Anchor, color: 'text-amber-600' }
            ].map((tab) => (
                <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`flex-1 py-4 px-6 text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all whitespace-nowrap border-b-2
                        ${activeTab === tab.id 
                            ? `bg-white border-${tab.color.split('-')[1]} text-slate-900` 
                            : 'border-transparent text-slate-400 hover:text-slate-600 hover:bg-slate-100'}`}
                >
                    <tab.icon size={16} className={activeTab === tab.id ? tab.color : ''}/>
                    {tab.label}
                </button>
            ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto custom-scrollbar bg-white p-6 md:p-8">
            {isLoading ? (
                <div className="flex items-center justify-center h-64">
                    <Loader text={`Consulting Archives for ${book}...`} />
                </div>
            ) : error ? (
                <div className="flex flex-col items-center justify-center h-64 text-center">
                    <div className="bg-rose-100 p-4 rounded-full mb-4">
                        <AlertTriangle size={32} className="text-rose-500" />
                    </div>
                    <p className="text-slate-600 font-medium mb-4">{error}</p>
                    <button onClick={onRetry} className="px-6 py-2 bg-slate-900 text-white rounded-full text-xs font-bold uppercase tracking-wide">Retry Analysis</button>
                </div>
            ) : data ? (
                <div className="animate-fade-in-up space-y-8">
                    
                    {/* AUTHOR TAB */}
                    {activeTab === 'author' && (
                        <div className="space-y-8">
                            {/* Main Bio Card */}
                            <div className="bg-blue-50/50 p-6 rounded-2xl border border-blue-100">
                                <div className="flex items-start gap-4">
                                    <div className="bg-blue-100 p-3 rounded-xl text-blue-600 shrink-0">
                                        <User size={32} />
                                    </div>
                                    <div>
                                        <h3 className="text-xl font-serif font-bold text-slate-900 mb-2">{data.author.name}</h3>
                                        <p className="text-slate-700 leading-relaxed font-serif text-lg">{formatText(data.author.biography)}</p>
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                <InfoBox title="Location" icon={MapPin} content={data.author.location} color="amber" />
                                <InfoBox title="Audience" icon={Users} content={data.author.audience} color="indigo" />
                                <InfoBox title="Purpose" icon={MessageCircle} content={data.author.purpose} color="emerald" />
                                <InfoBox title="Written Works" icon={Library} content={data.author.totalWorks} color="violet" />
                            </div>

                            <div className="bg-indigo-50/50 p-6 rounded-2xl border border-indigo-100">
                                <h4 className="text-sm font-bold uppercase tracking-widest text-indigo-500 mb-3 flex items-center gap-2">
                                    <Sparkles size={16}/> Theological Perspective
                                </h4>
                                <p className="text-slate-700 leading-relaxed font-serif">{formatText(data.author.theologicalPerspective)}</p>
                            </div>

                            <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200">
                                <h4 className="text-sm font-bold uppercase tracking-widest text-slate-500 mb-4 flex items-center gap-2">
                                    <History size={16} className="text-purple-500"/> Contemporaries & Context
                                </h4>
                                <div className="space-y-4">
                                    <div className="pb-4 border-b border-slate-200">
                                        <span className="text-xs font-bold text-slate-400 uppercase block mb-1">Biblical Figures</span>
                                        <p className="text-slate-700">{formatText(data.author.biblicalFigures)}</p>
                                    </div>
                                    <div className="pb-4 border-b border-slate-200">
                                        <span className="text-xs font-bold text-slate-400 uppercase block mb-1">Historical Figures</span>
                                        <p className="text-slate-700">{formatText(data.author.historicalFigures)}</p>
                                    </div>
                                    <div>
                                        <span className="text-xs font-bold text-slate-400 uppercase block mb-1">Existing Scripture</span>
                                        <p className="text-slate-700 italic font-serif">{formatText(data.author.contemporaryScripture)}</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* DATE TAB */}
                    {activeTab === 'date' && (
                        <div className="space-y-8">
                            <div className="flex items-start gap-6">
                                <div className="hidden md:flex bg-emerald-100 p-4 rounded-2xl text-emerald-600 h-full flex-col items-center justify-center w-32 shrink-0 text-center">
                                    <Calendar size={32} className="mb-2"/>
                                    <span className="text-xs font-bold uppercase">Timeline</span>
                                </div>
                                <div className="space-y-6 flex-1">
                                    <div className="bg-emerald-50/50 p-6 rounded-2xl border border-emerald-100">
                                        <h3 className="font-serif text-xl font-bold text-slate-900 mb-3">Critical Dating</h3>
                                        <p className="text-slate-700 leading-relaxed text-lg font-serif">{formatText(data.date.dating)}</p>
                                    </div>
                                    
                                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                                        <h4 className="text-sm font-bold uppercase tracking-widest text-slate-500 mb-3 flex items-center gap-2">
                                            <ScrollText size={16} className="text-amber-500"/> Canonical Status
                                        </h4>
                                        <p className="text-slate-700 leading-relaxed">{formatText(data.date.canonicalStatus)}</p>
                                    </div>

                                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                                        <h4 className="text-sm font-bold uppercase tracking-widest text-slate-500 mb-3 flex items-center gap-2">
                                            <History size={16} className="text-emerald-500"/> Historical Context
                                        </h4>
                                        <p className="text-slate-700 leading-relaxed">{formatText(data.date.timeline)}</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* THEME TAB */}
                    {activeTab === 'theme' && (
                        <div className="space-y-8">
                            <div className="bg-gradient-to-br from-amber-50 to-orange-50 p-8 rounded-2xl border border-amber-100 text-center">
                                <Anchor size={40} className="text-amber-600 mx-auto mb-4 opacity-80"/>
                                <h3 className="font-serif text-2xl font-bold text-slate-900 mb-4">Main Message</h3>
                                <p className="text-xl font-serif italic text-slate-700 leading-relaxed max-w-2xl mx-auto">
                                    "{formatText(data.theme.mainMessage)}"
                                </p>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                                    <h4 className="text-sm font-bold uppercase tracking-widest text-slate-500 mb-4">Key Themes</h4>
                                    <ul className="space-y-3">
                                        {data.theme.chapterThemes.map((theme, idx) => (
                                            <li key={idx} className="flex items-start gap-3">
                                                <div className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-2 shrink-0"></div>
                                                <span className="text-slate-700">{formatText(theme)}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                                <div className="space-y-6">
                                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                                        <h4 className="text-sm font-bold uppercase tracking-widest text-slate-500 mb-4">Key Words</h4>
                                        <div className="flex flex-wrap gap-2">
                                            {data.theme.keyWords.map((word, idx) => (
                                                <span key={idx} className="px-3 py-1 bg-slate-100 text-slate-700 rounded-lg text-sm font-medium border border-slate-200">
                                                    {word}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                    
                                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                                        <h4 className="text-sm font-bold uppercase tracking-widest text-slate-500 mb-4 flex items-center gap-2">
                                            <MapPin size={16} className="text-rose-500"/> Significant Places
                                        </h4>
                                        <div className="flex flex-wrap gap-2">
                                            {data.theme.places?.length > 0 ? (
                                                data.theme.places.map((place, idx) => (
                                                    <span key={idx} className="px-3 py-1 bg-rose-50 text-rose-700 rounded-lg text-sm font-medium border border-rose-100 flex items-center gap-1">
                                                        {place}
                                                    </span>
                                                ))
                                            ) : (
                                                <span className="text-slate-400 italic text-sm">No specific places mentioned in this context.</span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                                 <h4 className="text-sm font-bold uppercase tracking-widest text-slate-500 mb-2">Key Verse</h4>
                                 <p className="font-serif italic text-slate-800 bg-slate-50 p-4 rounded-lg border-l-4 border-amber-400">
                                     "{data.theme.keyVerse}"
                                 </p>
                            </div>
                            
                            {/* Theological Soundness */}
                             <div className="bg-slate-800 p-6 rounded-2xl shadow-lg relative overflow-hidden">
                                <div className="absolute top-0 right-0 -mt-4 -mr-4 w-32 h-32 bg-indigo-500/20 rounded-full blur-3xl"></div>
                                <h4 className="text-sm font-bold uppercase tracking-widest text-indigo-300 mb-3 flex items-center gap-2 relative z-10">
                                    <Scale size={16} /> Theological Soundness
                                </h4>
                                <p className="text-slate-300 leading-relaxed font-serif relative z-10">
                                    {formatText(data.theme.theologicalSoundness)}
                                </p>
                             </div>

                        </div>
                    )}

                </div>
            ) : null}
        </div>
      </div>
    </div>
  );
};

const InfoBox: React.FC<{ title: string; icon: any; content: string; color: string }> = ({ title, icon: Icon, content, color }) => (
    <div className={`bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:border-${color}-300 transition-colors`}>
        <h4 className="text-sm font-bold uppercase tracking-widest text-slate-500 mb-3 flex items-center gap-2">
            <Icon size={16} className={`text-${color}-500`}/> {title}
        </h4>
        <p className="text-slate-700 leading-relaxed">{formatText(content)}</p>
    </div>
);