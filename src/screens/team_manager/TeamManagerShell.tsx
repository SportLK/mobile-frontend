import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { apiRequest, errorMessage } from '../../api';
import LoadErrorBar from '../../components/LoadErrorBar';
import { useAuth } from '../../context/AuthContext';
import { matchService } from '../../services/matchService';
import { teamService } from '../../services/teamService';
import { tournamentService } from '../../services/tournamentService';
import { Notification, RoleApplication, Workspace } from '../../types';
import { Match } from '../../types/match.types';
import { Team, TeamInvitation } from '../../types/team.types';
import {
  BracketTreeResponse,
  Tournament,
  TournamentRegistration,
} from '../../types/tournament.types';
import { openVenueInMaps } from '../../utils/mapLinks';
import {
  BackIcon,
  BellIcon,
  CalendarIcon,
  ChevronRightIcon,
  GridIcon,
  LocationPinIcon,
  SearchIcon,
  ShieldCheckIcon,
  TrophyIcon,
  UserIcon,
  UsersIcon,
} from '../../components/AppIcons';
import { HomeIcon } from '../../components/NavIcons';
import { ORG_COLORS, orgStyles as s } from '../organizer/organizerStyles';
import {
  NotificationsView,
  SettingsView,
  SwitchWorkspaceView,
} from '../organizer/OrganizerSubScreens';
import {
  MatchVerificationView,
  MyRegistrationsView,
  SquadManagementView,
  TeamEditorModal,
  TournamentRegistrationFlowView,
} from './TeamManagerSubScreens';

const LOGO_IMAGE = require('../../../assets/logo.jpeg');

type TMTab = 'Home' | 'MyTeam' | 'Tournaments' | 'Settings';
type TMSubView =
  | null
  | 'SQUAD'
  | 'TOURNAMENT_DETAIL'
  | 'REGISTER_FLOW'
  | 'MY_REGISTRATIONS'
  | 'VERIFY_MATCH'
  | 'NOTIFICATIONS'
  | 'SWITCH_WORKSPACE';

interface Props {
  notifications: Notification[];
  setNotifications: React.Dispatch<React.SetStateAction<Notification[]>>;
  onMarkAllRead: () => void;
  applications: RoleApplication[];
  onSwitchWorkspace: (w: Workspace) => void;
  onOpenApplyModal: (role?: Exclude<Workspace, 'player'>) => void;
  onOpenEditProfile: () => void;
  onDataChanged?: () => void;
}

function formatDate(iso?: string): string {
  if (!iso) return 'TBA';
  try {
    return new Date(iso).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso.slice(0, 10);
  }
}

function getInitials(name?: string | null, fallback = 'TM'): string {
  const clean = (name || '').trim();
  if (!clean) return fallback;
  return clean
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
}

