"use client";

import { useState } from 'react';
import { Link, useNavigate, Navigate } from '@/src/lib/next-router';
import { motion } from 'framer-motion';
import { signIn } from '@/src/lib/auth';
import { useAuth } from '@/src/hooks/useAuth';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { Mail, Lock } from 'lucide-react';
import { toast } from '@/src/components/ui/sonner';
import { useHydrated } from '@/src/hooks/useHydrated';
import { useLanguage } from '@/src/i18n/LanguageContext';
import LanguageSwitcher from '@/src/components/LanguageSwitcher';
import Image from 'next/image';
const logo = "/logo.png";

/** Supabase answers in English; show the common ones in the visitor's language and keep any other text as sent. */
function signInMessage(message: string, tr: (fr: string, en: string) => string): string {
  const text = message.toLowerCase();
  if (text.includes('invalid login credentials')) return tr('E-mail ou mot de passe incorrect.', 'Incorrect email or password.');
  if (text.includes('email not confirmed')) return tr("Votre e-mail n'est pas encore confirmé. Ouvrez le lien reçu par e-mail.", 'Your email is not confirmed yet. Open the link we sent you.');
  if (text.includes('rate limit') || text.includes('too many')) return tr('Trop de tentatives. Patientez quelques minutes.', 'Too many attempts. Please wait a few minutes.');
  return message;
}

export default function Login() {
  const hydrated = useHydrated();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { t, tr } = useLanguage();
  const [formError, setFormError] = useState<string | null>(null);
  const { user, loading: authLoading } = useAuth();

  // The server page already redirected anyone with a session, so the form is shown at once.
  // If a session appears while the page is open (another tab signed in), move on.
  if (!authLoading && user) return <Navigate to="/dashboard" replace />;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // Read the fields themselves: text typed before the page finished loading is in the input but not yet in state.
    const data = new FormData(e.currentTarget);
    const typedEmail = String(data.get('email') ?? email);
    const typedPassword = String(data.get('password') ?? password);
    setLoading(true);
    setFormError(null);
    try {
      const { error } = await signIn(typedEmail, typedPassword);
      setLoading(false);
      if (error) {
        const text = signInMessage(error.message, tr);
        setFormError(text);
        toast.error(text);
      } else navigate('/dashboard');
    } catch {
      setLoading(false);
      setFormError(t.loadState.error);
      toast.error(t.loadState.error);
    }
  };

  return (
    <div className="flex min-h-dvh">
      <div className="hidden lg:flex lg:w-1/2 items-center justify-center p-12" style={{ background: 'var(--gradient-hero)' }}>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="max-w-md text-center">
          <Image src={logo} alt="Mwalimu Mbuku" width={96} height={96} className="mx-auto mb-6 h-24 w-24 object-contain" />
          <h1 className="mb-4 font-display text-4xl font-bold text-primary-foreground">{t.appName}</h1>
          <p className="text-lg text-primary-foreground/80">{t.auth.empowering}</p>
        </motion.div>
      </div>

      <div className="flex w-full lg:w-1/2 items-center justify-center p-8">
        <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5, delay: 0.2 }} className="w-full max-w-md space-y-8">
          <div className="flex justify-end"><LanguageSwitcher variant="outline" /></div>
          <div className="lg:hidden mb-8 text-center">
            <Image src={logo} alt="Mwalimu Mbuku" width={96} height={96} className="mx-auto mb-3 h-16 w-16 object-contain" />
            <h1 className="font-display text-2xl font-bold text-foreground">{t.appName}</h1>
          </div>
          <div>
            <h2 className="font-display text-3xl font-bold text-foreground">{t.auth.welcomeBack}</h2>
            <p className="mt-2 text-muted-foreground">{t.auth.signInContinue}</p>
          </div>
          <form method="post" onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email">{t.auth.email}</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input id="email" name="email" type="email" placeholder="you@example.com" className="pl-10" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">{t.auth.password}</Label>
                <Link to="/forgot-password" className="inline-flex min-h-11 items-center text-sm text-primary hover:underline">{t.auth.forgotPassword}</Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input id="password" name="password" type="password" placeholder="••••••••" className="pl-10" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
            </div>
            {formError ? (
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{formError}</p>
            ) : null}
            <Button type="submit" className="w-full" size="lg" disabled={loading || !hydrated} loading={loading}>
              {loading ? t.auth.signingIn : t.auth.signIn}
            </Button>
          </form>
          <p className="text-center text-sm text-muted-foreground">
            {t.auth.noAccount}{' '}
            <Link to="/signup" className="inline-flex min-h-11 items-center font-medium text-primary hover:underline">{t.auth.signUp}</Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
