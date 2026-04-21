import React, { useState, useMemo } from 'react';
import { X, Search, Globe } from 'lucide-react';
import { SUPPORTED_LANGUAGES, getTranslation } from '../constants';
import { Language } from '../types';

interface LanguageSelectorProps {
  currentLanguage: Language;
  onSelect: (lang: Language) => void;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({ currentLanguage, onSelect }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const t = getTranslation(currentLanguage);

  const filteredLanguages = useMemo(() => {
    return SUPPORTED_LANGUAGES.filter(lang => 
      lang.name.toLowerCase().includes(search.toLowerCase()) || 
      lang.code.toLowerCase().includes(search.toLowerCase())
    );
  }, [search]);

  const handleSelect = (code: Language) => {
    onSelect(code);
    setIsOpen(false);
    setSearch('');
  };

  return (
    <>
      <button 
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 transition-colors text-slate-300 hover:text-white group border border-slate-700 hover:border-slate-600 shadow-inner"
        title={t.selectLanguage}
      >
        <Globe size={14} className="text-amber-400 group-hover:text-amber-300 transition-colors"/>
        <span className="text-[10px] font-bold uppercase hidden md:inline tracking-wider">{currentLanguage}</span>
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity" onClick={() => setIsOpen(false)} />
          
          <div className="relative bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[75vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-300 border border-slate-200 ring-1 ring-black/5">
            {/* Header */}
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h2 className="font-serif text-xl font-bold text-slate-900 flex items-center gap-2">
                <Globe size={22} className="text-amber-500"/>
                {t.selectLanguage}
              </h2>
              <button onClick={() => setIsOpen(false)} className="p-2 hover:bg-white rounded-full transition-colors text-slate-400 hover:text-rose-500 shadow-sm hover:shadow">
                <X size={20} />
              </button>
            </div>

            {/* Search */}
            <div className="p-5 bg-white">
              <div className="relative group">
                <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-amber-500 transition-colors" />
                <input
                  type="text"
                  placeholder={t.searchLanguages}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all text-sm font-medium placeholder:text-slate-400"
                  autoFocus
                />
              </div>
            </div>

            {/* Grid */}
            <div className="flex-1 overflow-y-auto p-5 custom-scrollbar bg-slate-50/50">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {filteredLanguages.map(lang => (
                  <button
                    key={lang.code}
                    onClick={() => handleSelect(lang.code)}
                    className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all duration-200 group ${
                      currentLanguage === lang.code 
                        ? 'bg-amber-50 border-amber-300 shadow-sm ring-1 ring-amber-200' 
                        : 'bg-white border-slate-200 hover:border-amber-200 hover:bg-white hover:shadow-md hover:-translate-y-0.5'
                    }`}
                  >
                    <span className="text-2xl filter grayscale group-hover:grayscale-0 transition-all duration-300">{lang.flag}</span>
                    <div className="min-w-0">
                      <span className={`block text-sm font-bold truncate ${
                        currentLanguage === lang.code ? 'text-amber-900' : 'text-slate-700 group-hover:text-slate-900'
                      }`}>
                        {lang.name}
                      </span>
                      <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider group-hover:text-amber-500 transition-colors">
                        {lang.code}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
            
            <div className="p-3 bg-slate-100 text-center text-[10px] text-slate-500 uppercase tracking-widest border-t border-slate-200 font-bold">
               {SUPPORTED_LANGUAGES.length} Languages Supported
            </div>
          </div>
        </div>
      )}
    </>
  );
};