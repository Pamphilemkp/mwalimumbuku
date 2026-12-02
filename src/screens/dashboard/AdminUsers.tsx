"use client";

import { supabase } from '@/src/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@/src/components/ui/badge';
import { Button } from '@/src/components/ui/button';
import { Skeleton } from '@/src/components/ui/skeleton';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/src/components/ui/dialog';
import { toast } from '@/src/components/ui/sonner';
import { Users, Search, Shield, Eye, Copy, Link2 } from 'lucide-react';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/src/lib/utils';
import { usePagination } from '@/src/hooks/usePagination';
import PaginationControls from '@/src/components/PaginationControls';
import { errorMessage } from '@/src/lib/errors';
import { useLanguage } from '@/src/i18n/LanguageContext';
import CreateUserDialog from '@/src/components/admin/CreateUserDialog';

export default function AdminUsers() {
  const { tr, tx } = useLanguage();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [detailDialog, setDetailDialog] = useState<string | null>(null);
  const [linkDialog, setLinkDialog] = useState<string | null>(null);
  const [linkStudentCode, setLinkStudentCode] = useState('');

  const { data: profiles, isLoading } = useQuery({
    queryKey: ['admin-profiles'],
    queryFn: async () => {
      const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: roles } = useQuery({
    queryKey: ['admin-roles'],
    queryFn: async () => {
      const { data, error } = await supabase.from('user_roles').select('*');
      if (error) throw error;
      return data;
    },
  });

  const { data: parentLinks } = useQuery({
    queryKey: ['admin-parent-links'],
    queryFn: async () => {
      const { data, error } = await supabase.from('parent_student').select('*');
      if (error) throw error;
      return data;
    },
  });

  const { data: enrollments } = useQuery({
    queryKey: ['admin-enrollments'],
    queryFn: async () => {
      const { data, error } = await supabase.from('course_enrollments').select('*, courses(title)');
      if (error) throw error;
      return data;
    },
  });

  const { data: subscriptions } = useQuery({
    queryKey: ['admin-subscriptions'],
    queryFn: async () => {
      const { data, error } = await supabase.from('subscriptions').select('*');
      if (error) throw error;
      return data;
    },
  });

  const { data: results } = useQuery({
    queryKey: ['admin-all-results'],
    queryFn: async () => {
      const { data, error } = await supabase.from('results').select('*');
      if (error) throw error;
      return data;
    },
  });

  const linkParentStudent = useMutation({
    mutationFn: async ({ parentId, studentCode }: { parentId: string; studentCode: string }) => {
      const { data: studentProfile, error: sErr } = await supabase
        .from('profiles')
        .select('user_id')
        .eq('student_code', studentCode)
        .single();
      if (sErr || !studentProfile) throw new Error(tx('Élève non trouvé avec ce code.'));
      const { error } = await supabase.from('parent_student').insert({ parent_id: parentId, student_id: studentProfile.user_id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(tr("Lien parent-élève créé !", "Parent-student link created!"));
      setLinkDialog(null);
      setLinkStudentCode('');
      qc.invalidateQueries({ queryKey: ['admin-parent-links'] });
    },
    onError: (e: unknown) => toast.error(errorMessage(e)),
  });

  const roleMap = new Map(roles?.map((r) => [r.user_id, r.role]) ?? []);
  const subMap = new Map(subscriptions?.map((s) => [s.user_id, s]) ?? []);
  const parentLinksByParent = new Map<string, string[]>();
  parentLinks?.forEach((pl) => {
    const existing = parentLinksByParent.get(pl.parent_id) || [];
    existing.push(pl.student_id);
    parentLinksByParent.set(pl.parent_id, existing);
  });

  const getProfileName = (userId: string) => profiles?.find((p) => p.user_id === userId)?.full_name || 'Inconnu';
  const getProfileCode = (userId: string) => profiles?.find((p) => p.user_id === userId)?.student_code || '';

  const filtered = profiles?.filter((p) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      p.full_name?.toLowerCase().includes(s) ||
      p.student_code?.toLowerCase().includes(s) ||
      (roleMap.get(p.user_id) ?? '').toLowerCase().includes(s)
    );
  });

  const pagination = usePagination(filtered, 5);

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-40" /></div>;

  const stats = {
    total: profiles?.length ?? 0,
    students: roles?.filter(r => r.role === 'student').length ?? 0,
    teachers: roles?.filter(r => r.role === 'teacher').length ?? 0,
    parents: roles?.filter(r => r.role === 'parent').length ?? 0,
    admins: roles?.filter(r => r.role === 'admin').length ?? 0,
  };

  const selectedProfile = detailDialog ? profiles?.find(p => p.user_id === detailDialog) : null;
  const selectedResults = detailDialog ? results?.filter(r => r.user_id === detailDialog) ?? [] : [];
  const selectedEnrollments = detailDialog ? enrollments?.filter(e => e.user_id === detailDialog) ?? [] : [];
  const selectedChildren = detailDialog ? parentLinksByParent.get(detailDialog) ?? [] : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-foreground">{tr("Gestion des Utilisateurs", "User management")}</h1>
          <p className="mt-1 text-muted-foreground">{stats.total} {tx('utilisateurs enregistrés.')}</p>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            {tx("Les rôles et les rattachements d'école se gèrent dans Structure. Cette liste ne modifie pas un rôle et ne supprime pas un dossier.")}
          </p>
        </div>
        <CreateUserDialog />
      </div>

      {/* Stats cards */}
      <div className="grid gap-3 grid-cols-2 md:grid-cols-5">
        {[
          { label: 'Total', value: stats.total, gradient: 'from-foreground/5 to-foreground/0' },
          { label: tx('Élèves'), value: stats.students, gradient: 'from-primary/15 to-primary/5' },
          { label: 'Enseignants', value: stats.teachers, gradient: 'from-accent/15 to-accent/5' },
          { label: 'Parents', value: stats.parents, gradient: 'from-secondary/15 to-secondary/5' },
          { label: 'Admins', value: stats.admins, gradient: 'from-destructive/15 to-destructive/5' },
        ].map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
            className={cn('rounded-xl border border-border bg-gradient-to-br p-4 text-center', s.gradient)}>
            <p className="text-2xl font-bold text-foreground">{s.value}</p>
            <p className="text-xs text-muted-foreground">{s.label}</p>
          </motion.div>
        ))}
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input placeholder={tx("Rechercher par nom, code ou rôle…")} className="pl-10" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      {/* Users table */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">{tr("Nom", "Name")}</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">{tr("Code", "Code")}</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">{tx('Rôle')}</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">{tr("Abonnement", "Subscription")}</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">{tr("Détails", "Details")}</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">{tr("Inscrit le", "Joined on")}</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">{tr("Actions", "Actions")}</th>
              </tr>
            </thead>
            <tbody>
              {pagination.paginatedItems.map((p) => {
                const userRole = roleMap.get(p.user_id) ?? 'unknown';
                const sub = subMap.get(p.user_id);
                const linkedChildren = parentLinksByParent.get(p.user_id);

                return (
                  <tr key={p.id} className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3 font-medium text-foreground">
                      <div className="flex items-center gap-2">
                        {userRole === 'admin' && <Shield className="h-3.5 w-3.5 text-destructive" />}
                        {p.full_name || 'Sans nom'}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <button onClick={() => { navigator.clipboard.writeText(p.student_code || ''); toast.success(tr("Code copié !", "Code copied!")); }}
                        className="flex items-center gap-1 text-xs font-mono text-muted-foreground hover:text-foreground transition-colors">
                        {p.student_code || '—'}
                        <Copy className="h-3 w-3" />
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="secondary" className="text-xs capitalize">{userRole}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={sub?.tier === 'premium' ? 'default' : 'outline'} className="text-xs capitalize">{sub?.tier || 'free'}</Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {userRole === 'parent' && linkedChildren && (
                        <span>Enfants: {linkedChildren.map(id => getProfileName(id)).join(', ')}</span>
                      )}
                      {userRole === 'student' && (
                        <span>{enrollments?.filter(e => e.user_id === p.user_id).length ?? 0} cours</span>
                      )}
                      {userRole === 'teacher' && <span>{tr("Enseignant", "Teacher")}</span>}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">{new Date(p.created_at).toLocaleDateString('fr-FR')}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => setDetailDialog(p.user_id)} title={tx("Voir détails")}>
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        {userRole === 'parent' && (
                          <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => setLinkDialog(p.user_id)} title={tr("Lier un enfant", "Link a child")}>
                            <Link2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <PaginationControls {...pagination} />
      </div>

      {/* Detail Dialog */}
      <Dialog open={!!detailDialog} onOpenChange={(o) => !o && setDetailDialog(null)}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{tr("Détails de l'utilisateur", "User details")}</DialogTitle></DialogHeader>
          {selectedProfile && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><span className="text-muted-foreground">{tr("Nom:", "Name:")}</span> <span className="font-medium text-foreground">{selectedProfile.full_name}</span></div>
                <div><span className="text-muted-foreground">{tr("Code:", "Code:")}</span> <span className="font-mono text-foreground">{selectedProfile.student_code}</span></div>
                <div><span className="text-muted-foreground">{tx('Rôle:')}</span> <Badge variant="secondary" className="capitalize">{roleMap.get(selectedProfile.user_id)}</Badge></div>
                <div><span className="text-muted-foreground">{tr("Inscrit:", "Joined:")}</span> <span>{new Date(selectedProfile.created_at).toLocaleDateString('fr-FR')}</span></div>
                <div><span className="text-muted-foreground">{tr("Dyslexie:", "Dyslexia:")}</span> <span>{selectedProfile.dyslexia_mode ? '✅ Activé' : '❌ Désactivé'}</span></div>
                <div><span className="text-muted-foreground">{tr("Langue:", "Language:")}</span> <span>{selectedProfile.locale}</span></div>
              </div>

              {selectedEnrollments.length > 0 && (
                <div>
                  <h4 className="font-medium text-foreground mb-2">Cours inscrits ({selectedEnrollments.length})</h4>
                  <div className="space-y-1">
                    {selectedEnrollments.map((e) => (
                      <div key={e.id} className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2 text-xs">
                        <span className="text-foreground">{e.courses?.title || 'Cours'}</span>
                        <span className="text-muted-foreground">{new Date(e.enrolled_at).toLocaleDateString('fr-FR')}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedResults.length > 0 && (
                <div>
                  <h4 className="font-medium text-foreground mb-2">{tx('Résultats')} ({selectedResults.length})</h4>
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="rounded-lg bg-primary/10 p-3">
                      <p className="text-lg font-bold text-foreground">{selectedResults.reduce((s, r) => s + r.points_earned, 0)}</p>
                      <p className="text-xs text-muted-foreground">{tr("Points", "Points")}</p>
                    </div>
                    <div className="rounded-lg bg-primary/10 p-3">
                      <p className="text-lg font-bold text-foreground">{selectedResults.filter(r => r.is_correct).length}</p>
                      <p className="text-xs text-muted-foreground">{tr("Correct", "Correct")}</p>
                    </div>
                    <div className="rounded-lg bg-primary/10 p-3">
                      <p className="text-lg font-bold text-foreground">
                        {selectedResults.length > 0 ? Math.round((selectedResults.filter(r => r.is_correct).length / selectedResults.length) * 100) : 0}%
                      </p>
                      <p className="text-xs text-muted-foreground">{tr("Précision", "Accuracy")}</p>
                    </div>
                  </div>
                </div>
              )}

              {selectedChildren.length > 0 && (
                <div>
                  <h4 className="font-medium text-foreground mb-2">{tr("Enfants liés", "Linked children")}</h4>
                  <div className="space-y-1">
                    {selectedChildren.map(id => (
                      <div key={id} className="flex items-center gap-2 rounded-lg bg-muted/40 px-3 py-2 text-sm">
                        <Users className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="text-foreground">{getProfileName(id)}</span>
                        <span className="text-xs text-muted-foreground font-mono">{getProfileCode(id)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Link Parent-Student Dialog */}
      <Dialog open={!!linkDialog} onOpenChange={(o) => { if (!o) { setLinkDialog(null); setLinkStudentCode(''); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{tr("Lier un enfant à ce parent", "Link a child to this parent")}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>{tr("Code de l'élève (STU-XXXXXX)", "Student code (STU-XXXXXX)")}</Label>
              <Input value={linkStudentCode} onChange={(e) => setLinkStudentCode(e.target.value)} placeholder="STU-..." />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => linkDialog && linkParentStudent.mutate({ parentId: linkDialog, studentCode: linkStudentCode })}
              disabled={linkParentStudent.isPending || !linkStudentCode}>
              {linkParentStudent.isPending ? 'Liaison...' : 'Lier l\'enfant'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
