"use client";

import { useCallback, useState } from 'react';
import { Bell } from 'lucide-react';
import { useAuth } from '@/src/hooks/useAuth';
import { supabase } from '@/src/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLanguage } from '@/src/i18n/LanguageContext';
import { cn } from '@/src/lib/utils';
import { Button } from '@/src/components/ui/button';
import { useRealtime } from '@/src/hooks/useRealtime';

export default function NotificationBell() {
  const { user } = useAuth();
  const { lang } = useLanguage();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);

  const refreshNotifications = useCallback(() => void qc.invalidateQueries({ queryKey: ['notifications'] }), [qc]);
  const live = useRealtime('notifications', user ? [{ table: 'notifications', filter: `user_id=eq.${user.id}` }] : [], refreshNotifications, !!user);

  const { data: notifications } = useQuery({
    queryKey: ['notifications', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('notifications')
        .select('id, title, message, type, is_read, created_at')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) throw error;
      return data;
    },
    enabled: !!user,
    // Live updates arrive through the channel below; the poll is the fallback when it is down.
    refetchInterval: live ? 120000 : 30000,
  });

  // The badge counts every unread notification, not only the 20 shown in the list.
  const { data: unreadTotal } = useQuery({
    queryKey: ['notifications', 'unread-count', user?.id],
    queryFn: async () => {
      const { count, error } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', user!.id).eq('is_read', false);
      if (error) throw error;
      return count ?? 0;
    },
    enabled: !!user,
    refetchInterval: live ? 120000 : 30000,
  });

  const markRead = useMutation({
    mutationFn: async (id: string) => {
      await supabase.from('notifications').update({ is_read: true }).eq('id', id);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllRead = useMutation({
    mutationFn: async () => {
      await supabase.from('notifications').update({ is_read: true }).eq('user_id', user!.id).eq('is_read', false);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const unreadCount = unreadTotal ?? notifications?.filter(n => !n.is_read).length ?? 0;

  const typeColors: Record<string, string> = {
    assignment: 'bg-primary/10 text-primary',
    due_date: 'bg-amber-500/10 text-amber-600',
    past_due: 'bg-destructive/10 text-destructive',
    enrollment: 'bg-accent/10 text-accent',
    info: 'bg-muted text-muted-foreground',
  };

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        title={live ? (lang === 'fr' ? 'Mises à jour en direct' : 'Live updates') : (lang === 'fr' ? 'Mise à jour toutes les 30 secondes' : 'Refreshes every 30 seconds')}
        aria-label={lang === 'fr' ? 'Notifications' : 'Notifications'}
        aria-expanded={open}
        className="relative flex h-11 w-11 items-center justify-center rounded-full hover:bg-muted active:bg-muted transition-colors"
      >
        <Bell className="h-5 w-5 text-muted-foreground" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div role="dialog" aria-label="Notifications" className="fixed inset-x-2 top-[calc(3.75rem+env(safe-area-inset-top))] z-50 max-h-[calc(100dvh-5rem)] overflow-hidden rounded-2xl border border-border bg-card shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <h3 className="font-display font-semibold text-foreground text-sm">
                {lang === 'fr' ? 'Notifications' : 'Notifications'}
              </h3>
              {unreadCount > 0 && (
                <Button variant="ghost" size="sm" className="h-9 text-xs" onClick={() => markAllRead.mutate()}>
                  {lang === 'fr' ? 'Tout marquer lu' : 'Mark all read'}
                </Button>
              )}
            </div>
            <div className="max-h-[min(20rem,calc(100dvh-10rem))] overflow-y-auto overscroll-contain">
              {!notifications?.length ? (
                <p className="p-4 text-sm text-muted-foreground text-center">
                  {lang === 'fr' ? 'Aucune notification' : 'No notifications'}
                </p>
              ) : (
                notifications.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => { if (!n.is_read) markRead.mutate(n.id); }}
                    className={cn(
                      'min-h-11 w-full text-left px-4 py-3 border-b border-border/50 hover:bg-muted/50 transition-colors',
                      !n.is_read && 'bg-primary/[0.03]'
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <span className={cn('mt-0.5 inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium', typeColors[n.type] || typeColors.info)}>
                        {n.type}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className={cn('text-sm text-foreground', !n.is_read && 'font-medium')}>{n.title}</p>
                        <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{n.message}</p>
                        <p className="text-[10px] text-muted-foreground/60 mt-1">
                          {new Date(n.created_at).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                      {!n.is_read && <span className="mt-1 h-2 w-2 rounded-full bg-primary shrink-0" />}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
