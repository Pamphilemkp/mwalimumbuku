"use client";

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { useNavigate } from '@/src/lib/next-router';
import { useAuth } from '@/src/hooks/useAuth';
import { MessageCircleQuestion, X } from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { useTickets } from '@/src/hooks/useSupport';
import SupportChat from './SupportChat';
import NewTicketDialog from './NewTicketDialog';
import { cn } from '@/src/lib/utils';
import { useLanguage } from '@/src/i18n/LanguageContext';

const STATUS_LABEL: Record<string, string> = {
  open: 'Ouvert', pending: 'En attente', replied: 'Répondu', resolved: 'Résolu', closed: 'Fermé',
};
const PRIORITY_DOT: Record<string, string> = {
  low: 'bg-muted', normal: 'bg-primary', high: 'bg-orange-500', urgent: 'bg-destructive',
};

export default function SupportWidget() {
  const { tr, tx } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const pathname = usePathname();
  // Tickets are only fetched while the panel is open, so closed widgets cost no requests.
  const { tickets } = useTickets(false, open);
  // Dashboard screens have the bottom navigation bar on phones and tablets; keep the button above it.
  const inApp = pathname.includes('/dashboard');

  if (!user) return null;

  const active = tickets.find((t) => t.id === activeId);

  return (
    <>
      <button
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'fixed right-3 z-50 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform active:scale-95 motion-reduce:transition-none lg:bottom-5 lg:right-5 lg:h-14 lg:w-14 lg:hover:scale-105',
          inApp ? 'bottom-[calc(4.75rem+env(safe-area-inset-bottom))]' : 'bottom-[calc(1rem+env(safe-area-inset-bottom))]',
        )}
        aria-label={tr("Contactez-nous", "Contact us")}
      >
        {open ? <X className="h-6 w-6" /> : <MessageCircleQuestion className="h-6 w-6" />}
      </button>

      {open && (
        <div className={cn(
          'fixed inset-x-2 z-50 flex flex-col rounded-2xl border border-border bg-card shadow-2xl sm:inset-x-auto sm:right-5 sm:w-96 lg:bottom-24',
          'h-[min(70dvh,600px)]',
          inApp ? 'bottom-[calc(8rem+env(safe-area-inset-bottom))]' : 'bottom-[calc(5rem+env(safe-area-inset-bottom))]'
        )}>
          <div className="flex items-center justify-between border-b border-border p-3">
            <div>
              <p className="font-semibold text-foreground text-sm">{tr("Contactez-nous", "Contact us")}</p>
              <p className="text-[11px] text-muted-foreground">{tr("Support en temps réel", "Real-time support")}</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/dashboard/support')}>{tr("Ouvrir", "Open")}</Button>
          </div>

          {active ? (
            <>
              <div className="flex items-center gap-2 border-b border-border px-3 py-2">
                <button onClick={() => setActiveId(null)} className="min-h-11 text-xs text-primary">{tr("← Retour", "← Back")}</button>
                <span className="text-xs font-medium truncate">{active.subject}</span>
              </div>
              <div className="flex-1 overflow-hidden">
                <SupportChat ticket={active} />
              </div>
            </>
          ) : (
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              <NewTicketDialog onCreated={(id) => setActiveId(id)}>
                <Button className="w-full" size="sm">{tr("+ Nouvelle demande", "+ New request")}</Button>
              </NewTicketDialog>
              {tickets.length === 0 && (
                <p className="py-6 text-center text-xs text-muted-foreground">{tr("Aucun ticket. Posez votre première question !", "No tickets. Ask your first question!")}</p>
              )}
              {tickets.map((t) => (
                <button key={t.id} onClick={() => setActiveId(t.id)}
                  className="w-full rounded-lg border border-border p-2 text-left hover:bg-muted">
                  <div className="flex items-center gap-2">
                    <span className={cn('h-2 w-2 rounded-full', PRIORITY_DOT[t.priority])} />
                    <p className="flex-1 truncate text-sm font-medium">{t.subject}</p>
                    <span className="text-[10px] text-muted-foreground">{tx(STATUS_LABEL[t.status])}</span>
                  </div>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                    {new Date(t.last_message_at).toLocaleString()}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
