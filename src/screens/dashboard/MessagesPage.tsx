"use client";

import { useState, useEffect, useRef, useCallback } from 'react';
import { sendMessageAction } from '@/features/portals/actions';
import { missingSchema } from '@/lib/portals/schema';
import { useAuth } from '@/src/hooks/useAuth';
import { useLanguage } from '@/src/i18n/LanguageContext';
import { supabase } from '@/src/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/src/components/ui/button';
import { Textarea } from '@/src/components/ui/textarea';
import { Input } from '@/src/components/ui/input';
import { Skeleton } from '@/src/components/ui/skeleton';
import { toast } from '@/src/components/ui/sonner';
import { Send, MessageCircle, User, Search, ArrowLeft } from 'lucide-react';
import { cn } from '@/src/lib/utils';
import { formatDistanceToNow } from 'date-fns';
import { fr, enUS } from 'date-fns/locale';
import { errorMessage } from '@/src/lib/errors';
import { useRealtime } from '@/src/hooks/useRealtime';
import { useDelayedFlag } from '@/src/components/ui/loading';

export default function MessagesPage() {
  const { user } = useAuth();
  const { t, lang } = useLanguage();
  const dateLocale = lang === 'fr' ? fr : enUS;
  const qc = useQueryClient();
  const [selectedContact, setSelectedContact] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  // New messages arrive through a live channel; the slower poll below is only a safety net.
  const refreshMessages = useCallback(() => {
    void qc.invalidateQueries({ queryKey: ['messages'] });
    void qc.invalidateQueries({ queryKey: ['conversations'] });
  }, [qc]);
  const live = useRealtime(
    'messages',
    user ? [{ table: 'messages', filter: `receiver_id=eq.${user.id}` }, { table: 'messages', filter: `sender_id=eq.${user.id}` }] : [],
    refreshMessages,
    !!user,
  );
  const showPaused = useDelayedFlag(!live, 4000);

  const { data: conversations, isLoading } = useQuery({
    queryKey: ['conversations', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from('messages').select('*').or(`sender_id.eq.${user!.id},receiver_id.eq.${user!.id}`).order('created_at', { ascending: false }).limit(300);
      if (error) throw error;
      const contactIds = new Set<string>();
      data.forEach((m) => { if (m.sender_id !== user!.id) contactIds.add(m.sender_id); if (m.receiver_id !== user!.id) contactIds.add(m.receiver_id); });
      if (contactIds.size === 0) return [];
      const ids = Array.from(contactIds);
      const labels = await supabase.from('profile_labels').select('user_id, full_name').in('user_id', ids);
      const profiles = labels.error && missingSchema(labels.error)
        ? (await supabase.from('profiles').select('user_id, full_name').in('user_id', ids)).data
        : labels.data;
      if (labels.error && !missingSchema(labels.error)) throw labels.error;
      return Array.from(contactIds).map((cid) => {
        const msgs = data.filter((m) => m.sender_id === cid || m.receiver_id === cid);
        const lastMsg = msgs[0];
        const unread = msgs.filter((m) => m.sender_id === cid && !m.is_read).length;
        const profile = profiles?.find((p) => p.user_id === cid);
        return { contactId: cid, name: profile?.full_name || 'User', lastMessage: lastMsg?.content || '', lastAt: lastMsg?.created_at, unread };
      }).sort((a, b) => new Date(b.lastAt).getTime() - new Date(a.lastAt).getTime());
    },
    enabled: !!user,
    refetchInterval: live ? 60000 : 15000,
    refetchOnWindowFocus: true,
  });

  const { data: chatMessages } = useQuery({
    queryKey: ['messages', user?.id, selectedContact],
    queryFn: async () => {
      const { data, error } = await supabase.from('messages').select('*').or(`and(sender_id.eq.${user!.id},receiver_id.eq.${selectedContact}),and(sender_id.eq.${selectedContact},receiver_id.eq.${user!.id})`).order('created_at', { ascending: false }).limit(200);
      if (error) throw error;
      data.reverse(); // newest 200 messages, shown oldest first
      const unreadIds = data.filter((m) => m.receiver_id === user!.id && !m.is_read).map((m) => m.id);
      if (unreadIds.length > 0) { await supabase.from('messages').update({ is_read: true }).in('id', unreadIds); qc.invalidateQueries({ queryKey: ['conversations'] }); }
      return data;
    },
    enabled: !!selectedContact,
    refetchInterval: live ? 60000 : 15000,
    refetchOnWindowFocus: true,
  });

  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }); }, [chatMessages]);

  const sendMessage = useMutation({
    mutationFn: async () => {
      const result = await sendMessageAction(selectedContact!, message);
      if (!result.ok) throw new Error(result.message);
    },
    onSuccess: () => { setMessage(''); qc.invalidateQueries({ queryKey: ['messages'] }); qc.invalidateQueries({ queryKey: ['conversations'] }); },
    onError: (e: unknown) => toast.error(errorMessage(e)),
  });

  const { data: searchResults } = useQuery({
    queryKey: ['search-users', search],
    queryFn: async () => {
      const labels = await supabase.from('profile_labels').select('user_id, full_name').ilike('full_name', `%${search}%`).neq('user_id', user!.id).limit(5);
      if (!labels.error) return (labels.data ?? []).filter((row) => row.user_id && row.full_name);
      if (!missingSchema(labels.error)) return [];
      const { data, error } = await supabase.from('profiles').select('user_id, full_name').ilike('full_name', `%${search}%`).neq('user_id', user!.id).limit(5);
      if (error) return [];
      return data ?? [];
    },
    enabled: search.length >= 2,
  });

  const filteredConversations = conversations?.filter((c) => c.name.toLowerCase().includes(search.toLowerCase()));
  const contactName = conversations?.find((c) => c.contactId === selectedContact)?.name || searchResults?.find((s) => s.user_id === selectedContact)?.full_name || 'User';

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className={cn(selectedContact && 'hidden lg:block')}>
        <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">{t.messages.title}</h1>
        <p className="mt-1 text-muted-foreground">{t.messages.subtitle}</p>
        <p className="mt-1 text-xs text-muted-foreground">{showPaused ? t.messages.livePaused : t.messages.liveOn}</p>
      </div>
      <div className="grid h-[calc(100dvh-11rem-env(safe-area-inset-bottom))] min-h-[22rem] gap-4 lg:h-[calc(100dvh-15rem)] lg:grid-cols-[300px_1fr]">
        <div className={cn('flex min-h-0 flex-col rounded-xl border border-border bg-card', selectedContact && 'hidden lg:flex')}>
          <div className="border-b border-border p-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t.messages.searchOrStart} className="pl-9" />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {search.length >= 2 && searchResults?.map((s) => (
              <button key={s.user_id} onClick={() => { setSelectedContact(s.user_id); setSearch(''); }}
                className="flex w-full items-center gap-3 border-b border-border px-4 py-3 text-left hover:bg-muted">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-accent/10"><User className="h-4 w-4 text-accent" /></div>
                <div><p className="text-sm font-medium text-foreground">{s.full_name}</p><p className="text-xs text-muted-foreground">{t.messages.startConversation}</p></div>
              </button>
            ))}
            {isLoading ? <Skeleton className="m-3 h-20" /> : (search.length < 2 && filteredConversations?.map((c) => (
              <button key={c.contactId} onClick={() => setSelectedContact(c.contactId)}
                className={cn('flex w-full items-center gap-3 border-b border-border px-4 py-3 text-left transition-colors', selectedContact === c.contactId ? 'bg-primary/5' : 'hover:bg-muted')}>
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10"><User className="h-4 w-4 text-primary" /></div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-foreground">{c.name}</p>
                    {c.unread > 0 && <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">{c.unread}</span>}
                  </div>
                  <p className="truncate text-xs text-muted-foreground">{c.lastMessage}</p>
                </div>
              </button>
            )))}
          </div>
        </div>
        <div className={cn('flex min-h-0 min-w-0 flex-col rounded-xl border border-border bg-card', !selectedContact && 'hidden lg:flex')}>
          {selectedContact ? (
            <>
              <div className="flex items-center gap-2 border-b border-border px-2 py-1 lg:px-5 lg:py-3">
                <Button type="button" variant="ghost" size="icon" className="lg:hidden" onClick={() => setSelectedContact(null)} aria-label={t.messages.title}><ArrowLeft className="h-5 w-5" /></Button>
                <p className="min-w-0 truncate font-medium text-foreground">{contactName}</p>
              </div>
              <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
                {chatMessages?.map((m) => (
                  <div key={m.id} className={cn('max-w-[85%] break-words rounded-2xl px-4 py-2.5 text-sm sm:max-w-[75%]', m.sender_id === user!.id ? 'ml-auto bg-primary text-primary-foreground' : 'bg-muted text-foreground')}>
                    <p>{m.content}</p>
                    <p className={cn('mt-1 text-[10px]', m.sender_id === user!.id ? 'text-primary-foreground/60' : 'text-muted-foreground')}>
                      {formatDistanceToNow(new Date(m.created_at), { addSuffix: true, locale: dateLocale })}
                    </p>
                  </div>
                ))}
              </div>
              <div className="flex gap-2 border-t border-border p-3">
                <Textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder={t.messages.typeMessage} rows={1} className="flex-1 resize-none"
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (message.trim()) sendMessage.mutate(); } }} />
                <Button size="icon" className="shrink-0" onClick={() => sendMessage.mutate()} disabled={!message.trim() || sendMessage.isPending} aria-label="Send"><Send className="h-4 w-4" /></Button>
              </div>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center">
              <MessageCircle className="mb-3 h-10 w-10 text-muted-foreground/40" />
              <p className="text-muted-foreground">{t.messages.selectConversation}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
