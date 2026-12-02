"use client";

import { useState, useEffect, useRef } from 'react';
import { useNavigate } from '@/src/lib/next-router';
import { supabase } from '@/src/integrations/supabase/client';
import { useAuth } from '@/src/hooks/useAuth';
import OnboardingWizard from '@/src/components/OnboardingWizard';
import AvatarUpload from '@/src/components/AvatarUpload';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { Textarea } from '@/src/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/src/components/ui/select';
import { toast } from '@/src/components/ui/sonner';
import { useQueryClient } from '@tanstack/react-query';
import { errorMessage } from '@/src/lib/errors';
import { mergeKnown } from '@/src/lib/form';
import { ageInYears } from '@/src/lib/time';
import { useLanguage } from '@/src/i18n/LanguageContext';

const STEPS = ['Identité', 'Coordonnées', 'École', 'Objectifs', 'Tuteur'];

const DEFAULTS = {
    full_name: '', avatar_url: '', gender: '', date_of_birth: '',
    phone: '', address: '', country: 'RDC', city: '', preferred_language: 'fr',
    school_name: '', student_id_external: '', class_level: '', learning_language: 'fr',
    academic_goals: '', subjects_of_interest: '', weak_subjects: '',
    emergency_contact_name: '', emergency_contact_phone: '',
    guardian_name: '', guardian_phone: '', guardian_email: '',
  };
type FormState = typeof DEFAULTS;

