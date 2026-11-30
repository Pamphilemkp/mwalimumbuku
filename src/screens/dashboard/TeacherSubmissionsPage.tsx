"use client";

import { useState } from 'react';
import { motion } from 'framer-motion';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/src/integrations/supabase/client';
import { useAuth } from '@/src/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Badge } from '@/src/components/ui/badge';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { Textarea } from '@/src/components/ui/textarea';

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/src/components/ui/dialog';
import { NotebookPen, FileText, CheckCircle2, Clock, User as UserIcon, Filter, AlertTriangle } from 'lucide-react';
import { useLanguage } from '@/src/i18n/LanguageContext';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { toast } from 'sonner';
import { usePagination } from '@/src/hooks/usePagination';
import PaginationControls from '@/src/components/PaginationControls';
import { cn } from '@/src/lib/utils';
import { HomeworkFileButton } from '@/src/components/HomeworkFileButton';

async function loadSubmissions() {
  // Admins can see all; teachers see their courses' submissions via RLS
  const { data, error } = await supabase
    .from('homework_submissions')
    .select('*, assignments(title, due_date, course_id, allow_resubmit, courses(title, subject, teacher_id))')
    .order('created_at', { ascending: false });
  if (error) throw error;
  // homework_submissions.user_id has no foreign key to profiles, so names are read separately.
  const ids = Array.from(new Set((data ?? []).map((row) => row.user_id)));
  const { data: people, error: peopleError } = ids.length
    ? await supabase.from('profiles').select('user_id, full_name, student_code').in('user_id', ids)
    : { data: [], error: null };
  if (peopleError) throw peopleError;
  const byId = new Map((people ?? []).map((p) => [p.user_id, p]));
  return (data ?? []).map((row) => ({ ...row, profiles: byId.get(row.user_id) ?? null }));
}

type Submission = Awaited<ReturnType<typeof loadSubmissions>>[number];

