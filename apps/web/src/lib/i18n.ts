import type { SupportedLocale } from '@influence-ai/shared';

export interface CopySet {
  readonly navOverview: string;
  readonly navBrands: string;
  readonly navCreators: string;
  readonly navAgents: string;
  readonly navStudio: string;
  readonly navAdmin: string;
  readonly navHealth: string;
  readonly navAccount: string;
  readonly navAuth: string;
  readonly overviewTitle: string;
  readonly overviewSubtitle: string;
  readonly foundationTag: string;
  readonly liveSystemTitle: string;
  readonly noFakeDataNote: string;
  readonly healthTitle: string;
  readonly healthSubtitle: string;
  readonly refresh: string;
  readonly signIn: string;
  readonly createAccount: string;
  readonly signOut: string;
  readonly brandOnboardingTitle: string;
  readonly creatorOnboardingTitle: string;
}

export const COPY: Readonly<Record<SupportedLocale, CopySet>> = {
  'en-IN': {
    navOverview: 'Overview',
    navBrands: 'Brands',
    navCreators: 'Creators',
    navAgents: 'AI Agent',
    navStudio: 'AI Studio',
    navAdmin: 'Admin',
    navHealth: 'System Health',
    navAccount: 'Account',
    navAuth: 'Sign In',
    overviewTitle: 'Operating system for India-first influencer marketing',
    overviewSubtitle:
      'Phase 1 live: real authentication, Brand & Creator onboarding, INR campaign management, and strict data isolation backed by PostgreSQL.',
    foundationTag: 'Phase 1 · v0.2',
    liveSystemTitle: 'Live backend snapshot',
    noFakeDataNote:
      'No placeholder campaign numbers or fake creator profiles are displayed. Every metric is explicitly labelled as Demo, Self-reported, Verified, or Live.',
    healthTitle: 'System Health',
    healthSubtitle:
      'Real-time connectivity check against the Hono API server, PostgreSQL database, and AI gateway.',
    refresh: 'Check again',
    signIn: 'Sign in',
    createAccount: 'Create account',
    signOut: 'Sign out',
    brandOnboardingTitle: 'Set up your brand workspace',
    creatorOnboardingTitle: 'Set up your creator profile',
  },
  'hi-Latn-IN': {
    navOverview: 'Overview',
    navBrands: 'Brands',
    navCreators: 'Creators',
    navAgents: 'AI Agent',
    navStudio: 'AI Studio',
    navAdmin: 'Admin',
    navHealth: 'System Health',
    navAccount: 'Account',
    navAuth: 'Sign In',
    overviewTitle: 'India-first influencer marketing ka smart OS',
    overviewSubtitle:
      'Phase 1 live hai: real login/signup, Brand aur Creator onboarding, INR campaign management, aur strict PostgreSQL data safety.',
    foundationTag: 'Phase 1 · v0.2',
    liveSystemTitle: 'Live backend status',
    noFakeDataNote:
      'Yahan koi fake campaign numbers ya nakli creator profiles nahi hain. Har metric par Demo, Self-reported, Verified, ya Live label hota hai.',
    healthTitle: 'System Health',
    healthSubtitle:
      'Hono API server, PostgreSQL database, aur AI gateway ka real-time live connection check.',
    refresh: 'Dobara check karein',
    signIn: 'Login karein',
    createAccount: 'Account banayein',
    signOut: 'Logout karein',
    brandOnboardingTitle: 'Apna brand workspace banayein',
    creatorOnboardingTitle: 'Apna creator profile banayein',
  },
};
