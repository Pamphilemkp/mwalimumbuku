"use client";

import { useState, useEffect } from 'react';
import { useProfile } from '@/src/hooks/useProfile';
import { useAuth } from '@/src/hooks/useAuth';
import { useLanguage } from '@/src/i18n/LanguageContext';
import { supabase } from '@/src/integrations/supabase/client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { Switch } from '@/src/components/ui/switch';
import { toast } from '@/src/components/ui/sonner';
import { Skeleton } from '@/src/components/ui/skeleton';
import { Copy, Key, User, IdCard } from 'lucide-react';
import { Badge } from '@/src/components/ui/badge';
import { motion } from 'framer-motion';
import { errorMessage } from '@/src/lib/errors';

export default function ProfilePage() {
  const { user, role } = useAuth();
  const { t, tr, tx } = useLanguage();
  const qc = useQueryClient();
  const [nameDraft, setFullName] = useState<string | null>(null);
  const [dyslexiaDraft, setDyslexiaMode] = useState<boolean | null>(null);
  const [, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const { data: profile, isLoading, isError } = useProfile();

  const fullName = nameDraft ?? profile?.full_name ?? '';
  const dyslexiaMode = dyslexiaDraft ?? !!profile?.dyslexia_mode;
  useEffect(() => { document.body.classList.toggle('dyslexia-mode', dyslexiaMode); }, [dyslexiaMode]);

  const updateProfile = useMutation({
    mutationFn: async () => {
      const name = fullName.trim().replace(/\s+/g, ' ');
      if (name.length < 2 || name.length > 80) throw new Error(t.profilePage.nameInvalid);
      // `select` returns the saved row, so a write that the database refused cannot look like a success.
      const { data, error } = await supabase
        .from('profiles')
        .update({ full_name: name, dyslexia_mode: dyslexiaMode })
        .eq('user_id', user!.id)
        .select('full_name')
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error(t.loadState.error);
      // Keep the account's own copy of the name (used in e-mails and on first paint) in step.
      await supabase.auth.updateUser({ data: { full_name: name } }).catch(() => undefined);
      return name;
    },
    onSuccess: (name) => {
      toast.success(t.profilePage.profileUpdated);
      qc.setQueryData(['profile', user?.id], (old: typeof profile) => (old ? { ...old, full_name: name, dyslexia_mode: dyslexiaMode } : old));
      setFullName(null);
      setDyslexiaMode(null);
      // Every screen that shows a name (messages, forum, lists) reloads it.
      void qc.invalidateQueries();
    },
    onError: (e: unknown) => toast.error(errorMessage(e)),
  });

  const handleChangePassword = async () => {
    if (newPassword !== confirmPassword) {
      toast.error(tr("Les mots de passe ne correspondent pas.", "Passwords do not match."));
      return;
    }
    if (newPassword.length < 8) {
      toast.error(tr("Le mot de passe doit contenir au moins 8 caractères.", "The password must contain at least 8 characters."));
      return;
    }
    setChangingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      toast.success(tr("Mot de passe mis à jour avec succès !", "Password updated successfully!"));
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (e: unknown) {
      toast.error(errorMessage(e));
    } finally {
      setChangingPassword(false);
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} ${tr('copié !', 'copied!')}`);
  };

  if (isLoading) return <Skeleton className="h-40" />;
  if (isError) return <p className="text-muted-foreground">{t.profilePage.errorLoad}</p>;

  const roleLabels: Record<string, string> = { student: tx('Élève'), parent: 'Parent', teacher: tx('Enseignant'), admin: tx('Administrateur') };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold text-foreground">{t.profilePage.title}</h1>
        <p className="mt-1 text-muted-foreground">{t.profilePage.subtitle}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        {/* Identity Card */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-border bg-gradient-to-br from-primary/5 to-accent/5 p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
              <IdCard className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-foreground">{tr("Carte d'identité", "ID card")}</h2>
              <Badge variant="secondary" className="capitalize">{roleLabels[role ?? 'student']}</Badge>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-lg bg-card/80 px-4 py-3">
              <div>
                <p className="text-xs text-muted-foreground">{tr("Code unique", "Unique code")}</p>
                <p className="font-mono font-bold text-foreground">{profile?.student_code || '—'}</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => copyToClipboard(profile?.student_code || '', 'Code')} aria-label={tr("Copier le code", "Copy code")}>
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-card/80 px-4 py-3">
              <div>
                <p className="text-xs text-muted-foreground">{tr("E-mail", "Email")}</p>
                <p className="text-sm text-foreground">{user?.email}</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => copyToClipboard(user?.email || '', 'Email')} aria-label={tr("Copier l'email", "Copy email")}>
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-card/80 px-4 py-3">
              <div>
                <p className="text-xs text-muted-foreground">{tr("ID Utilisateur", "User ID")}</p>
                <p className="font-mono text-xs text-foreground truncate max-w-[200px]">{user?.id}</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => copyToClipboard(user?.id || '', 'ID')} aria-label={tr("Copier l'identifiant", "Copy ID")}>
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </motion.div>

        {/* Profile Edit */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
          className="rounded-2xl border border-border bg-card p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary/10">
              <User className="h-5 w-5 text-secondary" />
            </div>
            <h2 className="font-display text-lg font-semibold text-foreground">{tr("Informations personnelles", "Personal information")}</h2>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="profile-full-name">{t.profilePage.fullName}</Label>
              <Input id="profile-full-name" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div className="flex items-center gap-3">
              <Switch id="profile-dyslexia" checked={dyslexiaMode} onCheckedChange={setDyslexiaMode} />
              <Label htmlFor="profile-dyslexia">{t.profilePage.dyslexiaMode}</Label>
            </div>
            <Button onClick={() => updateProfile.mutate()} loading={updateProfile.isPending} className="w-full">
              {t.profilePage.saveChanges}
            </Button>
          </div>
        </motion.div>

        {/* Password Change */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
          className="rounded-2xl border border-border bg-card p-6 space-y-4 lg:col-span-2">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-destructive/10">
              <Key className="h-5 w-5 text-destructive" />
            </div>
            <h2 className="font-display text-lg font-semibold text-foreground">{tr("Changer le mot de passe", "Change password")}</h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="profile-new-password">{tr("Nouveau mot de passe", "New Password")}</Label>
              <Input id="profile-new-password" autoComplete="new-password" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="••••••••" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-confirm-password">{tr("Confirmer le mot de passe", "Confirm password")}</Label>
              <Input id="profile-confirm-password" autoComplete="new-password" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="••••••••" />
            </div>
            <div className="flex items-end">
              <Button onClick={handleChangePassword} disabled={changingPassword || !newPassword || !confirmPassword} variant="destructive" className="w-full">
                {changingPassword ? tx('Mise à jour...') : tx('Mettre à jour')}
              </Button>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
