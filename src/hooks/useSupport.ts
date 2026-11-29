import { useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { createSupportTicketAction, sendSupportMessageAction } from '@/features/portals/actions';
import { supabase } from '@/src/integrations/supabase/client';
import { supportObjectPath, validateSupportFile, SUPPORT_URL_SECONDS } from '@/lib/storage/support-files';
import { useAuth } from '@/src/hooks/useAuth';

export type SupportCategory =
  | 'technical_issue' | 'learning_difficulty' | 'homework_help'
  | 'subscription_issue' | 'teacher_assistance' | 'parent_guidance'
  | 'general_inquiry' | 'academic_question' | 'report_issue';

export type SupportPriority = 'low' | 'normal' | 'high' | 'urgent';
export type SupportStatus = 'open' | 'pending' | 'replied' | 'resolved' | 'closed';

export interface SupportTicket {
  id: string;
  user_id: string;
  subject: string;
  category: SupportCategory;
  priority: SupportPriority;
  status: SupportStatus;
  assigned_to: string | null;
  last_message_at: string;
  created_at: string;
  updated_at: string;
}

export interface SupportMessage {
  id: string;
  ticket_id: string;
  sender_id: string;
  body: string | null;
  attachment_url: string | null;
  attachment_type: 'image' | 'voice' | 'file' | null;
  attachment_name: string | null;
  is_read: boolean;
  created_at: string;
}

export function useTickets(staffMode = false, enabled = true) {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ['support-tickets', staffMode, user?.id],
    enabled: !!user && enabled,
    // Polls only while the tab is visible (react-query pauses it in the background).
    refetchInterval: 15000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      let q = supabase.from('support_tickets').select('*').order('last_message_at', { ascending: false });
      if (!staffMode) q = q.eq('user_id', user!.id);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as SupportTicket[];
    },
  });
  const { refetch } = query;
  const reload = useCallback(async () => { await refetch(); }, [refetch]);
  return { tickets: query.data ?? [], loading: query.isLoading, reload };
}

export function useTicketMessages(ticketId: string | null) {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ['support-messages', ticketId, user?.id],
    enabled: !!ticketId,
    refetchInterval: 15000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('support_messages').select('*').eq('ticket_id', ticketId!).order('created_at');
      if (error) throw error;
      // mark unread (not mine) as read
      if (user) {
        await supabase.from('support_messages')
          .update({ is_read: true })
          .eq('ticket_id', ticketId!).eq('is_read', false).neq('sender_id', user.id);
      }
      return (data ?? []) as SupportMessage[];
    },
  });
  const messages = query.data ?? [];
  const typingUsers: string[] = [];
  const { refetch } = query;
  const load = useCallback(async () => { await refetch(); }, [refetch]);

  const sendMessage = async (body: string, attachment?: { url: string; type: 'image'|'voice'|'file'; name: string }) => {
    if (!ticketId || !user) return;
    if (attachment) {
      await supabase.from('support_messages').insert({
        ticket_id: ticketId, sender_id: user.id, body: body || null,
        attachment_url: attachment.url, attachment_type: attachment.type, attachment_name: attachment.name,
      });
      return;
    }
    const result = await sendSupportMessageAction(ticketId, body);
    if (!result.ok) throw new Error(result.message);
  };

  const setTyping = async () => {
    if (!ticketId || !user) return;
    await supabase.from('support_typing')
      .upsert({ ticket_id: ticketId, user_id: user.id, updated_at: new Date().toISOString() });
  };

  return { messages, typingUsers, sendMessage, setTyping, reload: load };
}

export async function createTicket(input: {
  subject: string; category: SupportCategory; priority: SupportPriority; firstMessage: string;
  attachment?: { url: string; type: 'image'|'voice'|'file'; name: string };
}) {
  const created = await createSupportTicketAction({
    subject: input.subject,
    category: input.category,
    priority: input.priority,
    message: input.firstMessage,
  });
  if (!created.ok || !created.id) throw new Error(created.ok ? 'Demande indisponible' : created.message);
  if (input.attachment) {
    const { data: auth } = await supabase.auth.getUser();
    if (auth.user) {
      await supabase.from('support_messages').insert({
        ticket_id: created.id, sender_id: auth.user.id, body: null,
        attachment_url: input.attachment.url, attachment_type: input.attachment.type, attachment_name: input.attachment.name,
      });
    }
  }
  return { id: created.id, user_id: '', subject: input.subject, category: input.category, priority: input.priority, status: 'open', assigned_to: null, last_message_at: new Date().toISOString(), created_at: new Date().toISOString(), updated_at: new Date().toISOString() } as SupportTicket;
}

export async function uploadSupportFile(file: Blob, userId: string, name: string) {
  const extension = name.split('.').pop()?.toLowerCase() ?? 'bin';
  const decision = validateSupportFile({
    fileName: name,
    size: file.size,
    contentType: file.type || (extension === 'webm' ? 'audio/webm' : ''),
    ownerId: userId,
    callerId: userId,
    objectName: `${Date.now()}-${name}`,
  });
  if (!decision.ok) throw new Error('Choose a PDF, image, or voice note under 5 MB.');
  const { error } = await supabase.storage.from('support-files').upload(decision.path, file, { upsert: false });
  if (error) throw error;
  return decision.path;
}

export async function supportFileUrl(fileUrl: string): Promise<string | null> {
  const path = supportObjectPath(fileUrl);
  if (!path) return null;
  const { data, error } = await supabase.storage.from('support-files').createSignedUrl(path, SUPPORT_URL_SECONDS);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}