export default function TeamManagerShell({
  notifications,
  setNotifications,
  onMarkAllRead,
  applications,
  onSwitchWorkspace,
  onOpenApplyModal,
  onOpenEditProfile,
  onDataChanged,
}: Props) {
  const { accessToken, userId, userEmail, userCity, roles, workspace, signOut } = useAuth();

  const [tab, setTab] = useState<TMTab>('Home');
  const [subView, setSubView] = useState<TMSubView>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Real Backend State
  const [myTeams, setMyTeams] = useState<Team[]>([]);
  const [activeTeamId, setActiveTeamId] = useState('');
  const [joinRequestsByTeam, setJoinRequestsByTeam] = useState<
    Record<string, TeamInvitation[]>
  >({});
  const [invitationsByTeam, setInvitationsByTeam] = useState<
    Record<string, TeamInvitation[]>
  >({});
  const [teamMatches, setTeamMatches] = useState<Match[]>([]);
  const [teamWinsCount, setTeamWinsCount] = useState(0);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [myRegistrations, setMyRegistrations] = useState<TournamentRegistration[]>([]);

  // Tournament Sub-views & Modals
  const [searchQuery, setSearchQuery] = useState('');
  const [sportFilter, setSportFilter] = useState('All sports');
  const [detailTournament, setDetailTournament] = useState<Tournament | null>(null);
  const [detailTab, setDetailTab] = useState<'Overview' | 'Teams' | 'Bracket' | 'Schedule'>(
    'Overview',
  );
  const [detailRegs, setDetailRegs] = useState<TournamentRegistration[]>([]);
  const [detailBracket, setDetailBracket] = useState<BracketTreeResponse | null>(null);
  const [detailMatches, setDetailMatches] = useState<Match[]>([]);

  // Registration & Verification Context
  const [regFlowTournament, setRegFlowTournament] = useState<Tournament | null>(null);
  const [regFlowInitialStep, setRegFlowInitialStep] = useState<'REGISTER' | 'PAYMENT'>(
    'REGISTER',
  );
  const [regFlowTeamId, setRegFlowTeamId] = useState<string | undefined>(undefined);
  const [verifyMatch, setVerifyMatch] = useState<Match | null>(null);

  // Team Editor Modal
  const [teamEditorMode, setTeamEditorMode] = useState<'create' | 'edit'>('create');
  const [teamEditorOpen, setTeamEditorOpen] = useState(false);

  const loadAll = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    try {
      const [managed, tourneyList, regList] = await Promise.all([
        teamService.getMyManagedTeams(accessToken),
        tournamentService.getTournaments(),
        tournamentService.getMyTeamRegistrations(accessToken),
      ]);

      const teamsList = Array.isArray(managed) ? managed : [];
      setMyTeams(teamsList);
      const chosenId =
        activeTeamId && teamsList.some((t) => t.id === activeTeamId)
          ? activeTeamId
          : teamsList[0]?.id || '';
      setActiveTeamId(chosenId);

      setTournaments(Array.isArray(tourneyList) ? tourneyList : []);
      setMyRegistrations(Array.isArray(regList) ? regList : []);

      // Load join requests and invitations for managed teams
      const reqPairs = await Promise.all(
        teamsList.map(async (t) => {
          const [reqs, invs] = await Promise.all([
            teamService.getJoinRequests(t.id, accessToken).catch(() => []),
            teamService.getTeamInvitations(t.id, accessToken).catch(() => []),
          ]);
          return { teamId: t.id, reqs, invs };
        }),
      );
      const nextReqs: Record<string, TeamInvitation[]> = {};
      const nextInvs: Record<string, TeamInvitation[]> = {};
      for (const pair of reqPairs) {
        nextReqs[pair.teamId] = Array.isArray(pair.reqs) ? pair.reqs : [];
        nextInvs[pair.teamId] = Array.isArray(pair.invs) ? pair.invs : [];
      }
      setJoinRequestsByTeam(nextReqs);
      setInvitationsByTeam(nextInvs);

      // Load matches & stats for active team
      if (chosenId) {
        const [ms, statsRes] = await Promise.all([
          matchService.getMatchesByTeam(chosenId).catch(() => [] as Match[]),
          apiRequest<{
            wins?: number;
            matchesWon?: number;
            performance?: { wins?: number; totalMatches?: number };
          }>(
            `/statistics/teams/${chosenId}`,
          ).catch(() => null),
        ]);
        const matchArr = Array.isArray(ms) ? ms : [];
        setTeamMatches(matchArr);
        const computedWins = matchArr.filter(
          (m) => m.matchStatus === 'COMPLETED' && m.winnerTeamId === chosenId,
        ).length;
        setTeamWinsCount(
          statsRes?.performance?.wins ?? statsRes?.matchesWon ?? statsRes?.wins ?? computedWins,
        );
      } else {
        setTeamMatches([]);
        setTeamWinsCount(0);
      }
      setLoadError(null);
    } catch (error) {
      // Keep what is already on screen.
      setLoadError(errorMessage(error, 'Could not load your teams.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [accessToken, activeTeamId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const activeTeam = useMemo(
    () => myTeams.find((t) => t.id === activeTeamId) || myTeams[0] || null,
    [myTeams, activeTeamId],
  );

  // Switch active team matches and stats cleanly when activeTeamId changes
  useEffect(() => {
    if (!activeTeam?.id) return;
    const tid = activeTeam.id;
    Promise.all([
      matchService.getMatchesByTeam(tid).catch(() => [] as Match[]),
      apiRequest<{ performance?: { wins?: number } }>(
        `/statistics/teams/${tid}`,
      ).catch(() => null),
    ])
      .then(([ms, statsRes]) => {
        const arr = Array.isArray(ms) ? ms : [];
        setTeamMatches(arr);
        const computedWins = arr.filter(
          (m) => m.matchStatus === 'COMPLETED' && m.winnerTeamId === tid,
        ).length;
        setTeamWinsCount(statsRes?.performance?.wins ?? computedWins);
      })
      .catch(() => undefined);
  }, [activeTeam?.id]);

  // Open Tournament Detail & load fresh sub-tabs data (Teams, Bracket, Schedule)
  const openTournamentDetail = async (t: Tournament) => {
    setDetailTournament(t);
    setDetailTab('Overview');
    setSubView('TOURNAMENT_DETAIL');
    const [freshT, regs, bracket, scheds] = await Promise.all([
      tournamentService.getTournamentDetails(t.id).catch(() => null),
      tournamentService.getTournamentRegistrations(t.id, accessToken).catch(() => []),
      tournamentService.getBracketTree(t.id).catch(() => null),
      tournamentService.getTournamentSchedules(t.id).catch(() => []),
    ]);
    if (freshT) setDetailTournament(freshT);
    setDetailRegs(Array.isArray(regs) ? regs : []);
    setDetailBracket(bracket);
    setDetailMatches(Array.isArray(scheds) ? scheds : []);
  };

  const totalPendingJoinRequests = useMemo(
    () => Object.values(joinRequestsByTeam).reduce((sum, arr) => sum + arr.length, 0),
    [joinRequestsByTeam],
  );

  const pendingVerificationMatch = useMemo(
    () =>
      teamMatches.find(
        (m) =>
          m.matchStatus === 'COMPLETED' &&
          !m.score?.detailedScorecardJson?.teamVerificationStatus,
      ) ||
      teamMatches.find((m) => m.matchStatus === 'COMPLETED') ||
      null,
    [teamMatches],
  );

  const nextOrFeaturedMatch = useMemo(() => {
    const order: Record<string, number> = { LIVE: 0, SCHEDULED: 1, COMPLETED: 2 };
    return (
      [...teamMatches].sort(
        (a, b) => (order[a.matchStatus] ?? 9) - (order[b.matchStatus] ?? 9),
      )[0] || null
    );
  }, [teamMatches]);

  const nextFeaturedTournament = useMemo(
    () =>
      tournaments.find((t) => t.tournamentStatus === 'OPEN_FOR_REGISTRATION') ||
      tournaments[0] ||
      null,
    [tournaments],
  );

  const filteredTournaments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tournaments.filter((t) => {
      if (sportFilter !== 'All sports') {
        if ((t.sportType || '').toUpperCase() !== sportFilter.toUpperCase()) return false;
      }
      if (!q) return true;
      return (
        t.tournamentName.toLowerCase().includes(q) ||
        (t.city || '').toLowerCase().includes(q) ||
        (t.venue?.venueName || '').toLowerCase().includes(q)
      );
    });
  }, [tournaments, searchQuery, sportFilter]);

  const unreadCount = notifications.filter((n) => n.unread).length;

  const onRefresh = () => {
    setRefreshing(true);
    void loadAll();
  };

  const renderTournamentBannerCard = (t: Tournament, index: number) => {
    const isOlive = index % 2 === 0;
    const confirmed =
      t.confirmedTeamsCount ??
      t.registrations?.filter((r) => r.registrationStatus === 'CONFIRMED').length ??
      0;
    const fee = Number(t.registrationFee || 0);
    const sportText = t.sportType
      ? t.sportType.charAt(0).toUpperCase() + t.sportType.slice(1).toLowerCase()
      : 'Sport';

    return (
      <Pressable
        key={t.id}
        onPress={() => void openTournamentDetail(t)}
        style={s.tourneyCard}
      >
        <View
          style={[
            s.tourneyBanner,
            isOlive ? s.tourneyBannerOlive : s.tourneyBannerSlate,
          ]}
        >
          <Text
            style={[
              s.tourneyBannerTitle,
              { color: isOlive ? ORG_COLORS.oliveBannerTitle : ORG_COLORS.slateBannerTitle },
            ]}
            numberOfLines={3}
          >
            {t.tournamentName}
          </Text>
          <TrophyIcon
            size={28}
            color={isOlive ? ORG_COLORS.oliveBannerTitle : ORG_COLORS.slateBannerTitle}
          />
        </View>

        <View style={s.tourneyMetaTop}>
          <View style={s.sportPill}>
            <Text style={s.sportPillText}>{sportText}</Text>
          </View>
          <Text style={s.dateLabel}>{formatDate(t.startDate)}</Text>
        </View>

        <Text style={s.tourneyTitle}>{t.tournamentName}</Text>

        <View style={s.tourneyFootRow}>
          <Text style={s.tourneySubMeta} numberOfLines={1}>
            {confirmed} / {t.maxParticipatingTeams || 16} teams ·{' '}
            {fee > 0 ? `LKR ${fee.toLocaleString()}` : 'Free'}
          </Text>
          <Text style={s.detailsLinkText}>Details</Text>
        </View>
      </Pressable>
    );
  };

  const switchMainTab = (next: TMTab) => {
    setSubView(null);
    setTab(next);
  };

  return (
    <SafeAreaView style={s.safe} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={s.frame}>
        {/* ── Shared Header ────────────────────────────────────────────── */}
        <View style={s.header}>
          <Pressable style={s.brandRow} onPress={() => switchMainTab('Home')}>
            <Image source={LOGO_IMAGE} style={s.brandLogoImg} resizeMode="contain" />
            <Text style={s.brandTitle}>
              Sport<Text style={s.brandAccent}>LK</Text>
            </Text>
          </Pressable>

          <View style={s.headerActions}>
            <Pressable
              style={[
                s.headerIconBtn,
                subView === 'SWITCH_WORKSPACE' && s.headerIconBtnActive,
              ]}
              onPress={() =>
                setSubView((curr) =>
                  curr === 'SWITCH_WORKSPACE' ? null : 'SWITCH_WORKSPACE',
                )
              }
            >
              <GridIcon size={17} color={ORG_COLORS.ink} />
            </Pressable>
            <Pressable
              style={[
                s.headerIconBtn,
                subView === 'NOTIFICATIONS' && s.headerIconBtnActive,
              ]}
              onPress={() =>
                setSubView((curr) => (curr === 'NOTIFICATIONS' ? null : 'NOTIFICATIONS'))
              }
            >
              <BellIcon size={17} color={ORG_COLORS.ink} />
              {unreadCount > 0 && <View style={s.unreadBadgeDot} />}
            </Pressable>
          </View>
        </View>

        <LoadErrorBar
          message={loadError}
          onRetry={() => {
            setRefreshing(true);
            void loadAll();
          }}
        />

        {/* ── Sub-views / Main Tabs ────────────────────────────────────── */}
        {subView === 'SQUAD' && activeTeam ? (
          <SquadManagementView
            team={activeTeam}
            joinRequests={joinRequestsByTeam[activeTeam.id] || []}
            invitations={invitationsByTeam[activeTeam.id] || []}
            managerUserId={userId}
            accessToken={accessToken}
            onBack={() => setSubView(null)}
            onChanged={() => {
              void loadAll();
              onDataChanged?.();
            }}
          />
        ) : subView === 'TOURNAMENT_DETAIL' && detailTournament ? (
          /* ── 06 / Tournament Details ───────────────────────────────── */
          <ScrollView
            style={s.scroll}
            contentContainerStyle={s.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <Pressable style={s.backLinkRow} onPress={() => setSubView(null)}>
              <BackIcon size={15} color={ORG_COLORS.muted} />
              <Text style={s.backLinkText}>Tournaments</Text>
            </Pressable>

            <View style={[s.tourneyBanner, s.tourneyBannerOlive, { marginBottom: 14 }]}>
              <Text
                style={[s.tourneyBannerTitle, { color: ORG_COLORS.oliveBannerTitle }]}
                numberOfLines={3}
              >
                {detailTournament.tournamentName}
              </Text>
              <TrophyIcon size={30} color={ORG_COLORS.oliveBannerTitle} />
            </View>

            <Text
              style={{
                fontSize: 12,
                fontWeight: '700',
                color: ORG_COLORS.oliveText,
                marginBottom: 4,
              }}
            >
              {detailTournament.tournamentStatus === 'OPEN_FOR_REGISTRATION'
                ? 'Registration open'
                : detailTournament.tournamentStatus.replace(/_/g, ' ')}
            </Text>
            <Text style={s.pageTitle}>{detailTournament.tournamentName}</Text>
            <Text style={s.pageSubtitle}>
              Organized by{' '}
              {detailTournament.organizer?.displayName ||
                detailTournament.organizer?.fullName ||
                'Accredited SportLK Organizer'}
            </Text>

            {/* Sub-tabs: Overview | Teams | Bracket | Schedule */}
            <View
              style={{
                flexDirection: 'row',
                borderBottomWidth: 1,
                borderBottomColor: ORG_COLORS.border,
                marginBottom: 16,
              }}
            >
              {(['Overview', 'Teams', 'Bracket', 'Schedule'] as const).map((dt) => {
                const active = detailTab === dt;
                return (
                  <Pressable
                    key={dt}
                    onPress={() => setDetailTab(dt)}
                    style={{
                      flex: 1,
                      paddingVertical: 10,
                      alignItems: 'center',
                      borderBottomWidth: 2,
                      borderBottomColor: active ? ORG_COLORS.navy : 'transparent',
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: active ? '800' : '600',
                        color: active ? ORG_COLORS.ink : ORG_COLORS.muted,
                      }}
                    >
                      {dt}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {detailTab === 'Overview' && (
              <View>
                <Text style={[s.listCardSub, { marginBottom: 16, lineHeight: 20 }]}>
                  {detailTournament.description ||
                    'Bring your best game to an official SportLK competition with verified venues, bracket progression, and live scores.'}
                </Text>

                <View style={{ gap: 14, marginBottom: 18 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <CalendarIcon size={18} color={ORG_COLORS.muted} />
                    <View>
                      <Text style={s.quickActionTitle}>Date & time</Text>
                      <Text style={s.quickActionSub}>
                        {formatDate(detailTournament.startDate)} – {formatDate(detailTournament.endDate)}
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
                    onPress={() =>
                      openVenueInMaps(
                        detailTournament.venue,
                        detailTournament.venue
                          ? `${detailTournament.venue.venueName}, ${detailTournament.venue.addressLine}, ${detailTournament.venue.city}, Sri Lanka`
                          : detailTournament.city || 'Venue to be announced',
                      )
                    }
                  >
                    <LocationPinIcon size={18} color={ORG_COLORS.muted} />
                    <View style={{ flex: 1 }}>
                      <Text style={s.quickActionTitle}>Venue</Text>
                      <Text style={s.quickActionSub}>
                        {detailTournament.venue?.venueName ||
                          detailTournament.city ||
                          'Verified SportLK Ground'}
                      </Text>
                    </View>
                  </Pressable>

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <TrophyIcon size={18} color={ORG_COLORS.muted} />
                    <View>
                      <Text style={s.quickActionTitle}>Format</Text>
                      <Text style={s.quickActionSub}>
                        {detailTournament.tournamentFormat.replace(/_/g, ' ')} ·{' '}
                        {detailTournament.maxParticipatingTeams || 16} teams
                      </Text>
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <UsersIcon size={18} color={ORG_COLORS.muted} />
                    <View>
                      <Text style={s.quickActionTitle}>Participation fee</Text>
                      <Text style={s.quickActionSub}>
                        {Number(detailTournament.registrationFee || 0) > 0
                          ? `LKR ${Number(detailTournament.registrationFee).toLocaleString()} per team`
                          : 'Free entry'}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={s.listCard}>
                  <Text style={s.listCardTitle}>
                    {detailRegs.filter((r) => r.registrationStatus === 'CONFIRMED').length} /{' '}
                    {detailTournament.maxParticipatingTeams || 16} teams confirmed
                  </Text>
                  <Text style={[s.listCardSub, { marginTop: 4 }]}>
                    {detailTournament.tournamentStatus === 'OPEN_FOR_REGISTRATION'
                      ? 'Team Managers can register their squad and upload entry receipt verification.'
                      : `Tournament status: ${detailTournament.tournamentStatus.replace(/_/g, ' ')}`}
                  </Text>
                </View>

                {detailTournament.tournamentStatus === 'OPEN_FOR_REGISTRATION' && (
                  <Pressable
                    style={[s.navyPrimaryBtn, { alignSelf: 'flex-start', marginTop: 4 }]}
                    onPress={() => {
                      setRegFlowTournament(detailTournament);
                      setRegFlowInitialStep('REGISTER');
                      setRegFlowTeamId(activeTeam?.id);
                      setSubView('REGISTER_FLOW');
                    }}
                  >
                    <Text style={s.navyPrimaryText}>Register my team</Text>
                  </Pressable>
                )}
              </View>
            )}

            {detailTab === 'Teams' && (
              <View>
                {detailRegs.length === 0 ? (
                  <View style={s.listCard}>
                    <Text style={s.listCardSub}>No teams registered yet.</Text>
                  </View>
                ) : (
                  detailRegs.map((reg) => (
                    <View key={reg.id} style={s.listCard}>
                      <View style={s.listCardTop}>
                        <Text style={s.listCardTitle}>
                          {reg.team?.teamName || 'Registered Team'}
                        </Text>
                        <View
                          style={[
                            s.statusMiniPill,
                            {
                              backgroundColor:
                                reg.registrationStatus === 'CONFIRMED'
                                  ? ORG_COLORS.olivePill
                                  : ORG_COLORS.amberBg,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              s.statusMiniText,
                              {
                                color:
                                  reg.registrationStatus === 'CONFIRMED'
                                    ? ORG_COLORS.oliveText
                                    : ORG_COLORS.amberText,
                              },
                            ]}
                          >
                            {reg.registrationStatus === 'CONFIRMED' ? 'Confirmed' : 'Pending'}
                          </Text>
                        </View>
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}

            {detailTab === 'Bracket' && (
              <View>
                {!detailBracket?.rounds?.length ? (
                  <View style={s.listCard}>
                    <Text style={s.listCardSub}>
                      Bracket matchups will appear once the organizer starts the tournament.
                    </Text>
                  </View>
                ) : (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {detailBracket.rounds.map((r) => (
                      <View key={r.roundNumber} style={s.roundColumn}>
                        <Text style={s.eyebrowMuted}>{r.roundName}</Text>
                        {r.matches.map((node) => (
                          <View key={node.bracketId} style={s.bracketCard}>
                            <View style={s.bracketTeamRow}>
                              <Text
                                style={[
                                  s.bracketTeamName,
                                  node.winner?.id === node.team1?.id && s.bracketTeamWinner,
                                ]}
                              >
                                {node.team1?.name || 'TBD'}
                              </Text>
                              <Text style={s.bracketScore}>
                                {node.match?.score?.homeTeamScoreDisplay ?? '-'}
                              </Text>
                            </View>
                            <View style={s.bracketTeamRow}>
                              <Text
                                style={[
                                  s.bracketTeamName,
                                  node.winner?.id === node.team2?.id && s.bracketTeamWinner,
                                ]}
                              >
                                {node.team2?.name || 'TBD'}
                              </Text>
                              <Text style={s.bracketScore}>
                                {node.match?.score?.awayTeamScoreDisplay ?? '-'}
                              </Text>
                            </View>
                          </View>
                        ))}
                      </View>
                    ))}
                  </ScrollView>
                )}
              </View>
            )}

            {detailTab === 'Schedule' && (
              <View>
                {detailMatches.length === 0 ? (
                  <View style={s.listCard}>
                    <Text style={s.listCardSub}>No match fixtures published yet.</Text>
                  </View>
                ) : (
                  detailMatches.map((m) => {
                    const isMine = myTeams.some(
                      (t) => t.id === m.homeTeamId || t.id === m.awayTeamId,
                    );
                    const isDone = m.matchStatus === 'COMPLETED';
                    return (
                      <View key={m.id} style={s.listCard}>
                        <View style={s.listCardTop}>
                          <Text style={s.eyebrowMuted}>{m.matchStatus}</Text>
                          {m.winnerTeamId && (
                            <Text
                              style={{
                                fontSize: 11,
                                fontWeight: '800',
                                color: ORG_COLORS.oliveText,
                              }}
                            >
                              Winner:{' '}
                              {m.winnerTeamId === m.homeTeamId
                                ? m.homeTeam?.teamName
                                : m.awayTeam?.teamName}
                            </Text>
                          )}
                        </View>
                        <Text style={s.listCardTitle}>
                          {m.homeTeam?.teamName || 'Home'} vs {m.awayTeam?.teamName || 'Away'}
                        </Text>
                        <Text style={[s.listCardSub, { marginTop: 4 }]}>
                          {formatDate(m.scheduledStartTime)} ·{' '}
                          {m.score?.homeTeamScoreDisplay || '0'} –{' '}
                          {m.score?.awayTeamScoreDisplay || '0'}
                        </Text>
                        {isDone && isMine && (
                          <Pressable
                            style={[s.outlineBtnSelf, { marginTop: 10 }]}
                            onPress={() => {
                              setVerifyMatch(m);
                              setSubView('VERIFY_MATCH');
                            }}
                          >
                            <Text style={s.outlineBtnText}>Confirm / Review result</Text>
                          </Pressable>
                        )}
                      </View>
                    );
                  })
                )}
              </View>
            )}
          </ScrollView>
        ) : subView === 'REGISTER_FLOW' && regFlowTournament ? (
          <TournamentRegistrationFlowView
            tournament={regFlowTournament}
            teams={myTeams}
            initialStep={regFlowInitialStep}
            initialTeamId={regFlowTeamId}
            accessToken={accessToken}
            onBack={() => setSubView('TOURNAMENT_DETAIL')}
            onViewRegistrations={() => {
              setSubView('MY_REGISTRATIONS');
              void loadAll();
            }}
            onCompleted={() => {
              void loadAll();
              onDataChanged?.();
            }}
          />
        ) : subView === 'MY_REGISTRATIONS' ? (
          <MyRegistrationsView
            registrations={myRegistrations}
            loading={loading}
            onBack={() => setSubView(null)}
            onCompletePayment={(reg) => {
              if (!reg.tournament) return;
              setRegFlowTournament(reg.tournament);
              setRegFlowInitialStep('PAYMENT');
              setRegFlowTeamId(reg.teamId);
              setSubView('REGISTER_FLOW');
            }}
            onOpenTournament={(t) => void openTournamentDetail(t)}
          />
        ) : subView === 'VERIFY_MATCH' && verifyMatch ? (
          <MatchVerificationView
            match={verifyMatch}
            accessToken={accessToken}
            onBack={() => setSubView(null)}
            onVerified={(updated) => {
              setVerifyMatch(updated);
              void loadAll();
              onDataChanged?.();
            }}
          />
        ) : subView === 'NOTIFICATIONS' ? (
          <NotificationsView
            notifications={notifications}
            setNotifications={setNotifications}
            onMarkAll={onMarkAllRead}
            accessToken={accessToken}
            onBack={() => setSubView(null)}
          />
        ) : subView === 'SWITCH_WORKSPACE' ? (
          <SwitchWorkspaceView
            roles={roles}
            activeWorkspace={workspace}
            applications={applications}
            userEmail={userEmail}
            onSelectWorkspace={(w) => {
              setSubView(null);
              onSwitchWorkspace(w);
            }}
            onApplyRole={(role) => {
              setSubView(null);
              onOpenApplyModal(role);
            }}
            onBack={() => setSubView(null)}
          />
        ) : tab === 'Home' ? (
          /* ── 01 / Manager Home ───────────────────────────────────────── */
          <ScrollView
            style={s.scroll}
            contentContainerStyle={s.scrollContent}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            showsVerticalScrollIndicator={false}
          >
            <Text style={s.pageTitle}>Lead your squad.</Text>
            <Text style={s.pageSubtitle}>Team Manager workspace</Text>

            <View style={s.heroCard}>
              <Text style={s.heroEyebrow}>YOUR TEAM</Text>
              <Text style={s.heroHeading}>
                {activeTeam ? activeTeam.teamName.toUpperCase() : 'CREATE YOUR SQUAD'}
              </Text>
              <Text style={s.heroDesc}>
                {activeTeam
                  ? `${activeTeam.sportType.charAt(0) + activeTeam.sportType.slice(1).toLowerCase()} · ${
                      activeTeam.primaryLocationCity || userCity || 'Sri Lanka'
                    } · ${activeTeam.members?.length ?? activeTeam.playersCount ?? 0} players`
                  : 'Create your official team roster to join SportLK tournaments.'}
              </Text>
              <Pressable
                style={s.heroLimeBtn}
                onPress={() => {
                  if (activeTeam) {
                    setTab('MyTeam');
                  } else {
                    setTeamEditorMode('create');
                    setTeamEditorOpen(true);
                  }
                }}
              >
                <Text style={s.heroLimeBtnText}>
                  {activeTeam ? 'Manage team' : 'Create team'}
                </Text>
              </Pressable>
            </View>

            {/* 3 KPIs (Challenges completely removed) */}
            <View style={s.kpiRow}>
              <View style={s.kpiBox}>
                <Text style={s.kpiVal}>{totalPendingJoinRequests}</Text>
                <Text style={s.kpiLbl}>Join requests</Text>
              </View>
              <View style={s.kpiBox}>
                <Text style={s.kpiVal}>{myRegistrations.length}</Text>
                <Text style={s.kpiLbl}>Team entries</Text>
              </View>
              <View style={s.kpiBox}>
                <Text style={s.kpiVal}>{teamMatches.length}</Text>
                <Text style={s.kpiLbl}>Matches</Text>
              </View>
            </View>

            <Text style={s.sectionHeading}>Needs your attention</Text>
            <View style={s.actionListCard}>
              <Pressable
                style={s.quickActionRow}
                onPress={() => {
                  if (activeTeam) {
                    setSubView('SQUAD');
                  } else {
                    setTeamEditorMode('create');
                    setTeamEditorOpen(true);
                  }
                }}
              >
                <View style={s.softIconCircle}>
                  <UsersIcon size={17} color={ORG_COLORS.ink} />
                </View>
                <View style={s.quickActionCopy}>
                  <Text style={s.quickActionTitle}>Player join requests</Text>
                  <Text style={s.quickActionSub}>
                    {totalPendingJoinRequests > 0
                      ? `${totalPendingJoinRequests} request${totalPendingJoinRequests === 1 ? '' : 's'} waiting for review`
                      : 'Review your squad applications'}
                  </Text>
                </View>
                <ChevronRightIcon size={15} color={ORG_COLORS.mutedLight} />
              </Pressable>

              <Pressable
                style={s.quickActionRow}
                onPress={() => {
                  if (pendingVerificationMatch) {
                    setVerifyMatch(pendingVerificationMatch);
                    setSubView('VERIFY_MATCH');
                  } else {
                    setSubView('MY_REGISTRATIONS');
                  }
                }}
              >
                <View style={s.softIconCircle}>
                  <ShieldCheckIcon size={17} color={ORG_COLORS.ink} />
                </View>
                <View style={s.quickActionCopy}>
                  <Text style={s.quickActionTitle}>
                    {pendingVerificationMatch
                      ? 'Confirm match result'
                      : 'Your tournament entries'}
                  </Text>
                  <Text style={s.quickActionSub}>
                    {pendingVerificationMatch
                      ? `${pendingVerificationMatch.homeTeam?.teamName || 'Home'} ${
                          pendingVerificationMatch.score?.homeTeamScoreDisplay || '0'
                        } – ${
                          pendingVerificationMatch.score?.awayTeamScoreDisplay || '0'
                        } ${pendingVerificationMatch.awayTeam?.teamName || 'Away'}`
                      : `${myRegistrations.length} tournament registration(s)`}
                  </Text>
                </View>
                <ChevronRightIcon size={15} color={ORG_COLORS.mutedLight} />
              </Pressable>
            </View>

            <Text style={s.sectionHeading}>Next tournament</Text>
            {nextFeaturedTournament ? (
              renderTournamentBannerCard(nextFeaturedTournament, 0)
            ) : (
              <View style={s.listCard}>
                <Text style={s.listCardSub}>
                  No tournaments open yet. Check back soon in the Tournaments tab.
                </Text>
              </View>
            )}

            <Pressable
              style={[s.outlineBtnSelf, { marginTop: 4 }]}
              onPress={() => {
                setTeamEditorMode('create');
                setTeamEditorOpen(true);
              }}
            >
              <Text style={s.outlineBtnText}>Create another team</Text>
            </Pressable>
          </ScrollView>
        ) : tab === 'MyTeam' ? (
          /* ── 02 / My Team ────────────────────────────────────────────── */
          <ScrollView
            style={s.scroll}
            contentContainerStyle={s.scrollContent}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            showsVerticalScrollIndicator={false}
          >
            {myTeams.length > 1 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={s.selectorScroll}
                contentContainerStyle={s.selectorTrack}
              >
                {myTeams.map((t) => {
                  const chosen = t.id === activeTeam?.id;
                  return (
                    <Pressable
                      key={t.id}
                      style={[s.selectorChip, chosen && s.selectorChipActive]}
                      onPress={() => setActiveTeamId(t.id)}
                    >
                      <Text
                        style={[
                          s.selectorChipText,
                          chosen && s.selectorChipTextActive,
                        ]}
                      >
                        {t.teamName}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}

            {!activeTeam ? (
              <View style={[s.listCard, { alignItems: 'center', paddingVertical: 28 }]}>
                <UsersIcon size={30} color={ORG_COLORS.muted} />
                <Text style={[s.listCardTitle, { marginTop: 10 }]}>No teams managed yet</Text>
                <Text style={[s.listCardSub, { textAlign: 'center', marginVertical: 8 }]}>
                  Create your first squad to invite players and enter tournaments.
                </Text>
                <Pressable
                  style={[s.navyPrimaryBtn, { marginTop: 6 }]}
                  onPress={() => {
                    setTeamEditorMode('create');
                    setTeamEditorOpen(true);
                  }}
                >
                  <Text style={s.navyPrimaryText}>Create team</Text>
                </Pressable>
              </View>
            ) : (
              <>
                <View style={{ alignItems: 'center', marginBottom: 18 }}>
                  <View
                    style={[
                      s.monogramPill,
                      { width: 64, height: 64, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
                    ]}
                  >
                    <Text style={[s.monogramText, { fontSize: 20 }]}>
                      {getInitials(activeTeam.teamName, 'TM')}
                    </Text>
                  </View>
                  <Text style={s.pageTitle}>{activeTeam.teamName}</Text>
                  <Text style={[s.listCardSub, { marginTop: 4 }]}>
                    {activeTeam.sportType.charAt(0) + activeTeam.sportType.slice(1).toLowerCase()} ·{' '}
                    {activeTeam.primaryLocationCity || 'Sri Lanka'}
                  </Text>
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: ORG_COLORS.oliveText,
                      marginTop: 6,
                    }}
                  >
                    Active team
                  </Text>
                </View>

                <View style={s.kpiRow}>
                  <View style={s.kpiBox}>
                    <Text style={s.kpiVal}>
                      {activeTeam.members?.length ?? activeTeam.playersCount ?? 0}
                    </Text>
                    <Text style={s.kpiLbl}>Players</Text>
                  </View>
                  <View style={s.kpiBox}>
                    <Text style={s.kpiVal}>{teamMatches.length}</Text>
                    <Text style={s.kpiLbl}>Matches</Text>
                  </View>
                  <View style={s.kpiBox}>
                    <Text style={s.kpiVal}>{teamWinsCount}</Text>
                    <Text style={s.kpiLbl}>Wins</Text>
                  </View>
                </View>

                {Boolean(activeTeam.teamBio) && (
                  <Text style={[s.listCardSub, { marginBottom: 16, lineHeight: 20 }]}>
                    {activeTeam.teamBio}
                  </Text>
                )}

                <View style={{ flexDirection: 'row', gap: 10, marginBottom: 22 }}>
                  <Pressable
                    style={[s.navyPrimaryBtn, { flex: 1 }]}
                    onPress={() => setSubView('SQUAD')}
                  >
                    <Text style={s.navyPrimaryText}>Manage squad</Text>
                  </Pressable>
                  <Pressable
                    style={[s.outlineBtn, { paddingHorizontal: 20 }]}
                    onPress={() => {
                      setTeamEditorMode('edit');
                      setTeamEditorOpen(true);
                    }}
                  >
                    <Text style={s.outlineBtnText}>Edit team</Text>
                  </Pressable>
                </View>

                <Text style={s.sectionHeading}>Next match</Text>
                {nextOrFeaturedMatch ? (
                  <Pressable
                    style={s.listCard}
                    onPress={() => {
                      if (nextOrFeaturedMatch.matchStatus === 'COMPLETED') {
                        setVerifyMatch(nextOrFeaturedMatch);
                        setSubView('VERIFY_MATCH');
                      }
                    }}
                  >
                    <View style={s.listCardTop}>
                      <Text style={s.listCardSub}>
                        {nextOrFeaturedMatch.tournament?.tournamentName || 'Tournament Fixture'}
                      </Text>
                      <View style={s.liveTagPill}>
                        <Text style={s.liveTagText}>{nextOrFeaturedMatch.matchStatus}</Text>
                      </View>
                    </View>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-around',
                        paddingVertical: 14,
                      }}
                    >
                      <View style={{ alignItems: 'center', flex: 1 }}>
                        <View style={s.monogramPill}>
                          <Text style={s.monogramText}>
                            {getInitials(nextOrFeaturedMatch.homeTeam?.teamName, 'HM')}
                          </Text>
                        </View>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: ORG_COLORS.ink }} numberOfLines={1}>
                          {nextOrFeaturedMatch.homeTeam?.teamName || 'Home'}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'center', paddingHorizontal: 8 }}>
                        <Text style={{ fontSize: 22, fontWeight: '900', color: ORG_COLORS.ink }}>
                          {nextOrFeaturedMatch.score?.homeTeamScoreDisplay || '0'} :{' '}
                          {nextOrFeaturedMatch.score?.awayTeamScoreDisplay || '0'}
                        </Text>
                        <Text style={s.listCardSub}>
                          {nextOrFeaturedMatch.score?.detailedScorecardJson?.currentInningsOrHalf ||
                            formatDate(nextOrFeaturedMatch.scheduledStartTime)}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'center', flex: 1 }}>
                        <View style={[s.monogramPill, s.monogramPillAlt]}>
                          <Text style={s.monogramText}>
                            {getInitials(nextOrFeaturedMatch.awayTeam?.teamName, 'AW')}
                          </Text>
                        </View>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: ORG_COLORS.ink }} numberOfLines={1}>
                          {nextOrFeaturedMatch.awayTeam?.teamName || 'Away'}
                        </Text>
                      </View>
                    </View>
                    <Text style={s.listCardSub}>
                      {nextOrFeaturedMatch.sportType} ·{' '}
                      {nextOrFeaturedMatch.venue?.venueName || 'Verified Ground'}
                    </Text>
                  </Pressable>
                ) : (
                  <View style={[s.listCard, { marginBottom: 18 }]}>
                    <Text style={s.listCardSub}>
                      No scheduled matches yet. Enter a tournament to view upcoming fixtures.
                    </Text>
                  </View>
                )}

                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginTop: 6,
                    marginBottom: 8,
                  }}
                >
                  <Text style={[s.sectionHeading, { marginBottom: 0 }]}>Squad</Text>
                  <Pressable onPress={() => setSubView('MY_REGISTRATIONS')}>
                    <Text style={s.detailsLinkText}>My entries →</Text>
                  </Pressable>
                </View>

                {(activeTeam.members || []).map((m) => (
                  <View key={m.id} style={s.quickActionRow}>
                    <View style={s.softIconCircleSlate}>
                      <Text style={{ fontSize: 12, fontWeight: '800', color: ORG_COLORS.ink }}>
                        {getInitials(m.user?.displayName, 'PL')}
                      </Text>
                    </View>
                    <View style={s.quickActionCopy}>
                      <Text style={s.quickActionTitle}>
                        {m.user?.displayName || 'Squad Player'}
                      </Text>
                      <Text style={s.quickActionSub}>
                        {String(m.userId) === String(userId)
                          ? 'Team Manager'
                          : m.memberRole}
                      </Text>
                    </View>
                    <View style={s.activeBadgePill}>
                      <Text style={s.activeBadgeText}>Active</Text>
                    </View>
                  </View>
                ))}
              </>
            )}
          </ScrollView>
        ) : tab === 'Tournaments' ? (
          /* ── 05 / Tournaments Discovery & Entries ────────────────────── */
          <ScrollView
            style={s.scroll}
            contentContainerStyle={s.scrollContent}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            showsVerticalScrollIndicator={false}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text style={s.pageTitle}>Find your next win.</Text>
                <Text style={[s.pageSubtitle, { marginBottom: 12 }]}>
                  Tournaments around Sri Lanka.
                </Text>
              </View>
              <Pressable
                style={s.outlineBtnSelf}
                onPress={() => setSubView('MY_REGISTRATIONS')}
              >
                <Text style={s.outlineBtnText}>My entries ({myRegistrations.length})</Text>
              </Pressable>
            </View>

            <View
              style={[
                s.inputBox,
                { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
              ]}
            >
              <SearchIcon size={15} color={ORG_COLORS.mutedLight} />
              <TextInput
                style={{ flex: 1, fontSize: 13, color: ORG_COLORS.ink }}
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search tournaments..."
                placeholderTextColor={ORG_COLORS.mutedLight}
              />
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={s.selectorScroll}
              contentContainerStyle={s.selectorTrack}
            >
              {['All sports', 'Futsal', 'Cricket', 'Football', 'Badminton'].map((sp) => {
                const chosen = sportFilter === sp;
                return (
                  <Pressable
                    key={sp}
                    style={[s.selectorChip, chosen && s.selectorChipActive]}
                    onPress={() => setSportFilter(sp)}
                  >
                    <Text
                      style={[s.selectorChipText, chosen && s.selectorChipTextActive]}
                    >
                      {sp}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {loading ? (
              <ActivityIndicator size="small" color={ORG_COLORS.navy} style={{ marginVertical: 20 }} />
            ) : filteredTournaments.length === 0 ? (
              <View style={s.listCard}>
                <Text style={s.listCardTitle}>No tournaments found</Text>
                <Text style={s.listCardSub}>
                  Try clearing your search or selecting another sport filter.
                </Text>
              </View>
            ) : (
              filteredTournaments.map((t, i) => renderTournamentBannerCard(t, i))
            )}
          </ScrollView>
        ) : (
          /* ── 13 / Settings ───────────────────────────────────────────── */
          <SettingsView
            workspaceSubtitle="Team Manager workspace active"
            onEditProfile={onOpenEditProfile}
            onSwitchWorkspace={() => setSubView('SWITCH_WORKSPACE')}
            onApplyWorkspace={() => onOpenApplyModal()}
            onSignOut={signOut}
          />
        )}

        {/* ── Bottom Nav (4 Tabs — Challenges Removed) ─────────────────── */}
        <View style={s.bottomNav}>
          <Pressable style={s.tabButton} onPress={() => switchMainTab('Home')}>
            <HomeIcon
              color={!subView && tab === 'Home' ? ORG_COLORS.ink : ORG_COLORS.mutedLight}
              size={22}
            />
            <Text style={[s.tabLabel, !subView && tab === 'Home' && s.tabLabelActive]}>
              Home
            </Text>
          </Pressable>

          <Pressable style={s.tabButton} onPress={() => switchMainTab('MyTeam')}>
            <UsersIcon
              size={21}
              color={!subView && tab === 'MyTeam' ? ORG_COLORS.ink : ORG_COLORS.mutedLight}
            />
            <Text style={[s.tabLabel, !subView && tab === 'MyTeam' && s.tabLabelActive]}>
              My team
            </Text>
          </Pressable>

          <Pressable style={s.tabButton} onPress={() => switchMainTab('Tournaments')}>
            <TrophyIcon
              size={21}
              color={
                !subView && tab === 'Tournaments' ? ORG_COLORS.ink : ORG_COLORS.mutedLight
              }
            />
            <Text
              style={[
                s.tabLabel,
                !subView && tab === 'Tournaments' && s.tabLabelActive,
              ]}
            >
              Tournaments
            </Text>
          </Pressable>

          <Pressable style={s.tabButton} onPress={() => switchMainTab('Settings')}>
            <UserIcon
              size={21}
              color={!subView && tab === 'Settings' ? ORG_COLORS.ink : ORG_COLORS.mutedLight}
            />
            <Text
              style={[s.tabLabel, !subView && tab === 'Settings' && s.tabLabelActive]}
            >
              Settings
            </Text>
          </Pressable>
        </View>
      </View>

      <TeamEditorModal
        visible={teamEditorOpen}
        mode={teamEditorMode}
        team={activeTeam}
        userId={userId}
        defaultCity={userCity}
        accessToken={accessToken}
        onClose={() => setTeamEditorOpen(false)}
        onSaved={(saved) => {
          setActiveTeamId(saved.id);
          void loadAll();
          onDataChanged?.();
        }}
      />
    </SafeAreaView>
  );
}
