"use client";

import { useState, useCallback } from 'react';
import { useLanguage } from '@/src/i18n/LanguageContext';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Volume2 } from 'lucide-react';
import { cn } from '@/src/lib/utils';
import SpeechToText from './SpeechToText';
import { calculate as evaluate } from '@/lib/toolbox/calculator';
import { appendText, spokenToExpression } from '@/lib/toolbox/speech';

export default function VocalCalculator() {
  const { t, lang } = useLanguage();
  const [expression, setExpression] = useState('');
  const [result, setResult] = useState<string | null>(null);
  const [history, setHistory] = useState<{ expr: string; res: string }[]>([]);

  const [failed, setFailed] = useState(false);

  const calculate = useCallback(() => {
    const outcome = evaluate(expression);
    if (!outcome.ok) {
      if (outcome.reason === 'empty') return;
      setFailed(true);
      setResult(t.calculator.error);
      return;
    }
    setFailed(false);
    setResult(outcome.text);
    setHistory((prev) => [{ expr: expression, res: outcome.text }, ...prev.slice(0, 9)]);
  }, [expression, t]);

  const speak = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang === 'fr' ? 'fr-FR' : 'en-US';
    speechSynthesis.speak(utterance);
  };

  const handleVoiceInput = useCallback((text: string) => {
    const parsed = spokenToExpression(text);
    if (!parsed) return;
    setExpression((prev) => appendText(prev, parsed));
    setResult(null);
    setFailed(false);
  }, []);

  const appendToExpression = (val: string) => { setExpression((prev) => prev + val); setResult(null); setFailed(false); };

  const buttons = [['7','8','9','÷'],['4','5','6','×'],['1','2','3','-'],['0','.','(','+'],[')',  '%','C','=']];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
        <div className="rounded-xl bg-muted p-4 text-right space-y-1">
          <p className="text-sm text-muted-foreground min-h-[20px]">{expression || '0'}</p>
          {result !== null && (
            <div className="flex items-center justify-between">
              {failed ? <span /> : (
                <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={t.calculator.resultIs} onClick={() => speak(`${t.calculator.resultIs} ${result}`)}>
                  <Volume2 className="h-4 w-4 text-primary" />
                </Button>
              )}
              <p role="status" className={cn('font-bold text-foreground', failed ? 'text-lg text-destructive' : 'text-3xl')}>{result}</p>
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Input value={expression} onChange={(e) => { setExpression(e.target.value); setResult(null); setFailed(false); }}
            placeholder="Ex: 25 + 30 × 2" inputMode="decimal" autoComplete="off" className="flex-1" onKeyDown={(e) => e.key === 'Enter' && calculate()} />
          <SpeechToText onResult={handleVoiceInput} compact language={lang === 'fr' ? 'fr-FR' : 'en-US'} />
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {buttons.flat().map((btn) => (
            <Button key={btn}
              variant={btn === '=' ? 'default' : btn === 'C' ? 'destructive' : /[÷×+\-]/.test(btn) ? 'secondary' : 'outline'}
              className={cn('h-12 text-lg font-medium', btn === '=' && 'bg-primary')}
              onClick={() => { if (btn === 'C') { setExpression(''); setResult(null); setFailed(false); } else if (btn === '=') calculate(); else appendToExpression(btn); }}>
              {btn}
            </Button>
          ))}
        </div>
      </div>
      {history.length > 0 && (
        <div className="space-y-1">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t.calculator.history}</h4>
          {history.map((h, i) => (
            <div key={i} className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-1.5 text-sm">
              <span className="text-muted-foreground">{h.expr}</span>
              <span className="font-medium text-foreground">= {h.res}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
