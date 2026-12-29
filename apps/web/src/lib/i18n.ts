import type { SupportedLocale } from '@influence-ai/shared';

export interface CopySet {
  readonly navOverview: string;
  readonly navBrands: string;
  readonly navCreators: string;
  readonly navAgents: string;
  readonly navStudio: string;
  readonly navAdmin: string;
  readonly navHealth: string;
  readonly overviewTitle: string;
  readonly overviewSubtitle: string;
  readonly foundationTag: string;
  readonly liveSystemTitle: string;
  readonly noFakeDataNote: string;
  readonly healthTitle: string;
  readonly healthSubtitle: string;
  readonly refresh: string;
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
    overviewTitle: 'Operating system for India-first influencer marketing',
    overviewSubtitle:
      'Foundation build active. Five modular workspaces, strict brand/creator data isolation, INR-first utilities, and human-approved AI architecture — zero fabricated stats.',
    foundationTag: 'Foundation v0.1',
    liveSystemTitle: 'Live backend snapshot',
    noFakeDataNote:
      'No placeholder campaign numbers or fake creator profiles are displayed. Every live metric will be clearly labelled as Demo, Self-reported, Verified, or Live.',
    healthTitle: 'System Health',
    healthSubtitle:
      'Real-time connectivity check against the Hono API server, PostgreSQL database, and AI gateway.',
    refresh: 'Check again',
  },
  'hi-Latn-IN': {
    navOverview: 'Overview',
    navBrands: 'Brands',
    navCreators: 'Creators',
    navAgents: 'AI Agent',
    navStudio: 'AI Studio',
    navAdmin: 'Admin',
    navHealth: 'System Health',
    overviewTitle: 'India-first influencer marketing ka smart OS',
    overviewSubtitle:
      'Foundation build ready hai. Paanch modular workspaces, strict brand/creator data safety, INR-first tools, aur human-approved AI architecture — bina kisi fake data ke.',
    foundationTag: 'Foundation v0.1',
    liveSystemTitle: 'Live backend status',
    noFakeDataNote:
      'Yahan koi fake campaign numbers ya nakli creator profiles nahi dikhaye jaate. Har metric par Demo, Self-reported, Verified, ya Live ka clear label lagega.',
    healthTitle: 'System Health',
    healthSubtitle:
      'Hono API server, PostgreSQL database, aur AI gateway ka real-time live connection check.',
    refresh: 'Dobara check karein',
  },
};
