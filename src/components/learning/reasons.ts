import type { Recommendation } from '@/lib/learning/recommend';

type Tr = (fr: string, en: string) => string;

/** The short, encouraging reason shown with every recommendation (never a judgement of the student). */
export function reasonText(r: Recommendation, tr: Tr): string {
  if (r.type === 'games') return tr('Pour ta mémoire et ta concentration', 'For your memory and focus');
  switch (r.reason) {
    case 'continue': return tr('Continue où tu t’es arrêté', 'Pick up where you left off');
    case 'practice_again': return tr('Encore un peu d’entraînement', 'A little more practice');
    case 'goal_reading': return tr('Pour mieux lire', 'To read better');
    case 'goal_math': return tr('Pour progresser en maths', 'To improve in maths');
    case 'subject_choice': return tr('Une matière que tu aimes', 'A subject you like');
    case 'next_step': return tr('La suite logique', 'The next step');
    default: return tr('Pour commencer', 'To start');
  }
}
