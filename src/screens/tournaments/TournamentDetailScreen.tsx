import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { tournamentService } from '../../services/tournamentService';
import { teamService } from '../../services/teamService';
import { Team } from '../../types/team.types';
import {
  RegistrationStatus,
  Tournament,
  TournamentRegistration,
  TournamentStatus,
} from '../../types/tournament.types';
import {
  formatCoordinates,
  getGoogleMapsUrl,
  openVenueInMaps,
} from '../../utils/mapLinks';
import {
  BackIcon,
  BanknoteIcon,
  CalendarIcon,
  CheckIcon,
  CircleDotIcon,
  ClockIcon,
  CloseIcon,
  CompassIcon,
  LocationPinIcon,
  MapViewIcon,
  PlayIcon,
  RocketIcon,
  TrophyIcon,
  UsersIcon,
} from '../../components/AppIcons';

interface Props {
  tournament: Tournament;
  onBack: () => void;
  onOpenBrackets?: (tournament: Tournament) => void;
  onOpenSchedules?: (tournament: Tournament) => void;
  onTournamentUpdated?: () => void;
}

type DetailTab = 'OVERVIEW' | 'TEAMS' | 'RULES';

export default function TournamentDetailScreen({
  tournament: initialTournament,
  onBack,
  onOpenBrackets,
  onOpenSchedules,
  onTournamentUpdated,
}: Props) {
  const { accessToken, userId, roles, workspace } = useAuth();

  const [activeTab, setActiveTab] = useState<DetailTab>('OVERVIEW');
  const [tournament, setTournament] = useState<Tournament>(initialTournament);
  const [registrations, setRegistrations] = useState<TournamentRegistration[]>(
    initialTournament.registrations || [],
  );
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingRegId, setUpdatingRegId] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState<TournamentStatus | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  // Team Registration Modal (for Team Managers)
  const [registerModalOpen, setRegisterModalOpen] = useState(false);
  const [managerTeams, setManagerTeams] = useState<Team[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [loadingManagerTeams, setLoadingManagerTeams] = useState(false);
  const [teamLoadError, setTeamLoadError] = useState('');
  const [registering, setRegistering] = useState(false);

  const isOrganizer = workspace === 'organizer' || roles.includes('organizer');
  const isTournamentOwner = Boolean(
    accessToken &&
      roles.includes('organizer') &&
      String(tournament.organizerId) === String(userId),
  );
  const canRegisterTeam = roles.includes('team_manager');

  const loadManagerTeams = useCallback(async () => {
    if (!accessToken) return;
    setLoadingManagerTeams(true);
    setTeamLoadError('');
    try {
      const teams = await teamService.getMyManagedTeams(accessToken);
      const eligibleTeams = teams.filter(
        (team) => team.status === 'ACTIVE'
          && team.sportType === tournament.sportType
          && !registrations.some((registration) => registration.teamId === team.id),
      );
      setManagerTeams(eligibleTeams);
      setSelectedTeamId((current) => eligibleTeams.some((team) => team.id === current) ? current : '');
    } catch (error) {
      setManagerTeams([]);
      setTeamLoadError(error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setLoadingManagerTeams(false);
    }
  }, [accessToken, registrations, tournament.sportType]);

  useEffect(() => {
    if (registerModalOpen) void loadManagerTeams();
  }, [registerModalOpen, loadManagerTeams]);

  const openRegisterModal = () => {
    if (!accessToken || !canRegisterTeam) {
      Alert.alert('Team manager access required', 'Only an approved team manager can register a team.');
      return;
    }
    setRegisterModalOpen(true);
  };

  // Load fresh details and registrations
  const loadData = useCallback(async () => {
    try {
      const [freshTournament, freshRegistrations] = await Promise.all([
        tournamentService.getTournamentDetails(tournament.id).catch(() => null),
        tournamentService.getTournamentRegistrations(tournament.id).catch(() => null),
      ]);

      if (freshTournament) {
        setTournament(freshTournament);
      }
      if (freshRegistrations) {
        setRegistrations(freshRegistrations);
      }
    } catch {
      // Keep existing data
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [tournament.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  // Status badge styling
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'OPEN_FOR_REGISTRATION':
        return { label: 'OPEN FOR ENTRY', bg: '#D1FAE5', text: '#065F46' };
      case 'ONGOING':
        return { label: 'ONGOING', bg: '#FEE2E2', text: '#991B1B' };
      case 'COMPLETED':
        return { label: 'COMPLETED', bg: '#E0E7FF', text: '#3730A3' };
      case 'REGISTRATION_CLOSED':
        return { label: 'REGISTRATION CLOSED', bg: '#FEF3C7', text: '#92400E' };
      case 'CANCELLED':
        return { label: 'SUSPENDED', bg: '#FEE2E2', text: '#991B1B' };
      default:
        return { label: status, bg: '#F3F4F6', text: '#4B5563' };
    }
  };

  const handleUpdateTournamentStatus = async (nextStatus: TournamentStatus) => {
    if (!accessToken || !isTournamentOwner) return;
    setUpdatingStatus(nextStatus);
    setStatusFeedback(null);
    try {
      const updated = await tournamentService.updateTournament(
        accessToken,
        tournament.id,
        { tournamentStatus: nextStatus },
      );
      setTournament((prev) => ({
        ...prev,
        ...updated,
        tournamentStatus: updated?.tournamentStatus ?? nextStatus,
      }));
      const label =
        nextStatus === 'ONGOING'
          ? 'Tournament started and is now live.'
          : nextStatus === 'COMPLETED'
          ? 'Tournament marked as completed.'
          : nextStatus === 'OPEN_FOR_REGISTRATION'
          ? 'Registration is now open.'
          : 'Registration closed.';
      setStatusFeedback({ text: label });
      if (onTournamentUpdated) onTournamentUpdated();
    } catch (err: any) {
      setStatusFeedback({
        text: err?.message || 'Failed to update tournament status.',
        isError: true,
      });
    } finally {
      setUpdatingStatus(null);
    }
  };

  const getRegStatusBadge = (status: RegistrationStatus) => {
    switch (status) {
      case 'CONFIRMED':
        return { label: 'CONFIRMED', bg: '#D1FAE5', text: '#065F46' };
      case 'PAYMENT_PENDING':
        return { label: 'PENDING', bg: '#FEF3C7', text: '#92400E' };
      case 'DISQUALIFIED':
        return { label: 'DISQUALIFIED', bg: '#FEE2E2', text: '#991B1B' };
      default:
        return { label: status, bg: '#F3F4F6', text: '#4B5563' };
    }
  };

  // Handle organizer approving/changing registration status
  const handleUpdateRegStatus = async (regId: string, newStatus: RegistrationStatus) => {
    if (!accessToken) {
      Alert.alert('Notice', 'Please authenticate to manage registrations.');
      return;
    }
    try {
      setUpdatingRegId(regId);
      await tournamentService.updateRegistrationStatus(
        accessToken,
        tournament.id,
        regId,
        newStatus,
      );
      Alert.alert('Success', `Registration updated to ${newStatus}.`);
      await loadData();
      if (onTournamentUpdated) onTournamentUpdated();
    } catch (err: any) {
      Alert.alert('Update Failed', err?.message || 'Could not update registration.');
    } finally {
      setUpdatingRegId(null);
    }
  };

  // Handle Team Manager registering a team
  const handleRegisterTeam = async () => {
    if (!selectedTeamId) {
      Alert.alert('Select a team', 'Choose one of your teams to register.');
      return;
    }
    if (!accessToken) {
      Alert.alert('Authentication', 'Please sign in to register your squad.');
      return;
    }
    try {
      setRegistering(true);
      await tournamentService.registerTeam(accessToken, tournament.id, selectedTeamId);
      Alert.alert(
        'Registration Submitted!',
        'Your team is confirmed for this tournament. No entry fee is required.',
        [{ text: 'OK', onPress: () => setRegisterModalOpen(false) }],
      );
      setSelectedTeamId('');
      await loadData();
      if (onTournamentUpdated) onTournamentUpdated();
    } catch (err: any) {
      Alert.alert('Registration Error', err?.message || 'Could not register team.');
    } finally {
      setRegistering(false);
    }
  };

  const statusBadge = getStatusBadge(tournament.tournamentStatus);
  const confirmedTeams = registrations.filter((r) => r.registrationStatus === 'CONFIRMED');

  return (
    <View style={s.container}>
      {/* ── Top Header ────────────────────────────────────────────── */}
      <View style={s.topBar}>
        <Pressable style={[s.backBtn, { flexDirection: 'row', alignItems: 'center', gap: 4 }]} onPress={onBack}>
          <BackIcon size={15} color="#111827" />
          <Text style={s.backBtnText}>Back</Text>
        </Pressable>
        <View style={s.topBarTitleWrap}>
          <Text style={s.topBarTitle} numberOfLines={1}>
            {tournament.tournamentName}
          </Text>
          <Text style={s.topBarSubtitle}>Step 4 • Tournament Hub</Text>
        </View>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView
        contentContainerStyle={s.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#10B981']} />}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Hero Banner ─────────────────────────────────────────── */}
        <View style={s.heroCard}>
          <View style={s.heroTopRow}>
            <View style={[s.statusPill, { backgroundColor: statusBadge.bg }]}>
              <Text style={[s.statusPillText, { color: statusBadge.text }]}>
                {statusBadge.label}
              </Text>
            </View>
            <View style={s.sportPill}>
              <Text style={s.sportPillText}>{tournament.sportType}</Text>
            </View>
          </View>

          <Text style={s.tournamentTitle}>{tournament.tournamentName}</Text>
          <Text style={s.formatText}>
            {tournament.tournamentFormat.replace('_', ' ')} •{' '}
            {tournament.venue?.venueName
              ? `${tournament.venue.venueName}, ${tournament.venue.city}`
              : tournament.city || 'Sri Lanka'}
          </Text>

          {/* Key Metrics Strip */}
          <View style={s.metricStrip}>
            <View style={s.metricItem}>
              <View style={{ marginBottom: 4 }}><CalendarIcon size={17} color="#FFFFFF" /></View>
              <Text style={s.metricVal}>
                {tournament.startDate ? tournament.startDate.substring(0, 10) : 'TBD'}
              </Text>
              <Text style={s.metricLbl}>Start Date</Text>
            </View>
            <View style={s.metricItem}>
              <View style={{ marginBottom: 4 }}><UsersIcon size={17} color="#FFFFFF" /></View>
              <Text style={s.metricVal}>
                {registrations.length} / {tournament.maxParticipatingTeams}
              </Text>
              <Text style={s.metricLbl}>Teams Registered</Text>
            </View>
            <View style={s.metricItem}>
              <View style={{ marginBottom: 4 }}><BanknoteIcon size={17} color="#FFFFFF" /></View>
              <Text style={s.metricVal}>{tournament.prizePool || '—'}</Text>
              <Text style={s.metricLbl}>Prize Pool</Text>
            </View>
          </View>
        </View>

        {/* ── Quick Action Buttons (Bracket & Schedules) ──────────── */}
        <View style={s.actionRow}>
          {onOpenBrackets && (
            <Pressable
              style={s.bracketActionBtn}
              onPress={() => onOpenBrackets(tournament)}
            >
              <TrophyIcon size={20} color="#111827" />
              <View>
                <Text style={s.actionBtnTitle}>Bracket Tree</Text>
                <Text style={s.actionBtnSub}>Knockouts & Progression</Text>
              </View>
            </Pressable>
          )}

          {onOpenSchedules && (
            <Pressable
              style={s.scheduleActionBtn}
              onPress={() => onOpenSchedules(tournament)}
            >
              <CalendarIcon size={20} color="#111827" />
              <View>
                <Text style={s.actionBtnTitle}>Fixtures</Text>
                <Text style={s.actionBtnSub}>Match Schedules</Text>
              </View>
            </Pressable>
          )}
        </View>

        {/* ── Organizer Tournament Lifecycle Controls ─────────────── */}
        {isTournamentOwner && (
          <View style={s.organizerStatusCard}>
            <View style={s.organizerStatusHeader}>
              <Text style={s.organizerStatusEyebrow}>ORGANIZER EVENT CONTROLS</Text>
              <Text style={s.organizerStatusValue}>
                {statusBadge.label}
              </Text>
            </View>

            {statusFeedback && (
              <View
                style={[
                  s.statusFeedbackBox,
                  statusFeedback.isError && s.statusFeedbackError,
                ]}
              >
                <Text
                  style={[
                    s.statusFeedbackText,
                    statusFeedback.isError && s.statusFeedbackErrorText,
                  ]}
                >
                  {statusFeedback.text}
                </Text>
              </View>
            )}

            {tournament.tournamentStatus === 'CANCELLED' ? (
              <Text style={s.suspendedNoticeText}>
                This tournament has been suspended by an administrator.
              </Text>
            ) : tournament.tournamentStatus === 'COMPLETED' ? (
              <View style={s.completedNoticeRow}>
                <CheckIcon size={15} color="#065F46" />
                <Text style={s.completedNoticeText}>
                  Tournament completed. Final brackets and results are locked in.
                </Text>
              </View>
            ) : (
              <View style={s.organizerStatusBtnRow}>
                {(tournament.tournamentStatus === 'DRAFT' ||
                  tournament.tournamentStatus === 'OPEN_FOR_REGISTRATION' ||
                  tournament.tournamentStatus === 'REGISTRATION_CLOSED') && (
                  <Pressable
                    style={[
                      s.orgStatusPrimaryBtn,
                      Boolean(updatingStatus) && s.btnDisabled,
                    ]}
                    disabled={Boolean(updatingStatus)}
                    onPress={() => handleUpdateTournamentStatus('ONGOING')}
                  >
                    {updatingStatus === 'ONGOING' ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <PlayIcon size={14} color="#FFFFFF" />
                        <Text style={s.orgStatusPrimaryText}>Start Tournament</Text>
                      </>
                    )}
                  </Pressable>
                )}

                {(tournament.tournamentStatus === 'DRAFT' ||
                  tournament.tournamentStatus === 'REGISTRATION_CLOSED') && (
                  <Pressable
                    style={[
                      s.orgStatusSecondaryBtn,
                      Boolean(updatingStatus) && s.btnDisabled,
                    ]}
                    disabled={Boolean(updatingStatus)}
                    onPress={() =>
                      handleUpdateTournamentStatus('OPEN_FOR_REGISTRATION')
                    }
                  >
                    <Text style={s.orgStatusSecondaryText}>
                      {updatingStatus === 'OPEN_FOR_REGISTRATION'
                        ? 'Updating...'
                        : 'Open Registration'}
                    </Text>
                  </Pressable>
                )}

                {tournament.tournamentStatus === 'OPEN_FOR_REGISTRATION' && (
                  <Pressable
                    style={[
                      s.orgStatusSecondaryBtn,
                      Boolean(updatingStatus) && s.btnDisabled,
                    ]}
                    disabled={Boolean(updatingStatus)}
                    onPress={() =>
                      handleUpdateTournamentStatus('REGISTRATION_CLOSED')
                    }
                  >
                    <Text style={s.orgStatusSecondaryText}>
                      {updatingStatus === 'REGISTRATION_CLOSED'
                        ? 'Updating...'
                        : 'Close Entry'}
                    </Text>
                  </Pressable>
                )}

                {tournament.tournamentStatus === 'ONGOING' && (
                  <Pressable
                    style={[
                      s.orgStatusDarkBtn,
                      Boolean(updatingStatus) && s.btnDisabled,
                    ]}
                    disabled={Boolean(updatingStatus)}
                    onPress={() => handleUpdateTournamentStatus('COMPLETED')}
                  >
                    {updatingStatus === 'COMPLETED' ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <CheckIcon size={14} color="#FFFFFF" />
                        <Text style={s.orgStatusPrimaryText}>
                          Mark Completed
                        </Text>
                      </>
                    )}
                  </Pressable>
                )}
              </View>
            )}
          </View>
        )}

        {/* ── Tab Switcher ────────────────────────────────────────── */}
        <View style={s.tabBar}>
          {(['OVERVIEW', 'TEAMS', 'RULES'] as DetailTab[]).map((tab) => (
            <Pressable
              key={tab}
              style={[s.tabButton, activeTab === tab && s.tabButtonActive]}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[s.tabText, activeTab === tab && s.tabTextActive]}>
                {tab === 'OVERVIEW'
                  ? 'Overview'
                  : tab === 'TEAMS'
                  ? `Teams (${registrations.length})`
                  : 'Rules & Venue'}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* ── TAB 1: OVERVIEW ─────────────────────────────────────── */}
        {activeTab === 'OVERVIEW' && (
          <View style={s.tabContent}>
            {/* Venue & Map Quick Card */}
            <View style={s.card}>
              <Text style={s.cardHeader}>EVENT LOCATION & VENUE</Text>
              <View style={s.venueRow}>
                <View style={{ marginTop: 2 }}><LocationPinIcon size={18} color="#111827" /></View>
                <View style={{ flex: 1 }}>
                  <Text style={s.venueTitle}>
                    {tournament.venue?.venueName ||
                      (tournament.city ? `${tournament.city} (Venue TBA)` : 'Venue To Be Announced')}
                  </Text>
                  <Text style={s.venueDesc}>
                    {tournament.venue
                      ? `${tournament.venue.addressLine}, ${tournament.venue.city}${
                          tournament.venue.district ? `, ${tournament.venue.district}` : ''
                        }`
                      : 'The organizer has not assigned a specific ground yet.'}
                  </Text>
                  {formatCoordinates(tournament.venue) && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
                      <CompassIcon size={12} color="#111827" />
                      <Text style={s.venueCoords}>
                        GPS: {formatCoordinates(tournament.venue)}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
              {getGoogleMapsUrl(
                tournament.venue,
                tournament.venue
                  ? `${tournament.venue.venueName}, ${tournament.venue.addressLine}, ${tournament.venue.city}, Sri Lanka`
                  : tournament.city
                  ? `${tournament.city}, Sri Lanka`
                  : null,
              ) && (
                <Pressable
                  style={s.venueMapBtn}
                  onPress={() =>
                    openVenueInMaps(
                      tournament.venue,
                      tournament.venue
                        ? `${tournament.venue.venueName}, ${tournament.venue.addressLine}, ${tournament.venue.city}, Sri Lanka`
                        : `${tournament.city}, Sri Lanka`,
                    )
                  }
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <MapViewIcon size={14} color="#111827" />
                    <Text style={s.venueMapBtnText}>
                      {tournament.venue ? 'Open Venue Location on Map' : 'View Host City on Map'} ↗
                    </Text>
                  </View>
                </Pressable>
              )}
            </View>

            {/* Description Card */}
            <View style={s.card}>
              <Text style={s.cardHeader}>TOURNAMENT OVERVIEW</Text>
              <Text style={s.cardBody}>
                {tournament.description ||
                  'Official SportLK sanctioned competition. Full match schedules, team rosters, and real-time live scoring are hosted on the platform.'}
              </Text>
            </View>

            {/* Capacity Meter */}
            <View style={s.card}>
              <View style={s.cardHeaderRow}>
                <Text style={s.cardHeader}>REGISTRATION CAPACITY</Text>
                <Text style={s.capacityCount}>
                  {registrations.length} / {tournament.maxParticipatingTeams} Teams
                </Text>
              </View>
              <View style={s.progressBarTrack}>
                <View
                  style={[
                    s.progressBarFill,
                    {
                      width: `${Math.min(
                        100,
                        (registrations.length / (tournament.maxParticipatingTeams || 8)) * 100,
                      )}%`,
                    },
                  ]}
                />
              </View>
              <Text style={s.capacitySub}>
                Minimum required for knockout seeding: {tournament.minParticipatingTeams} teams •{' '}
                {confirmedTeams.length} confirmed
              </Text>

              {/* Team Manager Registration Action */}
              {canRegisterTeam && tournament.tournamentStatus === 'OPEN_FOR_REGISTRATION' && (
                <Pressable
                  style={s.registerTeamCta}
                  onPress={openRegisterModal}
                >
                  <Text style={s.registerTeamCtaText}>+ Register a Team Squad</Text>
                </Pressable>
              )}
            </View>

            {/* Organizer Profile Card */}
            <View style={s.card}>
              <Text style={s.cardHeader}>ORGANIZER ACCREDITATION</Text>
              <View style={s.organizerRow}>
                <View style={s.organizerAvatar}>
                  <Text style={s.organizerAvatarText}>
                    {tournament.organizer?.displayName?.[0] || 'O'}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.organizerName}>
                    {tournament.organizer?.displayName ||
                      tournament.organizer?.fullName ||
                      'Accredited Organizer'}
                  </Text>
                  <Text style={s.organizerEmail}>{tournament.organizer?.email || 'Verified Host'}</Text>
                </View>
                <View style={s.accreditedBadge}>
                  <Text style={s.accreditedBadgeText}>VERIFIED</Text>
                </View>
              </View>
            </View>
          </View>
        )}

        {/* ── TAB 2: TEAMS & REGISTRATIONS ───────────────────────── */}
        {activeTab === 'TEAMS' && (
          <View style={s.tabContent}>
            <View style={s.listHeaderRow}>
              <View>
                <Text style={s.cardHeader}>REGISTERED TEAMS ({registrations.length})</Text>
                <Text style={s.listHeaderSub}>
                  {isOrganizer
                    ? 'Review team rosters and manage official participation status'
                    : 'List of participating clubs and squads'}
                </Text>
              </View>
              {canRegisterTeam && tournament.tournamentStatus === 'OPEN_FOR_REGISTRATION' && (
                <Pressable
                  style={s.addTeamSmallBtn}
                  onPress={openRegisterModal}
                >
                  <Text style={s.addTeamSmallBtnText}>+ Register</Text>
                </Pressable>
              )}
            </View>

            {registrations.length === 0 ? (
              <View style={s.emptyCard}>
                <View style={{ marginBottom: 10 }}><UsersIcon size={32} color="#111827" /></View>
                <Text style={s.emptyTitle}>No Teams Registered Yet</Text>
                <Text style={s.emptySubtitle}>
                  Team managers can register their squads while registration remains open.
                </Text>
                {canRegisterTeam && tournament.tournamentStatus === 'OPEN_FOR_REGISTRATION' && (
                  <Pressable style={s.emptyActionBtn} onPress={openRegisterModal}>
                    <Text style={s.emptyActionText}>Register First Team</Text>
                  </Pressable>
                )}
              </View>
            ) : (
              registrations.map((reg, index) => {
                const regBadge = getRegStatusBadge(reg.registrationStatus);
                const isUpdating = updatingRegId === reg.id;
                return (
                  <View key={reg.id || index} style={s.teamCard}>
                    <View style={s.teamCardTop}>
                      <View style={s.teamAvatar}>
                        <Text style={s.teamAvatarText}>
                          {reg.team?.teamName?.[0] || 'T'}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={s.teamName}>
                          {reg.team?.teamName || `Team #${index + 1}`}
                        </Text>
                        <Text style={s.teamSub}>
                          {reg.team?.city || tournament.city || 'Sri Lanka'} • Registered{' '}
                          {reg.registeredAt ? reg.registeredAt.substring(0, 10) : 'recently'}
                        </Text>
                      </View>
                      <View style={[s.regStatusPill, { backgroundColor: regBadge.bg, flexDirection: 'row', alignItems: 'center', gap: 4 }]}>
                        {reg.registrationStatus === 'CONFIRMED' ? (
                          <CheckIcon size={11} color="#111827" />
                        ) : reg.registrationStatus === 'PAYMENT_PENDING' ? (
                          <ClockIcon size={11} color="#111827" />
                        ) : reg.registrationStatus === 'DISQUALIFIED' ? (
                          <CloseIcon size={11} color="#111827" />
                        ) : (
                          <CircleDotIcon size={10} color="#111827" />
                        )}
                        <Text style={[s.regStatusText, { color: regBadge.text }]}>
                          {regBadge.label}
                        </Text>
                      </View>
                    </View>

                    {/* Organizer Status Change Actions */}
                    {isOrganizer && (
                      <View style={s.regActionsRow}>
                        <Text style={s.actionsLabel}>ORGANIZER ACTION:</Text>
                        {isUpdating ? (
                          <ActivityIndicator size="small" color="#10B981" />
                        ) : (
                          <View style={s.statusActionChips}>
                            {reg.registrationStatus !== 'CONFIRMED' && (
                              <Pressable
                                style={[s.confirmChip, { flexDirection: 'row', alignItems: 'center', gap: 4 }]}
                                onPress={() => handleUpdateRegStatus(reg.id, 'CONFIRMED')}
                              >
                                <CheckIcon size={11} color="#111827" />
                                <Text style={s.confirmChipText}>Confirm</Text>
                              </Pressable>
                            )}
                            {reg.registrationStatus !== 'PAYMENT_PENDING' && (
                              <Pressable
                                style={[s.pendingChip, { flexDirection: 'row', alignItems: 'center', gap: 4 }]}
                                onPress={() => handleUpdateRegStatus(reg.id, 'PAYMENT_PENDING')}
                              >
                                <ClockIcon size={11} color="#111827" />
                                <Text style={s.pendingChipText}>Pending</Text>
                              </Pressable>
                            )}
                            {reg.registrationStatus !== 'DISQUALIFIED' && (
                              <Pressable
                                style={[s.disqualifyChip, { flexDirection: 'row', alignItems: 'center', gap: 4 }]}
                                onPress={() => handleUpdateRegStatus(reg.id, 'DISQUALIFIED')}
                              >
                                <CloseIcon size={11} color="#111827" />
                                <Text style={s.disqualifyChipText}>Disqualify</Text>
                              </Pressable>
                            )}
                          </View>
                        )}
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </View>
        )}

        {/* ── TAB 3: RULES & VENUE ───────────────────────────────── */}
        {activeTab === 'RULES' && (
          <View style={s.tabContent}>
            {/* Venue Card */}
            <View style={s.card}>
              <Text style={s.cardHeader}>VENUE & MATCH GROUND</Text>
              <View style={s.venueRow}>
                <View style={{ marginTop: 2 }}><LocationPinIcon size={18} color="#111827" /></View>
                <View style={{ flex: 1 }}>
                  <Text style={s.venueTitle}>
                    {tournament.venue?.venueName ||
                      (tournament.city ? `${tournament.city} (Venue TBA)` : 'Location To Be Announced')}
                  </Text>
                  <Text style={s.venueDesc}>
                    {tournament.venue
                      ? `${tournament.venue.addressLine}, ${tournament.venue.city}${
                          tournament.venue.district ? `, ${tournament.venue.district}` : ''
                        }${tournament.venue.province ? `, ${tournament.venue.province}` : ''}`
                      : tournament.city
                      ? `Host City: ${tournament.city}, Sri Lanka`
                      : 'Venue details will be updated by the organizer.'}
                  </Text>
                  {formatCoordinates(tournament.venue) && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
                      <CompassIcon size={12} color="#111827" />
                      <Text style={s.venueCoords}>
                        Coordinates: {formatCoordinates(tournament.venue)}
                      </Text>
                    </View>
                  )}
                  {tournament.venue && Number(tournament.venue.hourlyBaseRate) > 0 && (
                    <Text style={s.venueRate}>
                      Base Facility Rate: LKR{' '}
                      {Number(tournament.venue.hourlyBaseRate).toLocaleString()}/hour
                    </Text>
                  )}
                </View>
              </View>
              {getGoogleMapsUrl(
                tournament.venue,
                tournament.venue
                  ? `${tournament.venue.venueName}, ${tournament.venue.addressLine}, ${tournament.venue.city}, Sri Lanka`
                  : tournament.city
                  ? `${tournament.city}, Sri Lanka`
                  : null,
              ) && (
                <Pressable
                  style={s.venueMapBtn}
                  onPress={() =>
                    openVenueInMaps(
                      tournament.venue,
                      tournament.venue
                        ? `${tournament.venue.venueName}, ${tournament.venue.addressLine}, ${tournament.venue.city}, Sri Lanka`
                        : `${tournament.city}, Sri Lanka`,
                    )
                  }
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <MapViewIcon size={14} color="#111827" />
                    <Text style={s.venueMapBtnText}>
                      {tournament.venue ? 'Open Map Location' : 'View Host City on Map'} ↗
                    </Text>
                  </View>
                </Pressable>
              )}
            </View>

            {/* Rules Card */}
            <View style={s.card}>
              <Text style={s.cardHeader}>OFFICIAL TOURNAMENT RULES</Text>
              <Text style={s.cardBody}>
                {tournament.rules ||
                  '1. All teams must check in 30 minutes prior to scheduled match time.\n2. Standard governing body rules apply for all matches.\n3. Single elimination knockout rules: Tied games proceed directly to penalty shootouts.\n4. Disqualified teams forfeit their matches with a 3-0 scoreline.\n5. Referees and official decisions are final.'}
              </Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* ── Modal: Register Team (For Team Managers) ─────────────── */}
      <Modal
        visible={registerModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setRegisterModalOpen(false)}
      >
        <View style={s.modalOverlay}>
          <View style={s.modalCard}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Register Team Squad</Text>
              <Pressable onPress={() => setRegisterModalOpen(false)}>
                <CloseIcon size={16} color="#111827" />
              </Pressable>
            </View>
            <Text style={s.modalSubtitle}>
              Select one of your active {tournament.sportType} teams for "{tournament.tournamentName}". No entry fee is required.
            </Text>

            <Text style={s.modalLabel}>YOUR ELIGIBLE TEAMS</Text>
            {loadingManagerTeams ? (
              <ActivityIndicator color="#10B981" style={s.teamListLoader} />
            ) : teamLoadError ? (
              <View style={s.teamLoadErrorBox}>
                <Text style={s.noEligibleTeams}>{teamLoadError}</Text>
                <Pressable onPress={() => void loadManagerTeams()}>
                  <Text style={s.retryTeamsText}>Retry loading teams</Text>
                </Pressable>
              </View>
            ) : managerTeams.length ? (
              <View style={s.teamOptions}>
                {managerTeams.map((team) => (
                  <Pressable
                    key={team.id}
                    style={[s.teamOption, selectedTeamId === team.id && s.teamOptionSelected]}
                    onPress={() => setSelectedTeamId(team.id)}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={s.teamOptionName}>{team.teamName}</Text>
                      <Text style={s.teamOptionMeta}>{team.sportType} • {team.primaryLocationCity || 'Sri Lanka'}</Text>
                    </View>
                    <Text style={s.teamOptionRadio}>{selectedTeamId === team.id ? '●' : '○'}</Text>
                  </Pressable>
                ))}
              </View>
            ) : (
              <Text style={s.noEligibleTeams}>You have no active {tournament.sportType} teams to register.</Text>
            )}

            <Pressable
              style={[s.modalSubmitBtn, (registering || loadingManagerTeams || !selectedTeamId) && s.btnDisabled]}
              onPress={handleRegisterTeam}
              disabled={registering || loadingManagerTeams || !selectedTeamId}
            >
              {registering ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={s.modalSubmitText}>Confirm Registration</Text>
                  <RocketIcon size={15} color="#FFFFFF" />
                </View>
              )}
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#374151',
  },
  topBarTitleWrap: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: 10,
  },
  topBarTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#111827',
  },
  topBarSubtitle: {
    fontSize: 11,
    color: '#10B981',
    fontWeight: '700',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  heroCard: {
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 18,
    marginBottom: 14,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  sportPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  sportPillText: {
    color: '#34D399',
    fontSize: 11,
    fontWeight: '800',
  },
  tournamentTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 4,
  },
  formatText: {
    color: '#94A3B8',
    fontSize: 13,
    marginBottom: 14,
  },
  metricStrip: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  metricItem: {
    flex: 1,
    alignItems: 'center',
  },
  metricIcon: {
    fontSize: 16,
    marginBottom: 2,
  },
  metricVal: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  metricLbl: {
    color: '#94A3B8',
    fontSize: 10,
    marginTop: 2,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  bracketActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#10B981',
    borderRadius: 12,
    padding: 12,
  },
  scheduleActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    padding: 12,
  },
  actionBtnIcon: {
    fontSize: 22,
  },
  actionBtnTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#111827',
  },
  actionBtnSub: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 1,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#E5E7EB',
    borderRadius: 10,
    padding: 3,
    marginBottom: 14,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
  },
  tabButtonActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 2,
    elevation: 2,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
  },
  tabTextActive: {
    color: '#111827',
    fontWeight: '800',
  },
  tabContent: {
    gap: 12,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  cardHeader: {
    fontSize: 12,
    fontWeight: '800',
    color: '#10B981',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  capacityCount: {
    fontSize: 12,
    fontWeight: '800',
    color: '#111827',
  },
  cardBody: {
    fontSize: 13,
    color: '#4B5563',
    lineHeight: 20,
  },
  progressBarTrack: {
    height: 8,
    backgroundColor: '#F3F4F6',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 6,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#10B981',
    borderRadius: 4,
  },
  capacitySub: {
    fontSize: 11,
    color: '#6B7280',
    marginBottom: 12,
  },
  registerTeamCta: {
    backgroundColor: '#10B981',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  registerTeamCtaText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  organizerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
  },
  organizerAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  organizerAvatarText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 15,
  },
  organizerName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
  },
  organizerEmail: {
    fontSize: 12,
    color: '#6B7280',
  },
  accreditedBadge: {
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  accreditedBadgeText: {
    color: '#065F46',
    fontSize: 10,
    fontWeight: '800',
  },
  listHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  listHeaderSub: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  addTeamSmallBtn: {
    backgroundColor: '#10B981',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  addTeamSmallBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  emptyIcon: {
    fontSize: 36,
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  emptyActionBtn: {
    backgroundColor: '#10B981',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  emptyActionText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  teamCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 8,
  },
  teamCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  teamAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  teamAvatarText: {
    fontWeight: '800',
    color: '#111827',
    fontSize: 14,
  },
  teamName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#111827',
  },
  teamSub: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 2,
  },
  regStatusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  regStatusText: {
    fontSize: 10,
    fontWeight: '800',
  },
  regActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  actionsLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#9CA3AF',
    letterSpacing: 0.5,
  },
  statusActionChips: {
    flexDirection: 'row',
    gap: 6,
  },
  confirmChip: {
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  confirmChipText: {
    color: '#065F46',
    fontSize: 11,
    fontWeight: '700',
  },
  pendingChip: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  pendingChipText: {
    color: '#92400E',
    fontSize: 11,
    fontWeight: '700',
  },
  disqualifyChip: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  disqualifyChipText: {
    color: '#991B1B',
    fontSize: 11,
    fontWeight: '700',
  },
  venueRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
    marginTop: 4,
  },
  venueIcon: {
    fontSize: 20,
    marginTop: 2,
  },
  venueTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#111827',
  },
  venueDesc: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  venueRate: {
    fontSize: 12,
    fontWeight: '700',
    color: '#10B981',
    marginTop: 4,
  },
  venueCoords: {
    fontSize: 11,
    fontWeight: '600',
    color: '#047857',
    marginTop: 4,
  },
  venueMapBtn: {
    marginTop: 12,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  venueMapBtnText: {
    color: '#047857',
    fontSize: 12,
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
  },
  modalClose: {
    fontSize: 18,
    color: '#9CA3AF',
    fontWeight: '800',
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 14,
    lineHeight: 18,
  },
  modalLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#4B5563',
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  modalInput: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#111827',
    marginBottom: 12,
  },
  teamListLoader: { marginVertical: 20 },
  teamOptions: { maxHeight: 210, borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 10, marginBottom: 14, overflow: 'hidden' },
  teamOption: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  teamOptionSelected: { backgroundColor: '#ECFDF5' },
  teamOptionName: { color: '#111827', fontSize: 13, fontWeight: '700' },
  teamOptionMeta: { color: '#6B7280', fontSize: 10, marginTop: 3 },
  teamOptionRadio: { color: '#059669', fontSize: 18, marginLeft: 10 },
  noEligibleTeams: { color: '#6B7280', fontSize: 12, backgroundColor: '#F9FAFB', borderRadius: 10, padding: 12, marginBottom: 14 },
  teamLoadErrorBox: { marginBottom: 14 },
  retryTeamsText: { color: '#047857', fontSize: 12, fontWeight: '700', textAlign: 'right', padding: 8 },
  modalSubmitBtn: {
    backgroundColor: '#10B981',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalSubmitText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  btnDisabled: {
    opacity: 0.6,
  },
  organizerStatusCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 14,
  },
  organizerStatusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  organizerStatusEyebrow: {
    fontSize: 11,
    fontWeight: '800',
    color: '#111827',
    letterSpacing: 0.7,
  },
  organizerStatusValue: {
    fontSize: 11,
    fontWeight: '800',
    color: '#059669',
  },
  statusFeedbackBox: {
    backgroundColor: '#ECFDF5',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginBottom: 10,
  },
  statusFeedbackError: {
    backgroundColor: '#FEF2F2',
  },
  statusFeedbackText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#065F46',
  },
  statusFeedbackErrorText: {
    color: '#B91C1C',
  },
  suspendedNoticeText: {
    fontSize: 12,
    color: '#B91C1C',
    fontWeight: '600',
  },
  completedNoticeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  completedNoticeText: {
    fontSize: 12,
    color: '#065F46',
    fontWeight: '600',
    flex: 1,
  },
  organizerStatusBtnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  orgStatusPrimaryBtn: {
    flex: 1,
    minWidth: 140,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#10B981',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  orgStatusDarkBtn: {
    flex: 1,
    minWidth: 140,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#111827',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  orgStatusPrimaryText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  orgStatusSecondaryBtn: {
    flex: 1,
    minWidth: 120,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  orgStatusSecondaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#111827',
  },
});

