import React from 'react';
import { X, Clock, FileText, BookMarked, Trash2 } from 'lucide-react';
import { WordHistoryItem, Language } from '../types';
import { getTranslation } from '../constants';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  history: WordHistoryItem[];
  onSelect: (item: WordHistoryItem) => void;
  onClear: () => void;
  language: Language;
}

export const HistorySidebar: React.FC<Props> = ({ isOpen, onClose, history, onSelect, onClear, language }) => {
  const t = getTranslation(language);
  
  return (
    <>
      {isOpen && (
        <div className="fixed inset-0 bg-stone-900/20 backdrop-blur-sm z-40" onClick={onClose} />
      )}
      
      <div className={`fixed inset-y-0 left-0 w-full sm:w-80 bg-white shadow-2xl z-50 transform transition-transform duration-300 cubic-bezier(0.4, 0, 0.2, 1) ${isOpen ? 'translate-x-0' : '-translate-x-full'} border-r border-stone-200 flex flex-col`}>
        {/* Header */}
        <div className="p-5 border-b border-stone-100 flex justify-between items-center bg-stone-50/50">
             <h2 className="font-serif font-bold text-lg text-stone-800 flex items-center gap-2">
                <Clock size={18} className="text-amber-600"/> 
                {t.history}
             </h2>
             <button onClick={onClose} className="p-1 hover:bg-stone-200 rounded-full text-stone-400 transition-colors"><X size={18} /></button>
        </div>
        
        {/* List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar">
            {history.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-64 text-stone-300 space-y-4">
                    <div className="bg-stone-50 p-4 rounded-full">
                        <BookMarked size={32} className="opacity-50" />
                    </div>
                    <div className="text-center">
                        <p className="text-sm font-bold text-stone-500 mb-1">{t.noHistory}</p>
                        <p className="text-xs text-stone-400">{t.clickToAnalyze}</p>
                    </div>
                </div>
            ) : (
                history.map(item => (
                    <button 
                        key={item.id}
                        onClick={() => onSelect(item)}
                        className="w-full text-left p-4 rounded-xl bg-white border border-stone-100 hover:border-amber-200 hover:shadow-md transition-all group relative overflow-hidden"
                    >
                        <div className="absolute top-0 left-0 w-1 h-full bg-amber-400 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                        <div className="flex justify-between items-start mb-1">
                            <span className="font-bold text-stone-800 text-lg font-serif group-hover:text-amber-800 transition-colors">{item.analysis.word}</span>
                            <span className="text-[10px] font-serif font-bold text-amber-700 bg-amber-50 px-2 py-1 rounded-full border border-amber-100">
                                {item.analysis.originalWord}
                            </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-stone-400 mb-2 font-medium uppercase tracking-wide">
                             <FileText size={12} />
                             <span>{item.book} {item.chapter}:{item.verse}</span>
                        </div>
                        <div className="text-xs text-stone-500 line-clamp-2 leading-relaxed">
                            {item.analysis.contextualMeaning}
                        </div>
                    </button>
                ))
            )}
        </div>
        
        {/* Footer */}
        {history.length > 0 && (
            <div className="p-4 border-t border-stone-100 bg-stone-50">
                <button 
                    onClick={onClear}
                    className="w-full py-3 flex items-center justify-center gap-2 text-xs font-bold text-stone-500 hover:text-red-600 hover:bg-red-50 uppercase tracking-widest transition-all border border-stone-200 hover:border-red-200 rounded-lg"
                >
                    <Trash2 size={14} />
                    {t.clearHistory}
                </button>
            </div>
        )}
      </div>
    </>
  );
};