import type { WorkspaceTab } from '../types/gamebook';

export interface TutorialStep {
  id: string;
  tab: WorkspaceTab;
  sectionLabel: string;
  target: string;
  title: string;
  description: string;
  interactiveHint?: string;
  scrollBlock?: ScrollLogicalPosition;
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: 'season-switcher',
    tab: 'log',
    sectionLabel: 'Log Day',
    target: 'season-bar',
    title: 'Switch seasons or start a new one',
    description:
      'Use the < and > arrows or the dropdown menu to move between saved seasons, and tap the pencil icon anytime to rename the current season. At the newest season, the right button turns into + so you can start a new season.',
    interactiveHint: 'Tap + to create a fresh season for this tutorial (or press Next).',
    scrollBlock: 'start',
  },
  {
    id: 'season-name',
    tab: 'log',
    sectionLabel: 'Log Day',
    target: 'season-input-group',
    title: 'Name your shoot & season',
    description:
      'Enter your estate or syndicate name along with the season year (for example, "High Meadow - 2026/27"). The navigation arrows stay disabled while the new season is unnamed—press Enter or tap the tick button when finished.',
    interactiveHint: 'Type a name above and tap the tick (or press Enter / Next).',
    scrollBlock: 'start',
  },
  {
    id: 'day-details',
    tab: 'log',
    sectionLabel: 'Log Day',
    target: 'details-editor',
    title: 'Edit date, quarry & shots',
    description:
      'We have filled in a sample shoot day so you can see how it works. Add or adjust quarry species and counts, record total shots fired if known (to calculate hit average), and jot down weather or drive notes.',
    interactiveHint: 'Feel free to edit any sample details now before moving on.',
    scrollBlock: 'start',
  },
  {
    id: 'guns-editor',
    tab: 'log',
    sectionLabel: 'Log Day',
    target: 'guns-editor',
    title: 'Add guns & guests present',
    description:
      'Add each gun one by one with autocomplete from previous days, or switch to Paste List to drop in a whole line at once. Your gun list powers the personalized printed shoot cards.',
    interactiveHint: 'Try adding, removing, or renaming a sample gun.',
    scrollBlock: 'start',
  },
  {
    id: 'save-day',
    tab: 'log',
    sectionLabel: 'Log Day',
    target: 'save-day-action',
    title: 'Save this day to your summary',
    description:
      'When your details look right, press Save Day so it appears in your Season Summary—clicking Save Day will automatically jump you straight to your Shoot Cards preview.',
    interactiveHint: 'Click Save Day now to continue to Card Preview.',
    scrollBlock: 'nearest',
  },
  {
    id: 'card-preview',
    tab: 'cards',
    sectionLabel: 'Shoot Cards',
    target: 'card-preview',
    title: 'Preview & print shoot cards',
    description:
      'Each gun gets a personalized card with a randomly shuffled running order so everyone draws a fair list. Use the arrows to browse copies, hit Reshuffle for a new order, or press Print Cards when ready.',
    scrollBlock: 'start',
  },
  {
    id: 'card-settings',
    tab: 'cards',
    sectionLabel: 'Shoot Cards',
    target: 'card-settings',
    title: 'Adjust card & print settings',
    description:
      'Choose how many copies or page ranges to print, switch between A6 and A5 pre-scored cardstock, pick Traditional or Modern typography, and toggle the center fold line or cardholder emphasis.',
    scrollBlock: 'start',
  },
  {
    id: 'card-watermarks',
    tab: 'cards',
    sectionLabel: 'Shoot Cards',
    target: 'card-watermarks',
    title: 'Customize card watermarks',
    description:
      'Select from built-in artwork presets or upload your own estate crest or illustration. You can tune opacity, fade, and tone (color, sepia, or black & white), and use different images on each panel.',
    scrollBlock: 'center',
  },
  {
    id: 'summary-report',
    tab: 'summary',
    sectionLabel: 'Season Summary',
    target: 'summary-report',
    title: 'View & print season stats',
    description:
      'See total shoot days, season bag, shot totals, hit average, and quarry breakdowns in one place. Use the Print Summary button in the top bar for a formatted printout, or Export CSV at the bottom of the settings panel.',
    scrollBlock: 'start',
  },
  {
    id: 'summary-released',
    tab: 'summary',
    sectionLabel: 'Season Summary',
    target: 'released-birds',
    title: 'Declare birds released',
    description:
      'Enter how many birds were released for each species this season. Once added, your summary automatically calculates overall and per-species return percentages.',
    scrollBlock: 'center',
  },
  {
    id: 'summary-regulars',
    tab: 'summary',
    sectionLabel: 'Season Summary',
    target: 'regular-guns',
    title: 'Manage regular guns & syndicate',
    description:
      'Keep your season list of regular guns or syndicate members here. You can display them on your printed Season Summary and quick-fill them onto future shoot days in one click.',
    scrollBlock: 'center',
  },
  {
    id: 'summary-images',
    tab: 'summary',
    sectionLabel: 'Season Summary',
    target: 'summary-images',
    title: 'Set header & watermark images',
    description:
      'Personalize your printed season summary with an estate crest or header image plus a subtle page watermark—adjustable for opacity, fade, and tone right inside Summary Settings.',
    scrollBlock: 'center',
  },
];