export default function TeacherSubmissionsPage() {
  const { t, tr, tx } = useLanguage();
  const { user, role } = useAuth();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<'all' | 'pending' | 'graded'>('all');
  const [selected, setSelected] = useState<Submission | null>(null);
  const [grade, setGrade] = useState('');
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);

  const { data: submissions, isLoading } = useQuery({
    queryKey: ['teacher-submissions', user?.id, role],
    queryFn: loadSubmissions,
    enabled: !!user,
  });

  const filtered = (submissions ?? []).filter((s) => {
    if (filter === 'pending') return s.status !== 'graded';
    if (filter === 'graded') return s.status === 'graded';
    return true;
  });

  const pagination = usePagination(filtered, 5);

  const openGrade = (s: Submission) => {
    setSelected(s);
    setGrade(s.grade !== null && s.grade !== undefined ? String(s.grade) : '');
    setComment(s.teacher_comment ?? '');
  };

  const saveGrade = useMutation({
    mutationFn: async () => {
      if (!selected) throw new Error(tr('Aucune soumission sélectionnée.', 'No submission selected.'));
      const g = grade === '' ? null : Number(grade);
      if (g !== null && (isNaN(g) || g < 0 || g > 100)) {
        throw new Error(tr('La note doit être un nombre entre 0 et 100.', 'The grade must be a number between 0 and 100.'));
      }
      const { error } = await supabase
        .from('homework_submissions')
        .update({ grade: g, teacher_comment: comment || null, status: g !== null ? 'graded' : 'pending' })
        .eq('id', selected.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(tr("Note enregistrée. L'élève a été notifié.", "Grade saved. The student has been notified."));
      qc.invalidateQueries({ queryKey: ['teacher-submissions'] });
      setSelected(null);
    },
    onError: (e) => toast.error(e?.message || tr("Échec de l'enregistrement.", "Saving failed.")),
    onSettled: () => setSaving(false),
  });

  const returnWork = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('homework_submissions')
        .update({ status: 'returned' })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(tr("Devoir renvoyé. L'élève peut soumettre une nouvelle version.", "Homework returned. The student can submit a new version."));
      qc.invalidateQueries({ queryKey: ['teacher-submissions'] });
    },
    onError: (e) => toast.error(e?.message || tr("Le renvoi a échoué.", "Returning the homework failed.")),
  });

  const counts = {
    all: submissions?.length ?? 0,
    pending: submissions?.filter((s) => s.status !== 'graded').length ?? 0,
    graded: submissions?.filter((s) => s.status === 'graded').length ?? 0,
  };

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl bg-gradient-to-br from-accent/10 via-primary/5 to-secondary/10 p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-card shadow-sm">
            <NotebookPen className="h-5 w-5 text-accent" />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-foreground">{tr("Soumissions des devoirs", "Homework submissions")}</h1>
            <p className="text-sm text-muted-foreground">{tr("Notez et commentez chaque devoir remis par vos élèves.", "Grade and comment on every homework your students hand in.")}</p>
          </div>
        </div>
      </motion.div>

      <div className="grid gap-3 grid-cols-3">
        {[
          { key: 'all' as const, label: 'Total', value: counts.all },
          { key: 'pending' as const, label: tr('À noter', 'To grade'), value: counts.pending },
          { key: 'graded' as const, label: tr('Notées', 'Graded'), value: counts.graded },
        ].map(c => (
          <button key={c.key} onClick={() => setFilter(c.key)}
            className={cn('rounded-xl border p-3 text-left transition-all',
              filter === c.key ? 'border-primary bg-primary/5' : 'border-border bg-card hover:border-primary/30'
            )}>
            <p className="text-xs text-muted-foreground">{c.label}</p>
            <p className="font-display text-xl font-bold text-foreground">{c.value}</p>
          </button>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Filter className="h-5 w-5 text-primary" />
            {tx(filter === 'all' ? 'Toutes les soumissions' : filter === 'pending' ? 'En attente de notation' : 'Devoirs notés')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {isLoading && <p className="text-sm text-muted-foreground">{tr("Chargement…", "Loading…")}</p>}
          {!isLoading && filtered.length === 0 && (
            <p className="text-sm text-muted-foreground">{tr("Aucune soumission dans cette catégorie.", "No submissions in this category.")}</p>
          )}
          {pagination.paginatedItems.map((s) => (
            <div key={s.id} className="rounded-xl border border-border bg-card p-4 hover:shadow-sm transition-shadow">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <Badge variant="secondary" className="text-[10px]">{s.assignments?.courses?.subject}</Badge>
                    <Badge variant="outline" className="text-[10px]">{s.assignments?.courses?.title}</Badge>
                    {s.status === 'graded' ? (
                      <Badge className="text-[10px]"><CheckCircle2 className="h-3 w-3 mr-1" /> {tx('Noté')} {s.grade}/100</Badge>
                    ) : (
                      <Badge variant="secondary" className="text-[10px]"><Clock className="h-3 w-3 mr-1" /> {tr("En attente", "Pending")}</Badge>
                    )}
                    {s.is_late ? <Badge variant="destructive" className="text-[10px]"><AlertTriangle className="h-3 w-3 mr-1" /> {t.homework.late}</Badge> : null}
                  </div>
                  <h4 className="font-semibold text-sm text-foreground">{s.assignments?.title}</h4>
                  <div className="mt-2 grid gap-1 sm:grid-cols-2 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5"><UserIcon className="h-3 w-3" /> {s.profiles?.full_name || tx('Élève')} {s.profiles?.student_code && <span className="font-mono text-primary">#{s.profiles.student_code}</span>}</span>
                    <span className="flex items-center gap-1.5"><Clock className="h-3 w-3" /> {t.homework.submittedAt} {format(new Date(s.created_at), 'dd MMM yyyy HH:mm', { locale: fr })}{s.is_late ? ` · ${t.homework.late}` : ''}</span>
                  </div>
                  {s.teacher_comment && (
                    <p className="mt-2 text-sm text-foreground rounded-lg bg-muted p-2">{s.teacher_comment}</p>
                  )}
                </div>
                <div className="flex w-full flex-col gap-2 sm:w-auto sm:max-w-[16rem] sm:shrink-0">
                  <HomeworkFileButton submissionId={s.id} label={s.file_name} />
                  {s.assignments?.allow_resubmit && s.status !== 'returned' && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={returnWork.isPending}
                      onClick={() => returnWork.mutate(s.id)}
                    >
                      {tx('Renvoyer')}
                    </Button>
                  )}
                  <Button size="sm" onClick={() => openGrade(s)} className="gap-1.5">
                    <FileText className="h-3.5 w-3.5" /> {s.status === 'graded' ? 'Modifier la note' : 'Noter'}
                  </Button>
                </div>
              </div>
            </div>
          ))}
          <PaginationControls {...pagination} />
        </CardContent>
      </Card>

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{tr("Noter le devoir", "Grade the homework")}</DialogTitle>
            <DialogDescription>
              {selected?.assignments?.title} — {selected?.profiles?.full_name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="grade">{tr("Note (sur 100)", "Grade (out of 100)")}</Label>
              <Input id="grade" type="number" min="0" max="100" value={grade}
                onChange={(e) => setGrade(e.target.value)} placeholder="ex: 85" />
            </div>
            <div>
              <Label htmlFor="comment">{tr("Commentaire (optionnel)", "Comment (optional)")}</Label>
              <Textarea id="comment" rows={4} value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={tr("Retour pédagogique pour l'élève…", "Feedback for the student…")} />
            </div>
            {selected?.id && (
              <HomeworkFileButton submissionId={selected.id} label={tr("Télécharger la soumission", "Download the submission")} />
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelected(null)}>{tr("Annuler", "Cancel")}</Button>
            <Button onClick={() => { setSaving(true); saveGrade.mutate(); }} disabled={saving}>
              {saving ? 'Enregistrement…' : 'Enregistrer & notifier'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
