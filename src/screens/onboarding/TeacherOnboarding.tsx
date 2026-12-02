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
import { toast } from '@/src/components/ui/sonner';
import { useQueryClient } from '@tanstack/react-query';
import { errorMessage } from '@/src/lib/errors';
import { mergeKnown } from '@/src/lib/form';
import { useLanguage } from '@/src/i18n/LanguageContext';

const STEPS = ['Identité', 'Coordonnées', 'Qualifications', 'Enseignement', 'Disponibilités'];

const DEFAULTS = {
    full_name: '', avatar_url: '', phone: '', address: '', country: 'RDC', city: '',
    preferred_language: 'fr', qualification: '', years_experience: 0,
    subjects_taught: '', levels_handled: '', certifications: '', bio: '',
    availability_mon: '', availability_tue: '', availability_wed: '', availability_thu: '',
    availability_fri: '', availability_sat: '', availability_sun: '',
  };
type FormState = typeof DEFAULTS;

export default function TeacherOnboarding() {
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
      const [{ data: p }, { data: tp }] = await Promise.all([
        supabase.from('profiles').select('*').eq('user_id', userId).maybeSingle(),
        supabase.from('teacher_profiles').select('*').eq('user_id', userId).maybeSingle(),
      ]);
      if (cancelled || edited.current) return;
      const av = (tp?.availability ?? {}) as Record<string, string>;
      setData((d) => mergeKnown(d, p, tp, {
        subjects_taught: (tp?.subjects_taught ?? []).join(', '),
        levels_handled: (tp?.levels_handled ?? []).join(', '),
        certifications: (tp?.certifications ?? []).join(', '),
        availability_mon: av.mon ?? '', availability_tue: av.tue ?? '', availability_wed: av.wed ?? '',
        availability_thu: av.thu ?? '', availability_fri: av.fri ?? '', availability_sat: av.sat ?? '', availability_sun: av.sun ?? '',
      }));
      if (p?.onboarding_step) setStep(Math.min(p.onboarding_step, STEPS.length - 1));
    })();
    return () => { cancelled = true; };
  }, [user?.id]);

  const set = (k: keyof FormState, v: string | number) => {
    edited.current = true;
    setData((d) => ({ ...d, [k]: v }));
  };

  const saveStep = async (nextStep: number, complete = false) => {
    if (!user) return;
    setSaving(true);
    try {
      await supabase.from('profiles').update({
        full_name: data.full_name, avatar_url: data.avatar_url, phone: data.phone,
        address: data.address, country: data.country, city: data.city,
        preferred_language: data.preferred_language, bio: data.bio,
        onboarding_step: nextStep, onboarding_completed: complete,
      }).eq('user_id', user.id);

      await supabase.from('teacher_profiles').upsert({
        user_id: user.id,
        qualification: data.qualification,
        years_experience: Number(data.years_experience) || 0,
        subjects_taught: data.subjects_taught.split(',').map((s: string) => s.trim()).filter(Boolean),
        levels_handled: data.levels_handled.split(',').map((s: string) => s.trim()).filter(Boolean),
        certifications: data.certifications.split(',').map((s: string) => s.trim()).filter(Boolean),
        bio: data.bio,
        availability: {
          mon: data.availability_mon, tue: data.availability_tue, wed: data.availability_wed,
          thu: data.availability_thu, fri: data.availability_fri, sat: data.availability_sat, sun: data.availability_sun,
        },
      });

      if (complete) {
        await qc.invalidateQueries({ queryKey: ['onboarding-status'] });
        toast.success(tr("Profil complété !", tr("Profil complété !", "Profile completed!")));
        navigate('/dashboard');
      } else {
        setStep(nextStep);
      }
    } catch (err: unknown) {
      toast.error(errorMessage(err, tr("Erreur", "Error")));
    } finally {
      setSaving(false);
    }
  };

  const validate = () => {
    if (step === 0) return data.full_name.trim();
    if (step === 1) return data.phone.trim() && data.city.trim();
    if (step === 2) return data.qualification.trim();
    return true;
  };

  return (
    <OnboardingWizard
      title={tr("Bienvenue, enseignant", "Welcome, teacher")}
      subtitle={tx("Configurons votre profil pédagogique")}
      currentStep={step} totalSteps={STEPS.length} stepTitle={tx(STEPS[step])}
      canProceed={Boolean(validate())} isSubmitting={saving}
      onPrev={() => setStep((s) => Math.max(0, s - 1))}
      onNext={() => saveStep(step + 1)}
      onFinish={() => saveStep(STEPS.length, true)}
    >
      {step === 0 && (
        <>
          <AvatarUpload value={data.avatar_url} onChange={(u) => set('avatar_url', u)} />
          <div><Label>{tr("Nom complet *", "Full name *")}</Label><Input value={data.full_name} onChange={(e) => set('full_name', e.target.value)} /></div>
        </>
      )}
      {step === 1 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div><Label>{tr("Téléphone *", "Phone *")}</Label><Input value={data.phone} onChange={(e) => set('phone', e.target.value)} /></div>
          <div><Label>{tr("Pays", "Country")}</Label><Input value={data.country} onChange={(e) => set('country', e.target.value)} /></div>
          <div><Label>{tr("Ville *", "City *")}</Label><Input value={data.city} onChange={(e) => set('city', e.target.value)} /></div>
          <div className="sm:col-span-2"><Label>{tr("Adresse", "Address")}</Label><Input value={data.address} onChange={(e) => set('address', e.target.value)} /></div>
        </div>
      )}
      {step === 2 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><Label>{tr("Qualification *", "Qualification *")}</Label><Input value={data.qualification} onChange={(e) => set('qualification', e.target.value)} placeholder={tr("ex. Licence en Mathématiques", "e.g. Bachelor's in Mathematics")} /></div>
          <div><Label>{tr("Années d'expérience", "Years of experience")}</Label><Input type="number" value={data.years_experience} onChange={(e) => set('years_experience', e.target.value)} /></div>
          <div className="sm:col-span-2"><Label>{tr("Certifications (séparées par virgules)", "Certifications (comma separated)")}</Label><Input value={data.certifications} onChange={(e) => set('certifications', e.target.value)} /></div>
        </div>
      )}
      {step === 3 && (
        <div className="space-y-4">
          <div><Label>{tr("Matières enseignées (séparées par virgules)", "Subjects taught (comma separated)")}</Label>
            <Input value={data.subjects_taught} onChange={(e) => set('subjects_taught', e.target.value)} placeholder={tr("Maths, Physique", "Maths, Physics")} /></div>
          <div><Label>{tr("Niveaux / classes pris en charge", "Levels / classes covered")}</Label>
            <Input value={data.levels_handled} onChange={(e) => set('levels_handled', e.target.value)} placeholder={tr("6ème, 5ème, 4ème", "Grade 7, 8, 9")} /></div>
          <div><Label>{tr("Bio / À propos", "Bio / About")}</Label>
            <Textarea rows={4} value={data.bio} onChange={(e) => set('bio', e.target.value)} placeholder={tr("Parlez-nous de votre approche pédagogique", "Tell us about your teaching approach")} /></div>
        </div>
      )}
      {step === 4 && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">{tr("Indiquez vos plages horaires de disponibilité (texte libre).", "Describe the times you are available (free text).")}</p>
          {[
            ['mon', 'Lundi'], ['tue', 'Mardi'], ['wed', 'Mercredi'], ['thu', 'Jeudi'],
            ['fri', 'Vendredi'], ['sat', 'Samedi'], ['sun', 'Dimanche'],
          ].map(([k, label]) => {
            const field = `availability_${k}` as keyof FormState;
            return (
            <div key={k} className="grid grid-cols-3 items-center gap-3">
              <Label className="col-span-1">{label}</Label>
              <Input className="col-span-2" placeholder="ex. 14h-18h"
                value={data[field]} onChange={(e) => set(field, e.target.value)} />
            </div>
            );
          })}
        </div>
      )}
    </OnboardingWizard>
  );
}
