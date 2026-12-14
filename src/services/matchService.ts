import { apiRequest } from '../api';
import { apiFetch } from './api';
import { Match, MatchScorecard, MatchStatus } from '../types/match.types';

export const matchService = {
  /**
   * Get all matches with optional status & sport filters
   */
  async getMatches(status?: MatchStatus | 'ALL', sportType?: string): Promise<Match[]> {
    const params = new URLSearchParams();
    if (status && status !== 'ALL') {
      params.append('matchStatus', status);
    }
    if (sportType && sportType !== 'ALL') {
      params.append('sportType', sportType);
    }

    const queryString = params.toString();
    return apiFetch<Match[]>(`/matches${queryString ? `?${queryString}` : ''}`);
  },

  /**
   * Get live matches with instant scores
   */
  async getLiveMatches(): Promise<Match[]> {
    return apiFetch<Match[]>('/matches/live');
  },

  /**
   * Get single match with full details
   */
  async getMatchById(id: string): Promise<Match> {
    return apiFetch<Match>(`/matches/${id}`);
  },

  /**
   * Schedule a new match (tournament organizer only)
   */
  async createMatch(
    token: string,
    payload: {
      tournamentId?: string;
      homeTeamId: string;
      awayTeamId: string;
      venueId?: string;
      sportType?: string;
      scheduledStartTime: string;
    },
  ): Promise<Match> {
    return apiRequest<Match>(
      '/matches',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token,
    );
  },

  /**
   * Update match status (e.g. SCHEDULED -> LIVE -> COMPLETED) — tournament organizer only
   */
  async updateMatchStatus(
    token: string,
    matchId: string,
    payload: {
      matchStatus: MatchStatus;
      winnerTeamId?: string;
      homeTeamScoreDisplay?: string;
      awayTeamScoreDisplay?: string;
      detailedScorecardJson?: Record<string, any>;
    },
  ): Promise<Match> {
    return apiRequest<Match>(
      `/matches/${matchId}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
      token,
    );
  },

  /**
   * Update match score (tournament organizer only)
   */
  async updateScore(
    matchId: string,
    scoreData: Partial<MatchScorecard>,
    token?: string,
  ): Promise<MatchScorecard> {
    if (token) {
      return apiRequest<MatchScorecard>(
        `/matches/${matchId}/score`,
        {
          method: 'PUT',
          body: JSON.stringify(scoreData),
        },
        token,
      );
    }
    return apiFetch<MatchScorecard>(`/matches/${matchId}/score`, {
      method: 'PUT',
      body: JSON.stringify(scoreData),
    });
  },
};