export default function StudentOnboarding() {
  const { tr, tx } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const edited = useRef(false);
  const [data, setData] = useState<FormState>({ ...DEFAULTS });

  useEffect(() => {
    const userId = user?.id;
    if (!userId) return;
    let cancelled = false;
    (async () => {
      const { data: p } = await supabase.from('profiles').select('*').eq('user_id', userId).maybeSingle();
      const { data: sp } = await supabase.from('student_profiles').select('*').eq('user_id', userId).maybeSingle();
      if (cancelled || edited.current) return;
      const guardian = (sp?.guardian_info ?? null) as { name?: string; phone?: string; email?: string } | null;
      setData((d) => mergeKnown(d, p, sp, {
        date_of_birth: p?.date_of_birth ?? '',
        subjects_of_interest: (sp?.subjects_of_interest ?? []).join(', '),
        weak_subjects: (sp?.weak_subjects ?? []).join(', '),
        guardian_name: guardian?.name ?? '',
        guardian_phone: guardian?.phone ?? '',
        guardian_email: guardian?.email ?? '',
      }));
      if (p?.onboarding_step) setStep(Math.min(p.onboarding_step, STEPS.length - 1));
    })();
    return () => { cancelled = true; };
  }, [user?.id]);

  const set = (k: keyof FormState, v: string | number) => {
    edited.current = true;
    setData((d) => ({ ...d, [k]: v }));
  };
  const computeAge = (dob: string) => ageInYears(dob);

  const saveStep = async (nextStep: number, complete = false) => {
    if (!user) return;
    setSaving(true);
    try {
      const { error: e1 } = await supabase.from('profiles').update({
        full_name: data.full_name, avatar_url: data.avatar_url, gender: data.gender,
        date_of_birth: data.date_of_birth || null, phone: data.phone, address: data.address,
        country: data.country, city: data.city, preferred_language: data.preferred_language,
        onboarding_step: nextStep,
        onboarding_completed: complete,
      }).eq('user_id', user.id);
      if (e1) throw e1;

      const { error: e2 } = await supabase.from('student_profiles').upsert({
        user_id: user.id,
        school_name: data.school_name,
        student_id_external: data.student_id_external,
        class_level: data.class_level,
        learning_language: data.learning_language,
        academic_goals: data.academic_goals,
        subjects_of_interest: data.subjects_of_interest.split(',').map((s: string) => s.trim()).filter(Boolean),
        weak_subjects: data.weak_subjects.split(',').map((s: string) => s.trim()).filter(Boolean),
        emergency_contact_name: data.emergency_contact_name,
        emergency_contact_phone: data.emergency_contact_phone,
        guardian_info: { name: data.guardian_name, phone: data.guardian_phone, email: data.guardian_email },
      });
      if (e2) throw e2;

      if (complete) {
        await qc.invalidateQueries({ queryKey: ['onboarding-status'] });
        toast.success(tr("Profil complété !", tr("Profil complété !", "Profile completed!")));
        navigate('/dashboard');
      } else {
        setStep(nextStep);
      }
    } catch (err: unknown) {
      toast.error(errorMessage(err, tr("Erreur lors de la sauvegarde", "Error while saving")));
    } finally {
      setSaving(false);
    }
  };

  const validate = () => {
    if (step === 0) return data.full_name.trim().length > 1;
    if (step === 1) return data.phone.trim() && data.city.trim();
    if (step === 2) return data.school_name.trim() && data.class_level.trim();
    return true;
  };

  return (
    <OnboardingWizard
      title={tr("Bienvenue, futur élève", "Welcome, future student")}
      subtitle={tx("Personnalisons ton expérience d'apprentissage")}
      currentStep={step}
      totalSteps={STEPS.length}
      stepTitle={tx(STEPS[step])}
      canProceed={Boolean(validate())}
      isSubmitting={saving}
      onPrev={() => setStep((s) => Math.max(0, s - 1))}
      onNext={() => saveStep(step + 1)}
      onFinish={() => saveStep(STEPS.length, true)}
    >
      {step === 0 && (
        <>
          <AvatarUpload value={data.avatar_url} onChange={(u) => set('avatar_url', u)} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Label>{tr("Nom complet *", "Full name *")}</Label>
              <Input value={data.full_name} onChange={(e) => set('full_name', e.target.value)} placeholder="Jean Dupont" /></div>
            <div><Label>{tr("Genre", "Gender")}</Label>
              <Select value={data.gender} onValueChange={(v) => set('gender', v)}>
                <SelectTrigger><SelectValue placeholder={tr("Choisir", "Choose")} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">{tr("Masculin", "Male")}</SelectItem>
                  <SelectItem value="female">{tr("Féminin", "Female")}</SelectItem>
                  <SelectItem value="other">{tr("Autre", "Other")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div><Label>{tr("Date de naissance", "Date of birth")}</Label>
              <Input type="date" value={data.date_of_birth} onChange={(e) => set('date_of_birth', e.target.value)} />
              {data.date_of_birth && <p className="mt-1 text-xs text-muted-foreground">{tx('Âge :')} {computeAge(data.date_of_birth)} {tx('ans')}</p>}
            </div>
          </div>
        </>
      )}
      {step === 1 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div><Label>{tr("Téléphone *", "Phone *")}</Label><Input value={data.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+243…" /></div>
          <div><Label>{tr("Pays", "Country")}</Label><Input value={data.country} onChange={(e) => set('country', e.target.value)} /></div>
          <div><Label>{tr("Ville *", "City *")}</Label><Input value={data.city} onChange={(e) => set('city', e.target.value)} /></div>
          <div className="sm:col-span-2"><Label>{tr("Adresse", "Address")}</Label><Input value={data.address} onChange={(e) => set('address', e.target.value)} /></div>
          <div><Label>{tr("Contact d'urgence — nom", "Emergency contact — name")}</Label><Input value={data.emergency_contact_name} onChange={(e) => set('emergency_contact_name', e.target.value)} /></div>
          <div><Label>{tr("Contact d'urgence — téléphone", "Emergency contact — phone")}</Label><Input value={data.emergency_contact_phone} onChange={(e) => set('emergency_contact_phone', e.target.value)} /></div>
        </div>
      )}
      {step === 2 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><Label>{tr("Nom de l'école *", "School name *")}</Label><Input value={data.school_name} onChange={(e) => set('school_name', e.target.value)} /></div>
          <div><Label>{tr("ID élève (optionnel)", "Student ID (optional)")}</Label><Input value={data.student_id_external} onChange={(e) => set('student_id_external', e.target.value)} /></div>
          <div><Label>{tr("Classe / Niveau *", "Class / Level *")}</Label><Input value={data.class_level} onChange={(e) => set('class_level', e.target.value)} placeholder={tr("ex. 5ème", "e.g. Grade 8")} /></div>
          <div className="sm:col-span-2"><Label>{tr("Langue d'apprentissage préférée", "Preferred learning language")}</Label>
            <Select value={data.learning_language} onValueChange={(v) => set('learning_language', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="fr">{tr("Français", "French")}</SelectItem>
                <SelectItem value="en">{tr("Anglais", "English")}</SelectItem>
                <SelectItem value="sw">{tr("Swahili", "Swahili")}</SelectItem>
                <SelectItem value="ln">{tr("Lingala", "Lingala")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      )}
      {step === 3 && (
        <div className="space-y-4">
          <div><Label>{tr("Objectifs académiques", "Academic goals")}</Label>
            <Textarea rows={3} value={data.academic_goals} onChange={(e) => set('academic_goals', e.target.value)} placeholder={tr("Que veux-tu accomplir cette année ?", "What do you want to achieve this year?")} /></div>
          <div><Label>{tr("Matières d'intérêt (séparées par virgules)", "Subjects of interest (comma separated)")}</Label>
            <Input value={data.subjects_of_interest} onChange={(e) => set('subjects_of_interest', e.target.value)} placeholder={tr("Maths, Sciences, Histoire", "Maths, Sciences, History")} /></div>
          <div><Label>{tr("Matières à renforcer", "Subjects to strengthen")}</Label>
            <Input value={data.weak_subjects} onChange={(e) => set('weak_subjects', e.target.value)} placeholder={tr("Français, Anglais", "French, English")} /></div>
        </div>
      )}
      {step === 4 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><Label>{tr("Nom du parent / tuteur", "Parent / guardian name")}</Label><Input value={data.guardian_name} onChange={(e) => set('guardian_name', e.target.value)} /></div>
          <div><Label>{tr("Téléphone tuteur", "Guardian phone")}</Label><Input value={data.guardian_phone} onChange={(e) => set('guardian_phone', e.target.value)} /></div>
          <div><Label>{tr("Email tuteur", "Guardian email")}</Label><Input type="email" value={data.guardian_email} onChange={(e) => set('guardian_email', e.target.value)} /></div>
        </div>
      )}
    </OnboardingWizard>
  );
}
