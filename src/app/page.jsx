import { preload } from 'react-dom';
import { LandingPageClient } from '@/components/LandingPageClient';

export default function HomePage() {
  preload('/landing/logo-slonest.webp', { as: 'image', fetchPriority: 'high' });
  preload('/landing/sloth_waving_hero.webp', { as: 'image', fetchPriority: 'high' });
  preload('/landing/hero_phone_splash_hd.webp', { as: 'image', fetchPriority: 'high' });

  return <LandingPageClient />;
}
