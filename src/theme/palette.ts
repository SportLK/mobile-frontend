/**
 * Every colour in the app, named for what it does. `light` and `dark` have the same names,
 * so a screen never needs to know which one is showing.
 */
const light = {
  // Surfaces, from the page up
  background: '#F9FAFB',
  card: '#FFFFFF',
  subtle: '#F3F4F6',
  line: '#E5E7EB',
  lineStrong: '#D1D5DB',
  scrim: 'rgba(15, 23, 42, 0.5)',
  shadow: '#000000',

  // Text and icons on those surfaces
  text: '#111827',
  textSoft: '#4B5563',
  muted: '#6B7280',
  faint: '#6B7280',

  // Dark panels, filled buttons and score boards, and what sits on them (same in both themes)
  strong: '#111827',
  onStrong: '#FFFFFF',
  onStrongMuted: '#CBD5E1',
  onStrongAccent: '#34D399',
  onStrongGold: '#FCD34D',
  onStrongDanger: '#FCA5A5',
  glass: 'rgba(255, 255, 255, 0.1)',
  glassSuccess: 'rgba(16, 185, 129, 0.2)',
  glassDanger: 'rgba(239, 68, 68, 0.2)',

  // SportLK green
  primary: '#10B981',
  primaryStrong: '#059669',
  accent: '#059669',
  success: '#065F46',
  successSoft: '#ECFDF5',
  successTint: '#D1FAE5',
  successLine: '#A7F3D0',

  // Meaning
  danger: '#B91C1C',
  dangerSoft: '#FEE2E2',
  dangerLine: '#FECACA',
  dangerSolid: '#DC2626',
  warning: '#92400E',
  warningSoft: '#FEF3C7',
  warningLine: '#FDE68A',
  info: '#3730A3',
  infoSoft: '#E0E7FF',
  infoLine: '#BFDBFE',
  infoSolid: '#3B82F6',
  purple: '#7C3AED',
  purpleSoft: '#EDE9FE',
  gold: '#82621D',
  goldSoft: '#F4F1E8',
  goldSolid: '#D5B568',

  // Black and white: the splash and sign-in screens
  page: '#FFFFFF',
  field: '#F5F5F5',
  fieldLine: '#D4D4D4',
  ink: '#000000',
  onInk: '#FFFFFF',
  inkMuted: '#666666',
  // Behind their photos, and what sits on them
  stage: '#000000',
  onStage: '#FFFFFF',
  onStageMuted: '#D4D4D4',
  photoButton: 'rgba(0, 0, 0, 0.45)',

  // Manager and organizer workspaces
  lime: '#C6EA5C',
  onLime: '#0F172A',
  olive: '#4D7C0F',
  oliveSoft: '#EFF6E3',
  slate: '#1E3A5F',
  slateSoft: '#E9EEF5',
};

export type ThemeColors = { [Name in keyof typeof light]: string };

const dark: ThemeColors = {
  ...light,
  background: '#0B1018',
  card: '#151C28',
  subtle: '#202A3A',
  line: '#2A3548',
  lineStrong: '#3D4A60',
  scrim: 'rgba(0, 0, 0, 0.65)',

  text: '#F3F6FA',
  textSoft: '#C5CEDB',
  muted: '#9AA7BA',
  faint: '#8391A7',

  strong: '#2A3850',

  primary: '#059669',
  primaryStrong: '#047857',
  accent: '#34D399',
  success: '#6EE7B7',
  successSoft: '#10302A',
  successTint: '#16453A',
  successLine: '#1F5C4B',

  danger: '#FCA5A5',
  dangerSoft: '#43191F',
  dangerLine: '#7A2A33',
  warning: '#FCD34D',
  warningSoft: '#3B2C0D',
  warningLine: '#6B5113',
  info: '#A5B4FC',
  infoSoft: '#232B52',
  infoLine: '#34457D',
  purple: '#C4B5FD',
  purpleSoft: '#2F2552',
  gold: '#D9BC74',
  goldSoft: '#332C1B',

  page: '#121212',
  field: '#1E1E1E',
  fieldLine: '#3D3D3D',
  ink: '#FFFFFF',
  onInk: '#000000',
  inkMuted: '#A3A3A3',
  stage: '#121212',

  olive: '#B3DD72',
  oliveSoft: '#27351B',
  slate: '#BCD2EE',
  slateSoft: '#1D2A3D',
};

export const palettes = { light, dark };
