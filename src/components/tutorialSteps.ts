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
    id: 'season-name',
    tab: 'log',
    sectionLabel: 'Log Day',
    target: 'season-input-group',
    title: 'Name your shoot & season',
    description:
      'Enter your estate or syndicate name along with the season year.',
    interactiveHint: '',
    scrollBlock: 'start',
  },
  {
    id: 'season-switcher',
    tab: 'log',
    sectionLabel: 'Log Day',
    target: 'season-bar',
    title: 'Switch seasons or start a new one',
    description:
      'When you have more than one saved season use these buttons to navigate and rename them',
    interactiveHint: '',
    scrollBlock: 'start',
  },
  {
    id: 'day-details',
    tab: 'log',
    sectionLabel: 'Log Day',
    target: 'details-editor',
    title: 'Edit date, quarry & shots',
    description:
      'Feel free to edit any sample details now before moving on.',
    interactiveHint: '',
    scrollBlock: 'start',
  },
  {
    id: 'guns-editor',
    tab: 'log',
    sectionLabel: 'Log Day',
    target: 'guns-editor',
    title: 'Add guns & guests present',
    description:
      'Try adding, removing, or renaming a few names from the list.',
    interactiveHint: '',
    scrollBlock: 'start',
  },
  {
    id: 'save-day',
    tab: 'log',
    sectionLabel: 'Log Day',
    target: 'save-day-action',
    title: 'Save this day to your summary',
    description:
      'Click Save Day now to continue to Card Preview.',
    interactiveHint: '',
    scrollBlock: 'nearest',
  },
  {
    id: 'card-preview',
    tab: 'cards',
    sectionLabel: 'Shoot Cards',
    target: 'card-preview',
    title: 'Preview & print shoot cards',
    description:
      'Preview and print personalised shoot card inner panes.',
    scrollBlock: 'start',
  },
  {
    id: 'card-settings',
    tab: 'cards',
    sectionLabel: 'Shoot Cards',
    target: 'card-settings',
    title: 'Adjust card & print settings',
    description:
      'Choose how many copies to print, and adjust print settings.',
    scrollBlock: 'start',
  },
  {
    id: 'card-watermarks',
    tab: 'cards',
    sectionLabel: 'Shoot Cards',
    target: 'card-watermarks',
    title: 'Customize card watermarks',
    description:
      'Select from built-in artwork or upload your own estate crest or illustrations.',
    scrollBlock: 'center',
  },
  {
    id: 'summary-report',
    tab: 'summary',
    sectionLabel: 'Season Summary',
    target: 'summary-report',
    title: 'View & print season stats',
    description:
      'View a summary of the current season.',
    scrollBlock: 'start',
  },
  {
    id: 'summary-released',
    tab: 'summary',
    sectionLabel: 'Season Summary',
    target: 'released-birds',
    title: 'Declare birds released',
    description:
      'Used to calculate overall and per-species return percentages.',
    scrollBlock: 'center',
  },
  {
    id: 'summary-regulars',
    tab: 'summary',
    sectionLabel: 'Season Summary',
    target: 'regular-guns',
    title: 'Manage regular guns & syndicate members',
    description:
      'If you have a regular team add them here (used for autocomplete and bulk adding names)',
    scrollBlock: 'center',
  },
  {
    id: 'summary-images',
    tab: 'summary',
    sectionLabel: 'Season Summary',
    target: 'summary-images',
    title: 'Set header & watermark images',
    description:
      'Personalize your printed season summary with an estate crest or header image and/or watermark.',
    scrollBlock: 'center',
  },
  {
    id: 'settings-overview',
    tab: 'settings',
    sectionLabel: 'App Settings',
    target: 'settings-overview',
    title: 'Settings, backup & replay',
    description:
      'Switch between light, auto, and dark mode, back up or restore your gamebook, and replay this tutorial anytime.',
    scrollBlock: 'start',
  },
];
