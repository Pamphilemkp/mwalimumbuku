"use client";

import { useState, type ReactNode } from 'react';
import { Link, Navigate } from '@/src/lib/next-router';
import { motion } from 'framer-motion';
import { registerAccountAction } from '@/features/auth/actions';
import { rememberAuthIntent } from '@/features/auth/link-landing';
import { translateAuthMessage } from '@/features/auth/copy';
import { useAuth } from '@/src/hooks/useAuth';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { Textarea } from '@/src/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/src/components/ui/select';
import { Mail, Lock, User, Phone, MapPin, GraduationCap, Briefcase, Users, type LucideIcon } from 'lucide-react';
import { toast } from '@/src/components/ui/sonner';
import { useHydrated } from '@/src/hooks/useHydrated';
import { useLanguage } from '@/src/i18n/LanguageContext';
import LanguageSwitcher from '@/src/components/LanguageSwitcher';
import PasswordStrength from '@/src/components/PasswordStrength';
import { ageInYears } from '@/src/lib/time';
import Image from 'next/image';
const logo = "/logo.png";

function SignupSection({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <div className="space-y-3 rounded-lg border border-border/60 bg-card/50 p-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Icon className="h-4 w-4 text-primary" /> {title}
      </div>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

type SignupRoleKey = 'student' | 'parent';

export default function Signup({ initialRole = 'student' }: { initialRole?: SignupRoleKey }) {
  const hydrated = useHydrated();
  const { t, tr, tx, lang } = useLanguage();
  const { user, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  // Account
  const [role, setRole] = useState<SignupRoleKey>(initialRole);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Common profile
  const [fullName, setFullName] = useState('');
    const [gender, setGender] = useState('');
  const [dob, setDob] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [country, setCountry] = useState('RDC');
  const [city, setCity] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('fr');

  // Student
  const [schoolName, setSchoolName] = useState('');
  const [classLevel, setClassLevel] = useState('');
  const [learningLanguage, setLearningLanguage] = useState('fr');
  const [subjectsInterest, setSubjectsInterest] = useState('');
  const [weakSubjects, setWeakSubjects] = useState('');
  const [academicGoals, setAcademicGoals] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [guardianEmail, setGuardianEmail] = useState('');

  // Parent
  const [occupation, setOccupation] = useState('');
  const [relationship, setRelationship] = useState('parent');
  const [numChildren, setNumChildren] = useState(1);

  // Teacher (self-signup blocked by trigger, but kept for reference)
  // Removed: teachers are manually created by admins

  if (!authLoading && user) return <Navigate to="/dashboard" replace />;

  const computeAge = (d: string) => ageInYears(d);

  const validate = (): string | null => {
    if (!fullName.trim()) return 'Nom complet requis';
    if (!email.trim()) return 'Email requis';
    if (password.length < 8) return t.auth.passwordTooShort;
    if (!phone.trim()) return tx('Téléphone requis');
    if (!city.trim()) return 'Ville requise';
    if (role === 'student' && !schoolName.trim()) return tx("Nom de l'école requis");
    if (role === 'student' && !classLevel.trim()) return 'Classe / niveau requis';
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validate();
    if (err) { toast.error(err); return; }

    setLoading(true);
    // The server action checks the role, applies rate limits and creates the account. The other
    // details go with it and are saved to the profile on first sign-in.
    rememberAuthIntent('signup');
    const result = await registerAccountAction({
      role,
      email,
      password,
      fullName,
      profile: {
        gender, dateOfBirth: dob, phone, address, country, city, preferredLanguage,
        schoolName, classLevel, learningLanguage, subjectsInterest, weakSubjects, academicGoals,
        guardianName, guardianPhone, guardianEmail,
        occupation, relationship, numChildren,
      },
    }).catch(() => null);
    setLoading(false);
    if (!result) {
      toast.error(tr("Connexion impossible. Vérifiez votre réseau et réessayez : vos informations sont conservées.", "Could not connect. Check your network and try again: your details are kept."));
      return;
    }
    if (result.status === 'failed') {
      toast.error(translateAuthMessage(result.message, lang));
      return;
    }
    setSuccess(true);
  };

  if (success) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background p-8">
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="max-w-md text-center space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
            <Mail className="h-8 w-8 text-primary" />
          </div>
          <h2 className="font-display text-2xl font-bold">{t.auth.checkEmail}</h2>
          <p className="text-muted-foreground">{t.auth.confirmSent} <strong>{email}</strong>. {t.auth.clickActivate}</p>
          <Link to="/login"><Button variant="outline" className="mt-4">{t.auth.backToLogin}</Button></Link>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh">
      <div className="hidden lg:flex lg:w-2/5 items-center justify-center p-12 sticky top-0 h-dvh" style={{ background: 'var(--gradient-hero)' }}>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-md text-center">
          <Image src={logo} alt="Mwalimu Mbuku" width={96} height={96} className="mx-auto mb-6 h-24 w-24 object-contain" />
          <h1 className="mb-4 font-display text-4xl font-bold text-primary-foreground">{t.auth.joinUs}</h1>
          <p className="text-lg text-primary-foreground/80">{t.auth.startJourney}</p>
        </motion.div>
      </div>

      <div className="flex w-full lg:w-3/5 items-start justify-center p-6 sm:p-10">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="w-full max-w-2xl space-y-6">
          <div className="flex justify-end"><LanguageSwitcher variant="outline" /></div>
          <div className="lg:hidden text-center">
            <Image src={logo} alt="Mwalimu Mbuku" width={96} height={96} className="mx-auto mb-3 h-14 w-14 object-contain" />
            <h1 className="font-display text-2xl font-bold">{t.appName}</h1>
          </div>
          <div>
            <h2 className="font-display text-3xl font-bold">{t.auth.createAccount}</h2>
            <p className="mt-2 text-muted-foreground">{tr("Remplissez tout en une seule étape — pas d'onboarding supplémentaire.", "Fill everything in one step — no extra onboarding.")}</p>
          </div>

          <form method="post" onSubmit={handleSubmit} className="space-y-5">
            <SignupSection icon={User} title={tr("Type de compte", "Account type")}>
              <div className="space-y-2">
                <Label htmlFor="signup-field-1">{t.auth.iAmA}</Label>
                <Select value={role} onValueChange={(v) => setRole(v as SignupRoleKey)}>
                  <SelectTrigger id="signup-field-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="student">{t.auth.student}</SelectItem>
                    <SelectItem value="parent">{t.auth.parent}</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">{tr("Les comptes Enseignant sont créés par un administrateur.", "Teacher accounts are created by an administrator.")}</p>
              </div>
            </SignupSection>

            <SignupSection icon={Lock} title={tr("Identifiants de connexion", "Sign-in details")}>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="email">{t.auth.email} *</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input id="email" type="email" className="pl-10" value={email} onChange={(e) => setEmail(e.target.value)} required />
                  </div>
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="password">{t.auth.password} *</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input id="password" type="password" className="pl-10" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
                  </div>
                  <PasswordStrength password={password} />
                </div>
              </div>
            </SignupSection>

            <SignupSection icon={User} title={tr("Identité", "Identity")}>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2 space-y-2">
                  <Label htmlFor="signup-field-2">{t.auth.fullName} *</Label>
                  <Input id="signup-field-2" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Jean Dupont" required />
                </div>
                {role === 'student' && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="signup-field-3">{tr("Genre", "Gender")}</Label>
                      <Select value={gender} onValueChange={setGender}>
                        <SelectTrigger id="signup-field-3"><SelectValue placeholder={tr("Choisir", "Choose")} /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="male">{tr("Masculin", "Male")}</SelectItem>
                          <SelectItem value="female">{tr("Féminin", "Female")}</SelectItem>
                          <SelectItem value="other">{tr("Autre", "Other")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="signup-field-4">{tr("Date de naissance", "Date of birth")}</Label>
                      <Input id="signup-field-4" type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
                      {dob && <p className="text-xs text-muted-foreground">{tx('Âge :')} {computeAge(dob)} {tx('ans')}</p>}
                    </div>
                  </>
                )}
              </div>
            </SignupSection>

            <SignupSection icon={MapPin} title={tr("Coordonnées", "Contact details")}>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="signup-field-5">{tr("Téléphone *", "Phone *")}</Label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input id="signup-field-5" className="pl-10" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+243…" required />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-field-6">{tr("Pays", "Country")}</Label>
                  <Input id="signup-field-6" value={country} onChange={(e) => setCountry(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-field-7">{tr("Ville *", "City *")}</Label>
                  <Input id="signup-field-7" value={city} onChange={(e) => setCity(e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-field-8">{tr("Langue préférée", "Preferred language")}</Label>
                  <Select value={preferredLanguage} onValueChange={setPreferredLanguage}>
                    <SelectTrigger id="signup-field-8"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="fr">{tr("Français", "French")}</SelectItem>
                      <SelectItem value="en">{tr("Anglais", "English")}</SelectItem>
                      <SelectItem value="sw">{tr("Swahili", "Swahili")}</SelectItem>
                      <SelectItem value="ln">{tr("Lingala", "Lingala")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="signup-field-9">{tr("Adresse", "Address")}</Label>
                  <Input id="signup-field-9" value={address} onChange={(e) => setAddress(e.target.value)} />
                </div>
              </div>
            </SignupSection>

            {role === 'student' && (
              <>
                <SignupSection icon={GraduationCap} title={tr("Scolarité", "Schooling")}>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="signup-field-10">{tr("Nom de l'école *", "School name *")}</Label>
                      <Input id="signup-field-10" value={schoolName} onChange={(e) => setSchoolName(e.target.value)} required />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="signup-field-11">{tr("Classe / Niveau *", "Class / Level *")}</Label>
                      <Input id="signup-field-11" value={classLevel} onChange={(e) => setClassLevel(e.target.value)} placeholder={tr("ex. 5ème", "e.g. Grade 8")} required />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="signup-field-12">{tr("Langue d'apprentissage", "Learning language")}</Label>
                      <Select value={learningLanguage} onValueChange={setLearningLanguage}>
                        <SelectTrigger id="signup-field-12"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="fr">{tr("Français", "French")}</SelectItem>
                          <SelectItem value="en">{tr("Anglais", "English")}</SelectItem>
                          <SelectItem value="sw">{tr("Swahili", "Swahili")}</SelectItem>
                          <SelectItem value="ln">{tr("Lingala", "Lingala")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="signup-field-13">{tr("Matières d'intérêt (séparées par virgules)", "Subjects of interest (comma separated)")}</Label>
                      <Input id="signup-field-13" value={subjectsInterest} onChange={(e) => setSubjectsInterest(e.target.value)} placeholder={tr("Maths, Sciences", "Maths, Sciences")} />
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="signup-field-14">{tr("Matières à renforcer", "Subjects to strengthen")}</Label>
                      <Input id="signup-field-14" value={weakSubjects} onChange={(e) => setWeakSubjects(e.target.value)} placeholder={tr("Français, Anglais", "French, English")} />
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="signup-field-15">{tr("Objectifs académiques", "Academic goals")}</Label>
                      <Textarea id="signup-field-15" rows={2} value={academicGoals} onChange={(e) => setAcademicGoals(e.target.value)} />
                    </div>
                  </div>
                </SignupSection>

                <SignupSection icon={Users} title={tr("Parent / Tuteur", "Parent / Guardian")}>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="signup-field-16">{tr("Nom du tuteur", "Guardian name")}</Label>
                      <Input id="signup-field-16" value={guardianName} onChange={(e) => setGuardianName(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="signup-field-17">{tr("Téléphone tuteur", "Guardian phone")}</Label>
                      <Input id="signup-field-17" value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="signup-field-18">{tr("Email tuteur", "Guardian email")}</Label>
                      <Input id="signup-field-18" type="email" value={guardianEmail} onChange={(e) => setGuardianEmail(e.target.value)} />
                    </div>
                  </div>
                </SignupSection>
              </>
            )}

            {role === 'parent' && (
              <SignupSection icon={Briefcase} title={tr("Informations parent", "Parent information")}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="signup-field-19">{tr("Profession", "Occupation")}</Label>
                    <Input id="signup-field-19" value={occupation} onChange={(e) => setOccupation(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-field-20">{tr("Lien avec l'enfant", "Relationship to the child")}</Label>
                    <Select value={relationship} onValueChange={setRelationship}>
                      <SelectTrigger id="signup-field-20"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="parent">{tr("Parent", "Parent")}</SelectItem>
                        <SelectItem value="mother">{tr("Mère", "Mother")}</SelectItem>
                        <SelectItem value="father">{tr("Père", "Father")}</SelectItem>
                        <SelectItem value="guardian">{tr("Tuteur", "Guardian")}</SelectItem>
                        <SelectItem value="other">{tr("Autre", "Other")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-field-21">{tr("Nombre d'enfants", "Number of children")}</Label>
                    <Input id="signup-field-21" type="number" min={1} value={numChildren} onChange={(e) => setNumChildren(parseInt(e.target.value) || 1)} />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">{tr("Vous pourrez ajouter les détails de chaque enfant depuis votre tableau de bord.", "You can add each child's details from your dashboard.")}</p>
              </SignupSection>
            )}

            <Button type="submit" className="w-full" size="lg" disabled={loading || !hydrated}>
              {loading ? t.auth.creatingAccount : t.auth.createAccount}
            </Button>
          </form>

          <p className="text-center text-sm text-muted-foreground">
            {t.auth.alreadyAccount}{' '}
            <Link to="/login" className="font-medium text-primary hover:underline">{t.auth.signIn}</Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
