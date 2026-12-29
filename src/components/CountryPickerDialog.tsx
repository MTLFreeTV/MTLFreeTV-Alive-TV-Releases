import React, { useState } from 'react';
import { X, Search, Check, Globe } from 'lucide-react';
import { Country } from '../types/iptv';

interface CountryPickerDialogProps {
  isOpen: boolean;
  onClose: () => void;
  countries: Country[];
  selectedCountry: Country;
  onSelectCountry: (country: Country) => void;
}

export const CountryPickerDialog: React.FC<CountryPickerDialogProps> = ({
  isOpen,
  onClose,
  countries,
  selectedCountry,
  onSelectCountry,
}) => {
  const [filterQuery, setFilterQuery] = useState('');

  if (!isOpen) return null;

  const filtered = countries.filter(
    (c) =>
      c.name.toLowerCase().includes(filterQuery.toLowerCase()) ||
      c.code.toLowerCase().includes(filterQuery.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div
        className="bg-zinc-900 border border-zinc-700/80 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Globe className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Select Region / Country</h3>
              <p className="text-[11px] text-zinc-400">Load broadcast feeds from iptv-org</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search */}
        <div className="p-3 border-b border-zinc-800/80 bg-zinc-950/40">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Search region or country..."
              autoFocus
              className="w-full bg-zinc-900 border border-zinc-700/60 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
            />
          </div>
        </div>

        {/* Countries List */}
        <div className="overflow-y-auto p-2 divide-y divide-zinc-800/40 flex-1 scrollbar-thin scrollbar-thumb-zinc-700">
          {filtered.map((country) => {
            const isSelected = country.code === selectedCountry.code;

            return (
              <button
                key={country.code}
                onClick={() => {
                  onSelectCountry(country);
                  onClose();
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-left ${
                  isSelected
                    ? 'bg-emerald-500/15 text-white font-medium'
                    : 'hover:bg-zinc-800/60 text-zinc-300'
                }`}
              >
                <span className="text-xl shrink-0 leading-none">{country.flag}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs sm:text-sm font-medium truncate">
                      {country.name}
                    </span>
                    <span className="text-[10px] font-mono uppercase text-zinc-500 px-1 py-0.2 bg-zinc-800 rounded">
                      {country.code}
                    </span>
                  </div>
                </div>

                {isSelected && (
                  <div className="w-5 h-5 rounded-full bg-emerald-500 text-zinc-950 flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </div>
                )}
              </button>
            );
          })}

          {filtered.length === 0 && (
            <div className="py-8 text-center text-xs text-zinc-500">
              No matching regions found.
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-zinc-800 bg-zinc-950/60 flex items-center justify-between text-[11px] text-zinc-500">
          <span>{countries.length} available international regions</span>
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
