import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,  Text,
  View,
} from 'react-native';
import { Alert } from '../../utils/alert';
import LoadErrorBar from '../../components/LoadErrorBar';
import { useAuth } from '../../context/AuthContext';
import { apiRequest, errorMessage } from '../../api';
import { tournamentService } from '../../services/tournamentService';
import { Tournament, OrganizerWorkspaceStats, TournamentStatus } from '../../types/tournament.types';
import {
  AwardIcon,
  BracketIcon,
  CheckIcon,
  EditIcon,
  LivePulseIcon,
  PlayIcon,
  PlusIcon,
  SportIcon,
  TrophyIcon,
  UsersIcon,
  ZapIcon,
} from '../../components/AppIcons';
import { HomeIcon } from '../../components/NavIcons';
import { themedStyles, useColors } from '../../theme/theme';

interface Props {
  onCreateTournament?: () => void;
  onSelectTournament?: (tournament: Tournament) => void;
  onManageBrackets?: (tournament: Tournament) => void;
  onManageSchedules?: (tournament: Tournament) => void;
  onManageRegistrations?: (tournament: Tournament) => void;
  onSwitchWorkspace?: () => void;
}

type FilterTab = 'ALL' | 'OPEN' | 'ONGOING' | 'COMPLETED';

export default function OrganizerWorkspaceScreen({
  onCreateTournament,
  onSelectTournament,
  onManageBrackets,
  onManageSchedules,
  onManageRegistrations,
  onSwitchWorkspace,
}: Props) {
  const colors = useColors();
  const s = useStyles();
  const { accessToken, userId, userName } = useAuth();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterTab>('ALL');
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [updatingTournamentId, setUpdatingTournamentId] = useState<string | null>(null);
  const [managerApplications, setManagerApplications] = useState<Array<{ id: string; organization: string; experience: string; user?: { fullName?: string; displayName?: string; email?: string } }>>([]);
  const [stats, setStats] = useState<OrganizerWorkspaceStats>({
    totalTournaments: 0,
    ongoingTournaments: 0,
    openTournaments: 0,
    completedTournaments: 0,
    totalRegistrations: 0,
  });

  const loadWorkspaceData = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    apiRequest<Array<{ id: string; justificationNotes?: string; user?: { fullName?: string; displayName?: string; email?: string } }>>('/role-applications/team-manager/pending', {}, accessToken)
      .then((items) => setManagerApplications(items.map((item) => {
        const [organization = '', ...experience] = (item.justificationNotes ?? '').split(' | ');
        return { id: item.id, organization, experience: experience.join(' | '), user: item.user };
      })))
      .catch(() => setManagerApplications([]));
    try {
      const data = await tournamentService.getOrganizerWorkspace(accessToken);
      setStats(data.stats);
      setTournaments(data.tournaments);
      setLoadError(null);
    } catch (error) {
      setLoadError(errorMessage(error, 'Could not load your tournaments.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [accessToken]);

  const reviewManagerApplication = async (id: string, status: 'approved' | 'rejected') => {
    try {
      await apiRequest(`/role-applications/${id}/team-manager-review`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }, accessToken);
      setManagerApplications((items) => items.filter((item) => item.id !== id));
      Alert.alert(status === 'approved' ? 'Application approved' : 'Application declined', 'The applicant has been notified.');
    } catch (error) {
      Alert.alert('Could not review application', error instanceof Error ? error.message : 'Please try again.');
    }
  };

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadWorkspaceData();
  };

  const filteredTournaments = tournaments.filter((t) => {
    if (filter === 'OPEN') return t.tournamentStatus === 'OPEN_FOR_REGISTRATION';
    if (filter === 'ONGOING') return t.tournamentStatus === 'ONGOING';
    if (filter === 'COMPLETED') return t.tournamentStatus === 'COMPLETED';
    return true;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'OPEN_FOR_REGISTRATION':
        return { label: 'OPEN FOR ENTRY', bg: colors.successTint, text: colors.success };
      case 'ONGOING':
        return { label: 'ONGOING', bg: colors.dangerSoft, text: colors.danger };
      case 'COMPLETED':
        return { label: 'COMPLETED', bg: colors.infoSoft, text: colors.info };
      case 'REGISTRATION_CLOSED':
        return { label: 'REGISTRATION CLOSED', bg: colors.warningSoft, text: colors.warning };
      case 'CANCELLED':
        return { label: 'SUSPENDED', bg: colors.dangerSoft, text: colors.danger };
      default:
        return { label: status, bg: colors.subtle, text: colors.textSoft };
    }
  };

  const handleQuickStatusChange = async (
    tournament: Tournament,
    nextStatus: TournamentStatus,
  ) => {
    if (!accessToken) return;
    setUpdatingTournamentId(tournament.id);
    try {
      await tournamentService.updateTournament(accessToken, tournament.id, {
        tournamentStatus: nextStatus,
      });
      await loadWorkspaceData();
    } catch (err: any) {
      Alert.alert(
        'Status Update Error',
        err?.message || 'Could not update tournament status.',
      );
    } finally {
      setUpdatingTournamentId(null);
    }
  };

  return (
    <ScrollView
      style={s.container}
      contentContainerStyle={s.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.accent]} />}
      showsVerticalScrollIndicator={false}
    >
      {/* ── 1. Organizer Identity Header ─────────────────────────────────── */}
      <View style={s.headerCard}>
        <View style={s.headerTopRow}>
          <View style={s.organizerAvatar}>
            <Text style={s.organizerAvatarText}>
              {userName.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()}
            </Text>
          </View>
          <View style={s.organizerInfo}>
            <View style={s.badgeRow}>
              <View style={[s.verifiedPill, { flexDirection: 'row', alignItems: 'center', gap: 5 }]}>
                <AwardIcon size={12} color={colors.text} />
                <Text style={s.verifiedPillText}>ACCREDITED HOST</Text>
              </View>
            </View>
            <Text style={s.organizerName}>{userName}</Text>
            <Text style={s.organizerWorkspaceTag}>Tournament Organizer Workspace</Text>
          </View>
          {onSwitchWorkspace && (
            <Pressable style={[s.switchBtn, { flexDirection: 'row', alignItems: 'center', gap: 5 }]} onPress={onSwitchWorkspace}>
              <Text style={s.switchBtnText}>Switch</Text>
              <HomeIcon size={13} color={colors.text} />
            </Pressable>
          )}
        </View>

        <LoadErrorBar message={loadError} onRetry={onRefresh} />
      </View>

      {/* ── 2. KPI Metrics Grid ──────────────────────────────────────────── */}
      <Text style={s.sectionHeader}>TEAM MANAGER APPLICATIONS ({managerApplications.length})</Text>
      {managerApplications.length === 0 ? (
        <Text style={s.emptyApplications}>No team manager applications are waiting for review.</Text>
      ) : managerApplications.map((application) => (
        <View key={application.id} style={s.applicationCard}>
          <Text style={s.applicationName}>{application.user?.displayName || application.user?.fullName || 'Applicant'} · {application.organization}</Text>
          {!!application.user?.email && <Text style={s.applicationMeta}>{application.user.email}</Text>}
          <Text style={s.applicationExperience}>{application.experience}</Text>
          <View style={s.applicationActions}>
            <Pressable style={s.rejectApplication} onPress={() => reviewManagerApplication(application.id, 'rejected')}>
              <Text style={s.rejectApplicationText}>Reject</Text>
            </Pressable>
            <Pressable style={s.approveApplication} onPress={() => reviewManagerApplication(application.id, 'approved')}>
              <Text style={s.approveApplicationText}>Approve</Text>
            </Pressable>
          </View>
        </View>
      ))}

      <Text style={s.sectionHeader}>WORKSPACE OVERVIEW</Text>
      <View style={s.metricsGrid}>
        <View style={s.metricCard}>
          <View style={{ marginBottom: 4 }}><TrophyIcon size={19} color={colors.text} /></View>
          <Text style={s.metricValue}>{stats.totalTournaments}</Text>
          <Text style={s.metricLabel}>Total Tournaments</Text>
        </View>
        <View style={[s.metricCard, s.metricCardGreen]}>
          <View style={{ marginBottom: 4 }}><LivePulseIcon size={19} color={colors.text} /></View>
          <Text style={[s.metricValue, s.textGreen]}>{stats.ongoingTournaments}</Text>
          <Text style={s.metricLabel}>Live / Ongoing</Text>
        </View>
        <View style={s.metricCard}>
          <View style={{ marginBottom: 4 }}><EditIcon size={19} color={colors.text} /></View>
          <Text style={s.metricValue}>{stats.openTournaments}</Text>
          <Text style={s.metricLabel}>Open for Entry</Text>
        </View>
        <View style={s.metricCard}>
          <View style={{ marginBottom: 4 }}><UsersIcon size={19} color={colors.text} /></View>
          <Text style={s.metricValue}>{stats.totalRegistrations}</Text>
          <Text style={s.metricLabel}>Team Entries</Text>
        </View>
      </View>

      {/* ── 3. Quick Action Hub ─────────────────────────────────────────── */}
      <View style={s.actionRow}>
        <Pressable
          style={s.actionPrimary}
          onPress={() => onCreateTournament && onCreateTournament()}
        >
          <PlusIcon size={20} color={colors.onStrong} />
          <View>
            <Text style={s.actionPrimaryTitle}>Create Tournament</Text>
            <Text style={s.actionPrimarySubtitle}>Set format, dates & select venue</Text>
          </View>
        </Pressable>
      </View>

      {/* ── 4. My Tournaments Section & Tabs ─────────────────────────────── */}
      <View style={s.listHeaderRow}>
        <View>
          <Text style={s.sectionHeader}>MY TOURNAMENTS ({filteredTournaments.length})</Text>
          <Text style={s.sectionSub}>Manage brackets, match progression & teams</Text>
        </View>
      </View>

      {/* Filter Tabs */}
      <View style={s.filterRow}>
        {(['ALL', 'OPEN', 'ONGOING', 'COMPLETED'] as FilterTab[]).map((tab) => (
          <Pressable
            key={tab}
            style={[s.filterPill, filter === tab && s.filterPillActive]}
            onPress={() => setFilter(tab)}
          >
            <Text style={[s.filterText, filter === tab && s.filterTextActive]}>
              {tab === 'ALL'
                ? 'All'
                : tab === 'OPEN'
                ? 'Open'
                : tab === 'ONGOING'
                ? 'Ongoing'
                : 'Finished'}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Tournaments List */}
      {loading ? (
        <View style={s.centerBox}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={s.loadingText}>Fetching organizer tournaments...</Text>
        </View>
      ) : filteredTournaments.length === 0 ? (
        <View style={s.emptyCard}>
          <View style={{ marginBottom: 10 }}><TrophyIcon size={32} color={colors.text} /></View>
          <Text style={s.emptyTitle}>No Tournaments Found</Text>
          <Text style={s.emptySubtitle}>
            {filter === 'ALL'
              ? 'You have not created any tournaments yet. Tap "Create Tournament" or load demo data to begin.'
              : `No tournaments currently matching status "${filter}".`}
          </Text>
          <Pressable
            style={s.emptyButton}
            onPress={() => onCreateTournament && onCreateTournament()}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <PlusIcon size={14} color={colors.onStrong} />
              <Text style={s.emptyButtonText}>Create Your First Tournament</Text>
            </View>
          </Pressable>
        </View>
      ) : (
        filteredTournaments.map((tournament) => {
          const badge = getStatusBadge(tournament.tournamentStatus);
          const confirmedCount =
            tournament.confirmedTeamsCount ??
            tournament.registrations?.filter((r) => r.registrationStatus === 'CONFIRMED').length ??
            0;
          const maxTeams = tournament.maxParticipatingTeams || 16;
          const fillRatio = Math.min(1, confirmedCount / maxTeams);

          return (
            <View key={tournament.id} style={s.tournamentCard}>
              {/* Card Header */}
              <View style={s.cardTopRow}>
                <View style={s.sportTag}>
                  <SportIcon sport={tournament.sportType} size={14} color={colors.text} />
                  <Text style={s.sportTagText}>{tournament.sportType}</Text>
                </View>
                <View style={[s.statusBadge, { backgroundColor: badge.bg }]}>
                  <Text style={[s.statusBadgeText, { color: badge.text }]}>{badge.label}</Text>
                </View>
              </View>

              {/* Tournament Title */}
              <Text style={s.tournamentTitle}>{tournament.tournamentName}</Text>

              {/* Details & Metadata */}
              <View style={s.metaGrid}>
                <View style={s.metaItem}>
                  <Text style={s.metaLabel}>FORMAT</Text>
                  <Text style={s.metaValue}>
                    {tournament.tournamentFormat === 'ROUND_ROBIN'
                      ? 'Round Robin'
                      : 'Knockout (Single)'}
                  </Text>
                </View>
                <View style={s.metaItem}>
                  <Text style={s.metaLabel}>VENUE / CITY</Text>
                  <Text style={s.metaValue}>
                    {tournament.venue?.venueName || tournament.city || 'Venue to be announced'}
                  </Text>
                </View>
                <View style={s.metaItem}>
                  <Text style={s.metaLabel}>DATES</Text>
                  <Text style={s.metaValue}>
                    {tournament.startDate} to {tournament.endDate}
                  </Text>
                </View>
                <View style={s.metaItem}>
                  <Text style={s.metaLabel}>PRIZE POOL</Text>
                  <Text style={[s.metaValue, s.textGreen]}>
                    {tournament.prizePool || 'Trophy & Medals'}
                  </Text>
                </View>
              </View>

              {/* Team Capacity Bar */}
              <View style={s.capacitySection}>
                <View style={s.capacityTextRow}>
                  <Text style={s.capacityLabel}>Confirmed Teams</Text>
                  <Text style={s.capacityValue}>
                    {confirmedCount} / {maxTeams} Teams
                  </Text>
                </View>
                <View style={s.progressBarBg}>
                  <View style={[s.progressBarFill, { width: `${fillRatio * 100}%` }]} />
                </View>
              </View>

              {/* Quick Lifecycle Status Controls (Organizer Owner) */}
              {String(tournament.organizerId) === String(userId) &&
                tournament.tournamentStatus !== 'CANCELLED' && (
                  <View style={s.quickStatusRow}>
                    {(tournament.tournamentStatus === 'DRAFT' ||
                      tournament.tournamentStatus === 'OPEN_FOR_REGISTRATION' ||
                      tournament.tournamentStatus === 'REGISTRATION_CLOSED') &&
                      (confirmedCount >= Math.max(2, tournament.minParticipatingTeams || 2) ? (
                        <Pressable
                          style={[
                            s.quickStartBtn,
                            updatingTournamentId === tournament.id && { opacity: 0.6 },
                          ]}
                          disabled={updatingTournamentId === tournament.id}
                          onPress={() => handleQuickStatusChange(tournament, 'ONGOING')}
                        >
                          {updatingTournamentId === tournament.id ? (
                            <ActivityIndicator size="small" color={colors.onStrong} />
                          ) : (
                            <>
                              <PlayIcon size={12} color={colors.onStrong} />
                              <Text style={s.quickStartText}>Start Tournament</Text>
                            </>
                          )}
                        </Pressable>
                      ) : (
                        <Pressable
                          style={s.quickSecondaryBtn}
                          onPress={() =>
                            onManageRegistrations && onManageRegistrations(tournament)
                          }
                        >
                          <Text style={s.quickSecondaryText}>
                            Confirm Teams ({confirmedCount}/
                            {Math.max(2, tournament.minParticipatingTeams || 2)})
                          </Text>
                        </Pressable>
                      ))}

                    {tournament.tournamentStatus === 'OPEN_FOR_REGISTRATION' && (
                      <Pressable
                        style={s.quickSecondaryBtn}
                        disabled={updatingTournamentId === tournament.id}
                        onPress={() =>
                          handleQuickStatusChange(tournament, 'REGISTRATION_CLOSED')
                        }
                      >
                        <Text style={s.quickSecondaryText}>Close Entry</Text>
                      </Pressable>
                    )}

                    {tournament.tournamentStatus === 'ONGOING' && (
                      <>
                        {onManageSchedules && (
                          <Pressable
                            style={s.quickStartBtn}
                            onPress={() => onManageSchedules(tournament)}
                          >
                            <LivePulseIcon size={12} color={colors.onStrong} />
                            <Text style={s.quickStartText}>Live Scores</Text>
                          </Pressable>
                        )}
                        <Pressable
                          style={[
                            s.quickCompleteBtn,
                            updatingTournamentId === tournament.id && { opacity: 0.6 },
                          ]}
                          disabled={updatingTournamentId === tournament.id}
                          onPress={() => handleQuickStatusChange(tournament, 'COMPLETED')}
                        >
                          <CheckIcon size={12} color={colors.onStrong} />
                          <Text style={s.quickStartText}>Finish Tournament</Text>
                        </Pressable>
                      </>
                    )}

                    {tournament.tournamentStatus === 'COMPLETED' && onManageSchedules && (
                      <Pressable
                        style={s.quickSecondaryBtn}
                        onPress={() => onManageSchedules(tournament)}
                      >
                        <Text style={s.quickSecondaryText}>
                          View / Update Match Results
                        </Text>
                      </Pressable>
                    )}
                  </View>
                )}

              {/* Action Buttons Row */}
              <View style={s.cardActionsRow}>
                <Pressable
                  style={s.cardActionBtn}
                  onPress={() => onManageRegistrations && onManageRegistrations(tournament)}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <UsersIcon size={13} color={colors.text} />
                    <Text style={s.cardActionBtnText}>Teams ({confirmedCount})</Text>
                  </View>
                </Pressable>

                <Pressable
                  style={[s.cardActionBtn, s.cardActionBtnHighlight]}
                  onPress={() => onManageBrackets && onManageBrackets(tournament)}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <BracketIcon size={13} color={colors.text} />
                    <Text style={s.cardActionBtnTextHighlight}>Bracket Tree</Text>
                  </View>
                </Pressable>

                <Pressable
                  style={s.cardActionBtn}
                  onPress={() => onSelectTournament && onSelectTournament(tournament)}
                >
                  <Text style={s.cardActionBtnText}>Details →</Text>
                </Pressable>
              </View>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const useStyles = themedStyles((c) => ({
  container: {
    flex: 1,
    backgroundColor: c.background,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  headerCard: {
    backgroundColor: c.strong,
    borderRadius: 16,
    padding: 18,
    marginBottom: 20,
    shadowColor: c.shadow,
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
    elevation: 4,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  organizerAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: c.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  organizerAvatarText: {
    color: c.onStrong,
    fontSize: 16,
    fontWeight: '800',
  },
  organizerInfo: {
    flex: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  verifiedPill: {
    backgroundColor: c.glassSuccess,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  verifiedPillText: {
    color: c.onStrongAccent,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  organizerName: {
    color: c.onStrong,
    fontSize: 18,
    fontWeight: '800',
    marginTop: 2,
  },
  organizerWorkspaceTag: {
    color: c.faint,
    fontSize: 12,
    fontWeight: '500',
  },
  switchBtn: {
    backgroundColor: c.glass,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  switchBtnText: {
    color: c.onStrongMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '800',
    color: c.muted,
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  emptyApplications: { marginBottom: 18, color: c.faint, fontSize: 12 },
  applicationCard: { padding: 12, marginBottom: 10, borderWidth: 1, borderColor: c.line, borderRadius: 10, backgroundColor: c.card },
  applicationName: { color: c.text, fontSize: 13, fontWeight: '700' },
  applicationMeta: { marginTop: 3, color: c.muted, fontSize: 11 },
  applicationExperience: { marginTop: 8, color: c.textSoft, fontSize: 12, lineHeight: 17 },
  applicationActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 10 },
  rejectApplication: { paddingHorizontal: 13, paddingVertical: 8, borderWidth: 1, borderColor: c.dangerLine, borderRadius: 7 },
  rejectApplicationText: { color: c.danger, fontSize: 12, fontWeight: '700' },
  approveApplication: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 7, backgroundColor: c.primaryStrong },
  approveApplicationText: { color: c.onStrong, fontSize: 12, fontWeight: '700' },
  sectionSub: {
    fontSize: 12,
    color: c.muted,
    marginTop: -6,
    marginBottom: 12,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  },
  metricCard: {
    flex: 1,
    minWidth: '46%',
    backgroundColor: c.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: c.line,
  },
  metricCardGreen: {
    borderColor: c.successLine,
    backgroundColor: c.successSoft,
  },
  metricIcon: {
    fontSize: 18,
    marginBottom: 4,
  },
  metricValue: {
    fontSize: 22,
    fontWeight: '800',
    color: c.text,
  },
  textGreen: {
    color: c.accent,
  },
  metricLabel: {
    fontSize: 11,
    color: c.muted,
    fontWeight: '600',
    marginTop: 2,
  },
  actionRow: {
    marginBottom: 22,
  },
  actionPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: c.primary,
    borderRadius: 14,
    padding: 16,
    shadowColor: c.shadow,
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 3,
  },
  actionPrimaryIcon: {
    fontSize: 26,
    color: c.onStrong,
    fontWeight: '800',
    marginRight: 14,
  },
  actionPrimaryTitle: {
    color: c.onStrong,
    fontSize: 16,
    fontWeight: '800',
  },
  actionPrimarySubtitle: {
    color: c.onStrongAccent,
    fontSize: 12,
    marginTop: 2,
  },
  listHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: c.line,
  },
  filterPillActive: {
    backgroundColor: c.strong,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '600',
    color: c.textSoft,
  },
  filterTextActive: {
    color: c.onStrong,
  },
  centerBox: {
    paddingVertical: 50,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13,
    color: c.muted,
  },
  emptyCard: {
    backgroundColor: c.card,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: c.line,
  },
  emptyIcon: {
    fontSize: 40,
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: c.text,
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    color: c.muted,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  emptyButton: {
    backgroundColor: c.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  emptyButtonText: {
    color: c.onStrong,
    fontSize: 13,
    fontWeight: '700',
  },
  tournamentCard: {
    backgroundColor: c.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: c.line,
    shadowColor: c.shadow,
    shadowOpacity: 0.03,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 5,
    elevation: 2,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sportTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: c.subtle,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  sportTagIcon: {
    fontSize: 12,
    marginRight: 4,
  },
  sportTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: c.textSoft,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  tournamentTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: c.text,
    marginBottom: 12,
  },
  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  metaItem: {
    width: '47%',
  },
  metaLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: c.faint,
    letterSpacing: 0.5,
  },
  metaValue: {
    fontSize: 12,
    fontWeight: '600',
    color: c.text,
    marginTop: 2,
  },
  capacitySection: {
    backgroundColor: c.background,
    borderRadius: 10,
    padding: 10,
    marginBottom: 14,
  },
  capacityTextRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  capacityLabel: {
    fontSize: 11,
    color: c.muted,
    fontWeight: '600',
  },
  capacityValue: {
    fontSize: 11,
    color: c.text,
    fontWeight: '700',
  },
  progressBarBg: {
    height: 6,
    backgroundColor: c.line,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: c.primary,
    borderRadius: 3,
  },
  cardActionsRow: {
    flexDirection: 'row',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: c.line,
    paddingTop: 12,
  },
  cardActionBtn: {
    flex: 1,
    backgroundColor: c.subtle,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardActionBtnHighlight: {
    backgroundColor: c.successTint,
  },
  cardActionBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: c.textSoft,
  },
  cardActionBtnTextHighlight: {
    fontSize: 12,
    fontWeight: '700',
    color: c.success,
  },
  quickStatusRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  quickStartBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: c.primary,
    borderRadius: 8,
    paddingVertical: 9,
    paddingHorizontal: 10,
  },
  quickCompleteBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: c.strong,
    borderRadius: 8,
    paddingVertical: 9,
    paddingHorizontal: 10,
  },
  quickStartText: {
    fontSize: 12,
    fontWeight: '800',
    color: c.onStrong,
  },
  quickSecondaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.subtle,
    borderRadius: 8,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: c.line,
  },
  quickSecondaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: c.text,
  },
}));

