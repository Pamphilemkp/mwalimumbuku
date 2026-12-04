"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link, useLocation } from '@/src/lib/next-router';
import { useAuth } from '@/src/hooks/useAuth';
import { useApplySignupProfile } from '@/src/hooks/useApplySignupProfile';
import { Button } from '@/src/components/ui/button';
import { cn } from '@/src/lib/utils';
import { useLanguage } from '@/src/i18n/LanguageContext';
import LanguageSwitcher from '@/src/components/LanguageSwitcher';
import NotificationBell from '@/src/components/NotificationBell';
const logo = "/logo.png";
import {
  LogOut, User, Home, Award, Smile,
  Users, BarChart3, MessageSquare, Menu, X,
  PlusCircle, ClipboardList, CreditCard, MessageCircle, BookOpen, FileText, Gamepad2, Wrench, Play, Settings, NotebookPen, GraduationCap,
  HeartHandshake, Megaphone, UserCheck, LifeBuoy, Video, UsersRound, CalendarCheck, Ellipsis, Sparkles, LibraryBig,
} from 'lucide-react';
import Image from 'next/image';
import { useDisplayName } from '@/src/hooks/useProfile';

interface NavItem {
  labelKey: string;
  href: string;
  icon: React.ElementType;
}

const roleNavItems: Record<string, NavItem[]> = {
  student: [
    { labelKey: 'dashboard', href: '/dashboard', icon: Home },
    { labelKey: 'learn', href: '/dashboard/learn', icon: Sparkles },
    { labelKey: 'courses', href: '/dashboard/courses', icon: BookOpen },
    { labelKey: 'assignments', href: '/dashboard/assignments', icon: NotebookPen },
    { labelKey: 'liveSessions', href: '/dashboard/live-sessions', icon: Video },
    { labelKey: 'attendance', href: '/dashboard/attendance', icon: CalendarCheck },
    { labelKey: 'grades', href: '/dashboard/grades', icon: GraduationCap },
    { labelKey: 'myProgress', href: '/dashboard/progress', icon: BarChart3 },
    { labelKey: 'badges', href: '/dashboard/badges', icon: Award },
    { labelKey: 'games', href: '/dashboard/games', icon: Gamepad2 },
    { labelKey: 'toolbox', href: '/dashboard/toolbox', icon: Wrench },
    { labelKey: 'mood', href: '/dashboard/mood', icon: Smile },
    { labelKey: 'forum', href: '/dashboard/forum', icon: MessageSquare },
    { labelKey: 'messages', href: '/dashboard/messages', icon: MessageCircle },
    { labelKey: 'subscription', href: '/dashboard/subscription', icon: CreditCard },
    { labelKey: 'docs', href: '/dashboard/docs', icon: FileText },
    { labelKey: 'support', href: '/dashboard/support', icon: LifeBuoy },
    { labelKey: 'onboarding', href: '/dashboard/onboarding', icon: Play },
    { labelKey: 'profile', href: '/dashboard/profile', icon: User },
  ],
  teacher: [
    { labelKey: 'dashboard', href: '/dashboard', icon: Home },
    { labelKey: 'learn', href: '/dashboard/learn', icon: Sparkles },
    { labelKey: 'learnManage', href: '/dashboard/learn/manage', icon: LibraryBig },
    { labelKey: 'learnProgress', href: '/dashboard/learn/progress', icon: Sparkles },
    { labelKey: 'academic', href: '/dashboard/academic', icon: GraduationCap },
    { labelKey: 'myCourses', href: '/dashboard/my-courses', icon: BookOpen },
    { labelKey: 'createCourse', href: '/dashboard/create-course', icon: PlusCircle },
    { labelKey: 'studentResults', href: '/dashboard/results', icon: ClipboardList },
    { labelKey: 'submissions', href: '/dashboard/submissions', icon: NotebookPen },
    { labelKey: 'myStudents', href: '/dashboard/my-students', icon: UsersRound },
    { labelKey: 'attendance', href: '/dashboard/attendance', icon: CalendarCheck },
    { labelKey: 'liveSessions', href: '/dashboard/live-sessions', icon: Video },
    { labelKey: 'messages', href: '/dashboard/messages', icon: MessageCircle },
    { labelKey: 'forum', href: '/dashboard/forum', icon: MessageSquare },
    { labelKey: 'docs', href: '/dashboard/docs', icon: FileText },
    { labelKey: 'support', href: '/dashboard/support', icon: LifeBuoy },
    { labelKey: 'onboarding', href: '/dashboard/onboarding', icon: Play },
    { labelKey: 'profile', href: '/dashboard/profile', icon: User },
  ],
  parent: [
    { labelKey: 'dashboard', href: '/dashboard', icon: Home },
    { labelKey: 'myChildren', href: '/dashboard/children', icon: Users },
    { labelKey: 'learnProgress', href: '/dashboard/learn/progress', icon: Sparkles },
    { labelKey: 'myRole', href: '/dashboard/my-role', icon: HeartHandshake },
    { labelKey: 'progress', href: '/dashboard/child-progress', icon: BarChart3 },
    { labelKey: 'attendance', href: '/dashboard/attendance', icon: CalendarCheck },
    { labelKey: 'messages', href: '/dashboard/messages', icon: MessageCircle },
    { labelKey: 'forum', href: '/dashboard/forum', icon: MessageSquare },
    { labelKey: 'docs', href: '/dashboard/docs', icon: FileText },
    { labelKey: 'support', href: '/dashboard/support', icon: LifeBuoy },
    { labelKey: 'onboarding', href: '/dashboard/onboarding', icon: Play },
    { labelKey: 'profile', href: '/dashboard/profile', icon: User },
  ],
  admin: [
    { labelKey: 'dashboard', href: '/dashboard', icon: Home },
    { labelKey: 'learnManage', href: '/dashboard/learn/manage', icon: LibraryBig },
    { labelKey: 'learnProgress', href: '/dashboard/learn/progress', icon: Sparkles },
    { labelKey: 'users', href: '/dashboard/users', icon: Users },
    { labelKey: 'academic', href: '/dashboard/academic', icon: GraduationCap },
    { labelKey: 'assignTeachers', href: '/dashboard/assign-teachers', icon: UserCheck },
    { labelKey: 'announcements', href: '/dashboard/announcements', icon: Megaphone },
    { labelKey: 'manageCourses', href: '/dashboard/manage-courses', icon: BookOpen },
    { labelKey: 'createCourse', href: '/dashboard/create-course', icon: PlusCircle },
    { labelKey: 'studentResults', href: '/dashboard/results', icon: ClipboardList },
    { labelKey: 'submissions', href: '/dashboard/submissions', icon: NotebookPen },
    { labelKey: 'liveSessions', href: '/dashboard/live-sessions', icon: Video },
    { labelKey: 'analytics', href: '/dashboard/analytics', icon: BarChart3 },
    { labelKey: 'platformSettings', href: '/dashboard/settings', icon: Settings },
    { labelKey: 'courses', href: '/dashboard/courses', icon: BookOpen },
    { labelKey: 'games', href: '/dashboard/games', icon: Gamepad2 },
    { labelKey: 'toolbox', href: '/dashboard/toolbox', icon: Wrench },
    { labelKey: 'messages', href: '/dashboard/messages', icon: MessageCircle },
    { labelKey: 'forum', href: '/dashboard/forum', icon: MessageSquare },
    { labelKey: 'subscription', href: '/dashboard/subscription', icon: CreditCard },
    { labelKey: 'docs', href: '/dashboard/docs', icon: FileText },
    { labelKey: 'support', href: '/dashboard/support', icon: LifeBuoy },
    { labelKey: 'onboarding', href: '/dashboard/onboarding', icon: Play },
    { labelKey: 'profile', href: '/dashboard/profile', icon: User },
  ],
};

