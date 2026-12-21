import type { ImageMetadata } from 'astro';

import globalPopulationAnalytics from '@assets/dashboard/global-population-analytics.png';
import himalayanExpeditionsThumbnail from '@assets/dashboard/himalayan-expeditions.png';
import votdHallOfFame from '@assets/dashboard/votd-hall-of-fame.png';

export interface Dashboard {
  title: string;
  description: string;
  competition: string;
  url: string;
  thumbnail: ImageMetadata;
}

const dashboards: Dashboard[] = [
  {
    title: 'Global Population Analytics',
    description: "How many times over has each country's population grown since 1960?",
    competition: 'Makeover Monday',
    url: '/dashboard/makeover-monday/2026/w39/global-population-analytics/',
    thumbnail: globalPopulationAnalytics,
  },
  {
    title: 'Himalayan Expeditions',
    description:
      'A century of climbing the world’s highest peaks: 10,364 expeditions, 76,519 climbers and 468 peaks.',
    competition: 'Makeover Monday',
    url: '/dashboard/makeover-monday/2026/w48/himalayan-expeditions/',
    thumbnail: himalayanExpeditionsThumbnail,
  },
  {
    title: 'The VOTD Hall of Fame',
    description:
      'Celebrating the creators, ideas and visualizations recognized as Tableau’s Viz of the Day.',
    competition: 'VOTD',
    url: '/dashboard/viz-of-the-day/',
    thumbnail: votdHallOfFame,
  },
];

export default dashboards;
