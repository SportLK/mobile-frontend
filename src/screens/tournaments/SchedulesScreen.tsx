import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,  Text,
  View,
} from 'react-native';
import { errorMessage } from '../../api';
import LoadErrorBar from '../../components/LoadErrorBar';
import { useAuth } from '../../context/AuthContext';
import { matchService } from '../../services/matchService';
import { tournamentService } from '../../services/tournamentService';
import { Match, MatchStatus } from '../../types/match.types';
import { Tournament } from '../../types/tournament.types';
import OrganizerScoreModal from '../../components/OrganizerScoreModal';
import {
  BackIcon,
  CalendarIcon,
  EditIcon,
  LivePulseIcon,
  LocationPinIcon,
  PlayIcon,
  TrophyIcon,
} from '../../components/AppIcons';
import { themedStyles, useColors } from '../../theme/theme';

interface Props {
  tournament: Tournament;
  onBack: () => void;
  onNavigateToBrackets?: () => void;
  onMatchUpdated?: () => void;
}

type FilterStatus = 'ALL' | 'LIVE' | 'SCHEDULED' | 'COMPLETED';

export default function SchedulesScreen({
  tournament,
  onBack,
  onNavigateToBrackets,
  onMatchUpdated,
}: Props) {
  const colors = useColors();
  const s = useStyles();
  const { accessToken, userId, roles } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [matches, setMatches] = useState<Match[]>([]);
  const [filter, setFilter] = useState<FilterStatus>('ALL');
  const [editingMatch, setEditingMatch] = useState<Match | null>(null);
  const [startingMatchId, setStartingMatchId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const isTournamentOrganizer = Boolean(
    accessToken &&
      roles.includes('organizer') &&
      String(tournament.organizerId) === String(userId),
  );

  const loadSchedules = useCallback(async () => {
    try {
      const data = await tournamentService.getTournamentSchedules(tournament.id);
      setMatches(data || []);
      setLoadError(null);
    } catch (error) {
      setLoadError(errorMessage(error, 'Could not load the fixtures.'));
      setMatches(tournament.matches || []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [tournament.id, tournament.matches]);

  useEffect(() => {
    loadSchedules();
  }, [loadSchedules]);

  const onRefresh = () => {
    setRefreshing(true);
    loadSchedules();
  };

  const handleStartMatch = async (matchId: string) => {
    if (!accessToken || !isTournamentOrganizer) return;
    setStartingMatchId(matchId);
    setActionError(null);
    try {
      await matchService.updateMatchStatus(accessToken, matchId, {
        matchStatus: 'LIVE',
      });
      await loadSchedules();
      onMatchUpdated?.();
    } catch (err: any) {
      setActionError(err?.message || 'Could not start match.');
    } finally {
      setStartingMatchId(null);
    }
  };

  const filteredMatches = matches.filter((m) => {
    if (filter === 'LIVE') return m.matchStatus === 'LIVE';
    if (filter === 'SCHEDULED') return m.matchStatus === 'SCHEDULED';
    if (filter === 'COMPLETED') return m.matchStatus === 'COMPLETED';
    return true;
  });

  const getStatusBadge = (status: MatchStatus) => {
    switch (status) {
      case 'LIVE':
        return { label: 'LIVE', bg: colors.dangerSoft, text: colors.danger };
      case 'COMPLETED':
        return { label: 'FINISHED', bg: colors.successTint, text: colors.success };
      case 'SCHEDULED':
        return { label: 'SCHEDULED', bg: colors.infoSoft, text: colors.info };
      case 'POSTPONED':
        return { label: 'POSTPONED', bg: colors.warningSoft, text: colors.warning };
      case 'ABANDONED':
        return { label: 'ABANDONED', bg: colors.subtle, text: colors.textSoft };
      default:
        return { label: status, bg: colors.subtle, text: colors.textSoft };
    }
  };

  const formatDateTime = (dateStr?: string) => {
    if (!dateStr) return 'TBD';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr.substring(0, 10);
      const datePart = d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });
      const timePart = d.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
      });
      return `${datePart} • ${timePart}`;
    } catch {
      return dateStr.substring(0, 10);
    }
  };

  const liveCount = matches.filter((m) => m.matchStatus === 'LIVE').length;
  const completedCount = matches.filter((m) => m.matchStatus === 'COMPLETED').length;

  return (
    <View style={s.container}>
      {/* ── Top Header ────────────────────────────────────────────── */}
      <View style={s.topBar}>
        <Pressable style={s.backBtn} onPress={onBack} hitSlop={8} accessibilityLabel="Go back">
          <BackIcon size={18} color={colors.text} />
        </Pressable>
        <View style={s.topBarTitleWrap}>
          <Text style={s.topBarTitle}>Fixtures & Schedules</Text>
          <Text style={s.topBarSubtitle}>{tournament.tournamentName}</Text>
        </View>
        <View style={{ width: 36 }} />
      </View>
      <LoadErrorBar message={loadError} onRetry={onRefresh} />

      <ScrollView
        contentContainerStyle={s.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.accent]} />}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Hero Info Banner ────────────────────────────────────── */}
        <View style={s.heroBanner}>
          <View style={s.heroTop}>
            <View style={s.sportTag}>
              <Text style={s.sportTagText}>{tournament.sportType} MATCHES</Text>
            </View>
            {liveCount > 0 && (
              <View style={[s.livePill, { flexDirection: 'row', alignItems: 'center', gap: 5 }]}>
                <LivePulseIcon size={12} color={colors.onStrong} />
                <Text style={s.livePillText}>{liveCount} MATCH LIVE NOW</Text>
              </View>
            )}
          </View>
          <Text style={s.heroTitle}>Tournament Match Fixtures</Text>
          <Text style={s.heroDesc}>
            Chronological calendar of all tournament matches, venues, real-time score updates,
            and match results.
          </Text>

          <View style={s.statsStrip}>
            <View style={s.statBox}>
              <Text style={s.statVal}>{matches.length}</Text>
              <Text style={s.statLbl}>Total Fixtures</Text>
            </View>
            <View style={s.statBox}>
              <Text style={[s.statVal, s.textRed]}>{liveCount}</Text>
              <Text style={s.statLbl}>In Play</Text>
            </View>
            <View style={s.statBox}>
              <Text style={[s.statVal, s.textGreen]}>{completedCount}</Text>
              <Text style={s.statLbl}>Finished</Text>
            </View>
          </View>
        </View>

        {/* ── Filter Tabs ─────────────────────────────────────────── */}
        <View style={s.filterRow}>
          {(['ALL', 'LIVE', 'SCHEDULED', 'COMPLETED'] as FilterStatus[]).map((st) => (
            <Pressable
              key={st}
              style={[s.filterPill, filter === st && s.filterPillActive]}
              onPress={() => setFilter(st)}
            >
              <Text style={[s.filterText, filter === st && s.filterTextActive]}>
                {st === 'ALL'
                  ? 'All'
                  : st === 'LIVE'
                  ? `Live (${liveCount})`
                  : st === 'SCHEDULED'
                  ? 'Scheduled'
                  : 'Finished'}
              </Text>
            </Pressable>
          ))}
        </View>

        {actionError && (
          <View style={s.errorBanner}>
            <Text style={s.errorBannerText}>{actionError}</Text>
          </View>
        )}

        {/* ── Match List ──────────────────────────────────────────── */}
        {loading ? (
          <View style={s.centerBox}>
            <ActivityIndicator size="large" color={colors.accent} />
            <Text style={s.mutedText}>Fetching tournament fixtures...</Text>
          </View>
        ) : filteredMatches.length === 0 ? (
          /* Empty State */
          <View style={s.emptyCard}>
            <View style={{ marginBottom: 10 }}><CalendarIcon size={34} color={colors.text} /></View>
            <Text style={s.emptyTitle}>No Fixtures Found</Text>
            <Text style={s.emptySubtitle}>
              {matches.length === 0
                ? 'Matches have not been generated yet. Seed participating teams through the knockout bracket tree to create the official tournament schedule.'
                : `No fixtures currently match the "${filter}" filter.`}
            </Text>
            {matches.length === 0 && onNavigateToBrackets && (
              <Pressable style={s.actionBtn} onPress={onNavigateToBrackets}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                  <TrophyIcon size={14} color={colors.onStrong} />
                  <Text style={s.actionBtnText}>Open Bracket Tree to Seed Fixtures</Text>
                </View>
              </Pressable>
            )}
          </View>
        ) : (
          <View style={s.matchList}>
            {filteredMatches.map((m, index) => {
              const badge = getStatusBadge(m.matchStatus);
              const homeScore = m.score?.homeTeamScoreDisplay || '-';
              const awayScore = m.score?.awayTeamScoreDisplay || '-';
              const isFinished = m.matchStatus === 'COMPLETED';
              const isLive = m.matchStatus === 'LIVE';

              return (
                <View key={m.id || index} style={s.fixtureCard}>
                  {/* Card Header */}
                  <View style={s.fixtureHeader}>
                    <View style={s.timeRow}>
                      <CalendarIcon size={13} color={colors.text} />
                      <Text style={s.timeText}>
                        {formatDateTime(m.scheduledStartTime)}
                      </Text>
                    </View>
                    <View style={[s.statusBadge, { backgroundColor: badge.bg }]}>
                      <Text style={[s.statusBadgeText, { color: badge.text }]}>
                        {badge.label}
                      </Text>
                    </View>
                  </View>

                  {/* Venue Sub-row */}
                  <View style={s.venueRow}>
                    <LocationPinIcon size={13} color={colors.text} />
                    <Text style={s.venueName}>
                      {m.venue?.venueName || tournament.venue?.venueName || tournament.city || 'Venue TBA'}
                    </Text>
                  </View>

                  {/* Matchup Body */}
                  <View style={s.teamsBox}>
                    {/* Home Team */}
                    <View style={s.teamLine}>
                      <View style={s.teamAvatar}>
                        <Text style={s.teamAvatarText}>
                          {m.homeTeam?.teamName?.[0] || 'H'}
                        </Text>
                      </View>
                      <Text
                        style={[
                          s.teamName,
                          m.winnerTeamId === m.homeTeamId && s.winningTeam,
                        ]}
                        numberOfLines={1}
                      >
                        {m.homeTeam?.teamName || 'Home Squad'}
                      </Text>
                      <Text style={[s.scoreText, isLive && s.scoreTextLive]}>
                        {homeScore}
                      </Text>
                    </View>

                    {/* Away Team */}
                    <View style={s.teamLine}>
                      <View style={s.teamAvatar}>
                        <Text style={s.teamAvatarText}>
                          {m.awayTeam?.teamName?.[0] || 'A'}
                        </Text>
                      </View>
                      <Text
                        style={[
                          s.teamName,
                          m.winnerTeamId === m.awayTeamId && s.winningTeam,
                        ]}
                        numberOfLines={1}
                      >
                        {m.awayTeam?.teamName || 'Away Squad'}
                      </Text>
                      <Text style={[s.scoreText, isLive && s.scoreTextLive]}>
                        {awayScore}
                      </Text>
                    </View>
                  </View>

                  {/* Match Footer */}
                  {isFinished && m.winnerTeamId && (
                    <View style={[s.winnerBanner, { flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
                      <TrophyIcon size={13} color={colors.text} />
                      <Text style={s.winnerBannerText}>
                        Winner:{' '}
                        {m.winnerTeamId === m.homeTeamId
                          ? m.homeTeam?.teamName
                          : m.awayTeam?.teamName}
                      </Text>
                    </View>
                  )}

                  {isLive && (
                    <View style={[s.liveNotice, { flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
                      <LivePulseIcon size={13} color={colors.text} />
                      <Text style={s.liveNoticeText}>
                        Live scoring in progress • Official match in play
                      </Text>
                    </View>
                  )}

                  {isTournamentOrganizer &&
                    tournament.tournamentStatus !== 'CANCELLED' && (
                      <View style={s.orgActionsRow}>
                        {(m.matchStatus === 'SCHEDULED' ||
                          m.matchStatus === 'POSTPONED') && (
                          <Pressable
                            style={[
                              s.orgStartMatchBtn,
                              startingMatchId === m.id && { opacity: 0.6 },
                            ]}
                            disabled={startingMatchId === m.id}
                            onPress={() => handleStartMatch(m.id)}
                          >
                            {startingMatchId === m.id ? (
                              <ActivityIndicator size="small" color={colors.onStrong} />
                            ) : (
                              <>
                                <PlayIcon size={12} color={colors.onStrong} />
                                <Text style={s.orgStartMatchText}>Start Match</Text>
                              </>
                            )}
                          </Pressable>
                        )}
                        <Pressable
                          style={
                            isLive ? s.orgScorePrimaryBtn : s.orgScoreSecondaryBtn
                          }
                          onPress={() => setEditingMatch(m)}
                        >
                          <EditIcon
                            size={12}
                            color={isLive ? colors.onStrong : colors.text}
                          />
                          <Text
                            style={
                              isLive
                                ? s.orgScorePrimaryText
                                : s.orgScoreSecondaryText
                            }
                          >
                            {isLive ? 'Update Live Score' : 'Manage Score'}
                          </Text>
                        </Pressable>
                      </View>
                    )}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <OrganizerScoreModal
        visible={Boolean(editingMatch)}
        match={editingMatch}
        accessToken={accessToken}
        onClose={() => setEditingMatch(null)}
        onSaved={() => {
          void loadSchedules();
          onMatchUpdated?.();
        }}
      />
    </View>
  );
}

const useStyles = themedStyles((c) => ({
  container: {
    flex: 1,
    backgroundColor: c.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: c.card,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
    backgroundColor: c.subtle,
  },
  topBarTitleWrap: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: 10,
  },
  topBarTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: c.text,
  },
  topBarSubtitle: {
    fontSize: 11,
    color: c.accent,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  heroBanner: {
    backgroundColor: c.strong,
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sportTag: {
    backgroundColor: c.glassSuccess,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  sportTagText: {
    color: c.onStrongAccent,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  livePill: {
    backgroundColor: c.dangerSolid,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  livePillText: {
    color: c.onStrong,
    fontSize: 10,
    fontWeight: '800',
  },
  heroTitle: {
    color: c.onStrong,
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 6,
  },
  heroDesc: {
    color: c.faint,
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 14,
  },
  statsStrip: {
    flexDirection: 'row',
    backgroundColor: c.glass,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: c.glass,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
  },
  statVal: {
    fontSize: 16,
    fontWeight: '800',
    color: c.onStrong,
  },
  statLbl: {
    fontSize: 10,
    color: c.faint,
    marginTop: 2,
  },
  textRed: {
    color: c.onStrongDanger,
  },
  textGreen: {
    color: c.onStrongAccent,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  filterPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: c.card,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: c.line,
  },
  filterPillActive: {
    backgroundColor: c.strong,
    borderColor: c.text,
  },
  filterText: {
    fontSize: 11,
    fontWeight: '700',
    color: c.textSoft,
  },
  filterTextActive: {
    color: c.onStrong,
  },
  centerBox: {
    paddingVertical: 50,
    alignItems: 'center',
  },
  mutedText: {
    marginTop: 10,
    fontSize: 13,
    color: c.muted,
  },
  emptyCard: {
    backgroundColor: c.card,
    borderRadius: 16,
    padding: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: c.line,
  },
  emptyIcon: {
    fontSize: 36,
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: c.text,
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 12,
    color: c.muted,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 14,
  },
  actionBtn: {
    backgroundColor: c.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  actionBtnText: {
    color: c.onStrong,
    fontSize: 13,
    fontWeight: '800',
  },
  matchList: {
    gap: 12,
  },
  fixtureCard: {
    backgroundColor: c.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: c.line,
    shadowColor: c.shadow,
    shadowOpacity: 0.03,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 2,
  },
  fixtureHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  calendarIcon: {
    fontSize: 12,
  },
  timeText: {
    fontSize: 12,
    fontWeight: '700',
    color: c.textSoft,
  },
  statusBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  statusBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  venueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 12,
  },
  venuePin: {
    fontSize: 11,
  },
  venueName: {
    fontSize: 11,
    color: c.muted,
  },
  teamsBox: {
    backgroundColor: c.background,
    borderRadius: 10,
    padding: 10,
    gap: 8,
  },
  teamLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  teamAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teamAvatarText: {
    fontSize: 11,
    fontWeight: '800',
    color: c.textSoft,
  },
  teamName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: c.text,
  },
  winningTeam: {
    color: c.success,
    fontWeight: '800',
  },
  scoreText: {
    fontSize: 15,
    fontWeight: '800',
    color: c.text,
    paddingHorizontal: 8,
  },
  scoreTextLive: {
    color: c.danger,
  },
  winnerBanner: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: c.line,
    alignItems: 'center',
  },
  winnerBannerText: {
    fontSize: 11,
    fontWeight: '800',
    color: c.accent,
  },
  liveNotice: {
    marginTop: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: c.dangerLine,
    alignItems: 'center',
  },
  liveNoticeText: {
    fontSize: 10,
    fontWeight: '700',
    color: c.danger,
  },
  errorBanner: {
    backgroundColor: c.dangerSoft,
    borderWidth: 1,
    borderColor: c.dangerLine,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
  },
  errorBannerText: {
    fontSize: 12,
    fontWeight: '600',
    color: c.danger,
  },
  orgActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: c.line,
  },
  orgStartMatchBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: c.strong,
    borderRadius: 8,
    paddingVertical: 9,
  },
  orgStartMatchText: {
    fontSize: 12,
    fontWeight: '800',
    color: c.onStrong,
  },
  orgScorePrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: c.primary,
    borderRadius: 8,
    paddingVertical: 9,
  },
  orgScorePrimaryText: {
    fontSize: 12,
    fontWeight: '800',
    color: c.onStrong,
  },
  orgScoreSecondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: c.subtle,
    borderRadius: 8,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: c.line,
  },
  orgScoreSecondaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: c.text,
  },
}));

