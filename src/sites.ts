import type { SiteId } from './router';

export interface SiteDefinition {
  id: SiteId;
  title: string;
  shortTitle: string;
  description: string;
  siteUrl: string;
  repoUrl: string;
  accent: string;
  icon: string;
}

export const sites: SiteDefinition[] = [
  {
    id: 'intro-lit',
    title: 'Lit Framework 完全指南',
    shortTitle: 'Lit',
    description: '從概念、元件生命週期到實務模式，系統化整理 Lit Framework 的核心知識。',
    siteUrl: 'https://kw0006667.github.io/IntroAboutLitFramework/',
    repoUrl: 'https://github.com/kw0006667/IntroAboutLitFramework',
    accent: '#3f8cff',
    icon: 'LT',
  },
  {
    id: 'frontend-guide',
    title: '資深前端工程師技術指南',
    shortTitle: 'Frontend',
    description: '以前端工程視角整理架構、效能、工程化與進階面試能力。',
    siteUrl: 'https://kw0006667.github.io/FrontEndTechGuide/',
    repoUrl: 'https://github.com/kw0006667/FrontEndTechGuide',
    accent: '#0f9d7a',
    icon: 'FE',
  },
  {
    id: 'system-design',
    title: '系統設計實戰手冊',
    shortTitle: 'System',
    description: '從基礎服務拆解到進階系統設計題型，聚焦面試實戰與架構理解。',
    siteUrl: 'https://kw0006667.github.io/SystemDesignGuidance/',
    repoUrl: 'https://github.com/kw0006667/SystemDesignGuidance',
    accent: '#ef7d48',
    icon: 'SD',
  },
  {
    id: 'book-of-dsa',
    title: 'Book of DSA',
    shortTitle: 'DSA',
    description: '資料結構、演算法與 LeetCode 題型索引整合成可持續閱讀的實戰手冊。',
    siteUrl: 'https://kw0006667.github.io/Book-of-DSA/',
    repoUrl: 'https://github.com/kw0006667/Book-of-DSA',
    accent: '#8d68ff',
    icon: 'DS',
  },
];

export const siteMap = new Map<SiteId, SiteDefinition>(
  sites.map((site) => [site.id, site]),
);
