import { useEffect, useId, useRef, useState } from 'react';
import { supabase } from '@/src/integrations/supabase/client';

export type RealtimeListener = {
  table: string;
  /** PostgREST-style filter, e.g. `receiver_id=eq.<uuid>`. Row level security still decides what is delivered. */
  filter?: string;
  event?: 'INSERT' | 'UPDATE' | 'DELETE' | '*';
};

/**
 * Calls `onChange` whenever a matching row changes, and once more whenever the connection comes
 * back after an interruption (a phone leaving and re-entering coverage, a sleeping tab) so
 * nothing that happened in between is missed. Returns whether the live channel is connected;
 * screens keep a slow poll as a fallback and use this to tell the user when updates are paused.
 *
 * Supabase delivers only the rows the signed-in user may read (row level security applies to
 * realtime), and the filters narrow that further to the user's own rows.
 */
export function useRealtime(name: string, listeners: RealtimeListener[], onChange: () => void, enabled = true): boolean {
  const [connected, setConnected] = useState(false);
  const handler = useRef(onChange);
  useEffect(() => {
    handler.current = onChange;
  });
  const key = JSON.stringify(listeners);
  // Every hook instance gets its own topic. Supabase hands back the *existing* channel for a topic
  // that is still being closed (React remounts, two components using the same name), and adding
  // listeners to a channel that is already subscribed throws.
  const instance = useId();

  useEffect(() => {
    if (!enabled) return;
    const parsed = JSON.parse(key) as RealtimeListener[];
    let wasConnected = false;
    let channel = supabase.channel(`rt:${name}:${instance}`);
    for (const listener of parsed) {
      channel = channel.on(
        'postgres_changes',
        { event: listener.event ?? '*', schema: 'public', table: listener.table, ...(listener.filter ? { filter: listener.filter } : {}) },
        () => handler.current(),
      );
    }
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        setConnected(true);
        if (wasConnected) handler.current(); // came back: catch up on what was missed
        wasConnected = true;
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        setConnected(false);
      }
    });
    const online = () => handler.current();
    window.addEventListener('online', online);
    return () => {
      window.removeEventListener('online', online);
      setConnected(false);
      void supabase.removeChannel(channel);
    };
  }, [name, key, enabled, instance]);

  return connected;
}
