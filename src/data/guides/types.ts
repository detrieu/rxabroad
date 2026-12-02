// How to bring your own supply into a country, restating what its government publishes.
// Only countries whose rule is too involved for the one-line warning on the travel card have a guide.

export type GuideLink = { label: string; href: string };

export type GuideSection = {
  title: string;
  body: string;
  steps?: string[];
  link: GuideLink;
};

export type CountryGuide = {
  intro: string;
  sections: GuideSection[];
  /** The government page the guide mainly restates. Each section also links its own source. */
  source: string;
  /** YYYY-MM-DD a pharmacist last reviewed the guide. Unset until reviewed. */
  reviewedAt?: string;
  /** Who reviewed it. Always "pharmacist": the pharmacist's name appears only on /about (see CLAUDE.md). */
  reviewedBy?: 'pharmacist';
};
