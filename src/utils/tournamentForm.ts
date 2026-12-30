import { isDateInput } from './dates';

/** Same minimum as the server: two groups of three teams. */
export const MIN_GROUP_STAGE_TEAMS = 6;

/** Returns what is wrong with a new tournament, or null. The server checks the same rules. */
export function tournamentFormError(form: {
  tournamentFormat: string;
  minTeams: number;
  maxTeams: number;
  startDate: string;
  endDate: string;
}): string | null {
  if (!isDateInput(form.startDate)) return 'Enter the start date as YYYY-MM-DD.';
  if (!isDateInput(form.endDate)) return 'Enter the end date as YYYY-MM-DD.';
  if (form.endDate.trim() < form.startDate.trim()) return 'The end date cannot be before the start date.';
  if (!(form.minTeams >= 2)) return 'A tournament needs at least 2 teams.';
  if (!(form.maxTeams >= form.minTeams)) return 'The maximum number of teams cannot be below the minimum.';
  if (form.tournamentFormat === 'GROUP_AND_KNOCKOUT' && form.maxTeams < MIN_GROUP_STAGE_TEAMS) {
    return `Group stage and knockout needs room for at least ${MIN_GROUP_STAGE_TEAMS} teams.`;
  }
  return null;
}
