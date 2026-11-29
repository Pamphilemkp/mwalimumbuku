"use client";

import { useState } from 'react';
import { useLanguage } from '@/src/i18n/LanguageContext';
import { Button } from '@/src/components/ui/button';
import { Textarea } from '@/src/components/ui/textarea';
import { CheckCircle2, AlertTriangle, Sparkles } from 'lucide-react';
import { applyAll as fixEverything, applyCorrection, findMisspellings, type Misspelling } from '@/lib/toolbox/spellcheck';

export default function SpellChecker() {
  const { t } = useLanguage();
  const [text, setText] = useState('');
  const [suggestions, setSuggestions] = useState<Misspelling[]>([]);
  const [checked, setChecked] = useState(false);

  const checkSpelling = () => {
    setSuggestions(findMisspellings(text));
    setChecked(true);
  };

  const applySuggestion = (suggestion: Misspelling) => {
    setText((prev) => applyCorrection(prev, suggestion.original, suggestion.replacement));
    setSuggestions((prev) => prev.filter((s) => s.original !== suggestion.original));
  };

  const applyAll = () => {
    setText((prev) => fixEverything(prev));
    setSuggestions([]);
  };

  return (
    <div className="space-y-4">
      <Textarea value={text} onChange={(e) => { setText(e.target.value); setChecked(false); }}
        placeholder={t.spellChecker.placeholder} rows={6} className="text-base" spellCheck />
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={checkSpelling} disabled={!text.trim()} className="gap-2">
          <Sparkles className="h-4 w-4" /> {t.spellChecker.check}
        </Button>
        {suggestions.length > 0 && (
          <Button variant="outline" onClick={applyAll} className="gap-2">
            <CheckCircle2 className="h-4 w-4" /> {t.spellChecker.fixAll} ({suggestions.length})
          </Button>
        )}
        {checked && suggestions.length === 0 && (
          <span className="flex items-center gap-1.5 text-sm text-primary">
            <CheckCircle2 className="h-4 w-4" /> {t.spellChecker.noErrors}
          </span>
        )}
      </div>
      {suggestions.length > 0 && (
        <div className="space-y-2">
          {suggestions.map((s) => (
            <div key={s.original} className="flex items-center justify-between rounded-lg border border-amber-500/20 bg-amber-500/5 px-4 py-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                <span className="text-sm">
                  <span className="line-through text-muted-foreground">{s.original}</span>{' → '}
                  <span className="font-medium text-foreground">{s.replacement}</span>
                </span>
              </div>
              <Button size="sm" variant="ghost" onClick={() => applySuggestion(s)}>{t.spellChecker.fix}</Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