/** The four sections each role uses most. They sit in the bottom bar on phones and tablets. */
const primaryKeys: Record<string, string[]> = {
  student: ['dashboard', 'learn', 'games', 'toolbox'],
  parent: ['dashboard', 'myChildren', 'progress', 'messages'],
  teacher: ['dashboard', 'myCourses', 'submissions', 'messages'],
  admin: ['dashboard', 'users', 'academic', 'analytics'],
};

const DESKTOP_QUERY = '(min-width: 1024px)';
function subscribeDesktop(onChange: () => void) {
  const mql = window.matchMedia(DESKTOP_QUERY);
  mql.addEventListener('change', onChange);
  return () => mql.removeEventListener('change', onChange);
}
function useIsDesktop() {
  return useSyncExternalStore(subscribeDesktop, () => window.matchMedia(DESKTOP_QUERY).matches, () => false);
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, role, signOut: handleSignOut } = useAuth();
  useApplySignupProfile(user, role);
  const displayName = useDisplayName('—');
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const { t } = useLanguage();
  const isDesktop = useIsDesktop();
  const closeRef = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  const navItems = roleNavItems[role ?? 'student'] ?? roleNavItems.student;
  const primary = (primaryKeys[role ?? 'student'] ?? primaryKeys.student)
    .map((key) => navItems.find((item) => item.labelKey === key))
    .filter((item): item is NavItem => Boolean(item));
  const roleLabel = role ? role.charAt(0).toUpperCase() + role.slice(1) : '';
  const labelOf = (item: NavItem) => (t.nav as Record<string, string>)[item.labelKey] || item.labelKey;
  // On a phone or tablet the full list is a drawer; it is only focusable and readable while open.
  const drawerHidden = !isDesktop && !menuOpen;
  const drawerOpen = !isDesktop && menuOpen;

  const onSignOut = async () => {
    setSigningOut(true);
    await handleSignOut();
  };

  const openMenu = (event: React.MouseEvent<HTMLElement>) => {
    opener.current = event.currentTarget;
    setMenuOpen(true);
  };
  const closeMenu = () => {
    setMenuOpen(false);
    opener.current?.focus();
  };

  useEffect(() => {
    if (!drawerOpen) return;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        opener.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [drawerOpen]);

  const roleColor: Record<string, string> = {
    student: 'bg-primary/10 text-primary',
    parent: 'bg-secondary/10 text-secondary',
    teacher: 'bg-accent/10 text-accent',
    admin: 'bg-destructive/10 text-destructive',
  };

  return (
    <div className="flex min-h-dvh bg-background">
      {drawerOpen && (
        <div className="fixed inset-0 z-40 bg-foreground/30 lg:hidden" onClick={closeMenu} aria-hidden="true" />
      )}

      <aside
        data-shell
        id="app-drawer"
        inert={drawerHidden}
        aria-hidden={drawerHidden || undefined}
        aria-label={t.nav.primaryNav}
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[min(18rem,85vw)] flex-col overflow-y-auto overscroll-contain border-r border-border bg-card transition-transform duration-200 motion-reduce:transition-none lg:sticky lg:top-0 lg:h-dvh lg:w-64 lg:shrink-0 lg:translate-x-0',
          menuOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-16 shrink-0 items-center gap-2 border-b border-border px-4 pt-[env(safe-area-inset-top)] lg:px-6 lg:pt-0">
          <Image src={logo} alt="" width={96} height={96} className="h-10 w-10 object-contain" />
          <span className="font-display text-lg font-bold text-foreground">Mwalimu</span>
          <button
            ref={closeRef}
            type="button"
            className="ml-auto flex h-11 w-11 items-center justify-center rounded-full hover:bg-muted active:bg-muted lg:hidden"
            onClick={closeMenu}
            aria-label={t.nav.closeMenu}
          >
            <X className="h-5 w-5 text-muted-foreground" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4" aria-label={t.nav.allSections}>
          {navItems.map((item) => {
            const isActive = location.pathname === item.href;
            return (
              <Link key={item.href} to={item.href} onClick={() => setMenuOpen(false)}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors active:bg-muted',
                  isActive ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                )}>
                <item.icon className="h-4 w-4 shrink-0" />
                <span className="min-w-0 break-words">{labelOf(item)}</span>
              </Link>
            );
          })}
        </nav>

        <div className="shrink-0 space-y-3 border-t border-border p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <LanguageSwitcher variant="outline" />
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10">
              <User className="h-4 w-4 text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">
                {displayName}
              </p>
              <span className={cn('inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium', roleColor[role ?? 'student'])}>
                {roleLabel}
              </span>
            </div>
            <Button variant="ghost" size="icon" onClick={onSignOut} disabled={signingOut} className="h-11 w-11 shrink-0" title={t.logout} aria-label={t.logout}>
              <LogOut className={cn("h-4 w-4", signingOut && "animate-spin")} />
            </Button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header data-shell className="sticky top-0 z-30 flex min-h-14 items-center gap-2 border-b border-border bg-card px-2 pt-[env(safe-area-inset-top)] lg:hidden">
          <button
            type="button"
            onClick={openMenu}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-muted active:bg-muted"
            aria-label={t.nav.openMenu}
            aria-expanded={drawerOpen}
            aria-controls="app-drawer"
          >
            <Menu className="h-5 w-5 text-foreground" />
          </button>
          <Image src={logo} alt="" width={96} height={96} className="h-8 w-8 shrink-0 object-contain" />
          <span className="min-w-0 truncate font-display font-bold text-foreground">Mwalimu</span>
          <div className="ml-auto shrink-0">
            <NotificationBell />
          </div>
        </header>
        <div data-shell className="hidden h-12 items-center justify-end border-b border-border bg-card px-6 lg:flex">
          <NotificationBell />
        </div>
        <main className="min-w-0 flex-1 p-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:p-6 sm:pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:p-8">{children}</main>
      </div>

      <nav
        data-shell
        data-bottom-nav
        aria-label={t.nav.primaryNav}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <ul className="mx-auto flex max-w-xl items-stretch">
          {primary.map((item) => {
            const isActive = location.pathname === item.href;
            return (
              <li key={item.href} className="min-w-0 flex-1">
                <Link
                  to={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium leading-tight transition-colors active:bg-muted',
                    isActive ? 'text-primary' : 'text-muted-foreground',
                  )}
                >
                  <item.icon className="h-5 w-5 shrink-0" />
                  <span className="w-full truncate text-center">{item.labelKey === 'dashboard' ? t.nav.home : labelOf(item)}</span>
                </Link>
              </li>
            );
          })}
          <li className="min-w-0 flex-1">
            <button
              type="button"
              onClick={openMenu}
              aria-expanded={drawerOpen}
              aria-controls="app-drawer"
              className="flex min-h-14 w-full flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium leading-tight text-muted-foreground transition-colors active:bg-muted"
            >
              <Ellipsis className="h-5 w-5 shrink-0" />
              <span className="w-full truncate text-center">{t.nav.more}</span>
            </button>
          </li>
        </ul>
      </nav>
    </div>
  );
}
