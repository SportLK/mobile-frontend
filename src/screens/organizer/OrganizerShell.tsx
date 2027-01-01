import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { matchService } from '../../services/matchService';
import { socketService } from '../../services/socketService';
import { errorMessage } from '../../api';
import LoadErrorBar from '../../components/LoadErrorBar';
import { isToday, parseDateTimeInput, toDateTimeInput } from '../../utils/dates';
import { tournamentService } from '../../services/tournamentService';
import { Notification, RoleApplication, Workspace } from '../../types';
import { Match, TimelineEvent } from '../../types/match.types';
import { Tournament, TournamentRegistration, TournamentStatus } from '../../types/tournament.types';
import TournamentDetailScreen from '../tournaments/TournamentDetailScreen';
import {
  BellIcon,
  CalendarIcon,
  ChevronRightIcon,
  CloseIcon,
  GridIcon,
  MinusIcon,
  PlayIcon,
  PlusIcon,
  ScoreboardIcon,
  TrophyIcon,
  UserIcon,
  UsersIcon,
} from '../../components/AppIcons';
import { HomeIcon } from '../../components/NavIcons';
import { useOrgStyles } from './organizerStyles';
import {
  BracketView,
  TournamentFormView,
  NotificationsView,
  ParticipatingTeamsView,
  SettingsView,
  SwitchWorkspaceView,
} from './OrganizerSubScreens';
import { ThemeColors } from '../../theme/palette';
import { ThemedStatusBar, useColors } from '../../theme/theme';

const LOGO_IMAGE = require('../../../assets/logo.jpeg');

type OrgTab = 'Home' | 'Tournaments' | 'Schedule' | 'Scores' | 'Settings';
type OrgSubView =
  | null
  | 'CREATE_TOURNAMENT'
  | 'TEAMS'
  | 'BRACKET'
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
  onMatchesChanged?: () => void;
}

function formatShortDate(iso?: string): string {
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

function formatSportLabel(sport?: string): string {
  if (!sport) return 'Sport';
  return sport.charAt(0).toUpperCase() + sport.slice(1).toLowerCase();
}

function getStatusPillMeta(colors: ThemeColors, status: TournamentStatus) {
  switch (status) {
    case 'OPEN_FOR_REGISTRATION':
      return { label: 'Open', bg: colors.oliveSoft, color: colors.olive };
    case 'ONGOING':
      return { label: 'Ongoing', bg: colors.infoSoft, color: colors.info };
    case 'COMPLETED':
      return { label: 'Completed', bg: colors.subtle, color: colors.textSoft };
    case 'CANCELLED':
      return { label: 'Suspended', bg: colors.dangerSoft, color: colors.danger };
    case 'REGISTRATION_CLOSED':
      return { label: 'Closed', bg: colors.warningSoft, color: colors.warning };
    default:
      return { label: 'Draft', bg: colors.subtle, color: colors.muted };
  }
}

function incrementScoreStr(current: string, delta: number, isCricket: boolean): string {
  if (isCricket) {
    const clean = current.trim() || '0/0';
    const [rPart, wPart] = clean.split('/');
    const runs = parseInt(rPart || '0', 10);
    const wickets = parseInt(wPart || '0', 10);
    const nextRuns = Math.max(0, (Number.isFinite(runs) ? runs : 0) + delta);
    const nextWickets = Number.isFinite(wickets) ? wickets : 0;
    return `${nextRuns}/${nextWickets}`;
  }
  const val = parseInt(current.trim(), 10);
  const safe = Number.isFinite(val) ? val : 0;
  return String(Math.max(0, safe + delta));
}

function addCricketWicket(current: string): string {
  const clean = current.trim() || '0/0';
  const [rPart, wPart] = clean.split('/');
  const runs = parseInt(rPart || '0', 10);
  const wickets = parseInt(wPart || '0', 10);
  const nextRuns = Number.isFinite(runs) ? runs : 0;
  const nextWickets = Math.min(10, (Number.isFinite(wickets) ? wickets : 0) + 1);
  return `${nextRuns}/${nextWickets}`;
}

export default function OrganizerShell({
  notifications,
  setNotifications,
  onMarkAllRead,
  applications,
  onSwitchWorkspace,
  onOpenApplyModal,
  onOpenEditProfile,
  onMatchesChanged,
}: Props) {
  const s = useOrgStyles();
  const colors = useColors();
  const { accessToken, userEmail, userCity, roles, workspace, signOut } = useAuth();

  const [tab, setTab] = useState<OrgTab>('Home');
  const [subView, setSubView] = useState<OrgSubView>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [matchesByTournament, setMatchesByTournament] = useState<Record<string, Match[]>>({});
  const [activeTournamentId, setActiveTournamentId] = useState<string>('');
  const [selectedMatchId, setSelectedMatchId] = useState<string>('');
  const [detailTournament, setDetailTournament] = useState<Tournament | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [homeToast, setHomeToast] = useState<{ text: string; isError?: boolean } | null>(null);

  // Schedule a Match Modal
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [scheduleTeams, setScheduleTeams] = useState<TournamentRegistration[]>([]);
  const [newHomeId, setNewHomeId] = useState('');
  const [newAwayId, setNewAwayId] = useState('');
  const [newDateStr, setNewDateStr] = useState(() => {
    return toDateTimeInput(new Date(Date.now() + 3600000));
  });
  const [schedulingMatch, setSchedulingMatch] = useState(false);
  const [scheduleError, setScheduleError] = useState<string | null>(null);

  // Live Score Control (Screen 07)
  const [homeScoreDraft, setHomeScoreDraft] = useState('0');
  const [awayScoreDraft, setAwayScoreDraft] = useState('0');
  const [clockDraft, setClockDraft] = useState("00'");
  const [periodDraft, setPeriodDraft] = useState('First half');
  const [statusNoteDraft, setStatusNoteDraft] = useState('');
  const [showWinnerPicker, setShowWinnerPicker] = useState(false);
  const [winnerDraftId, setWinnerDraftId] = useState('');
  const [savingScore, setSavingScore] = useState(false);
  const [scoreNotice, setScoreNotice] = useState<{ text: string; isError?: boolean } | null>(null);
  const [startingMatchId, setStartingMatchId] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    try {
      const ws = await tournamentService.getOrganizerWorkspace(accessToken);
      const list = Array.isArray(ws?.tournaments) ? ws.tournaments : [];
      setTournaments(list);
      setActiveTournamentId((prev) =>
        prev && list.some((t) => t.id === prev) ? prev : list[0]?.id || '',
      );

      const matchPairs = await Promise.all(
        list.map(async (t) => {
          const ms = await tournamentService.getTournamentSchedules(t.id).catch(() => []);
          return [t.id, Array.isArray(ms) ? ms : []] as const;
        }),
      );
      const nextMap: Record<string, Match[]> = {};
      for (const [tid, ms] of matchPairs) {
        nextMap[tid] = ms;
      }
      setMatchesByTournament(nextMap);
      setLoadError(null);
    } catch (error) {
      // Keep what is already on screen.
      setLoadError(errorMessage(error, 'Could not load your workspace.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  // Listen to WebSocket live score & status changes
  useEffect(() => {
    const stops = [
      socketService.onScoreUpdated((payload) => {
        if (!payload?.matchId || !payload.score) return;
        setMatchesByTournament((prev) => {
          const updated: Record<string, Match[]> = {};
          for (const [tid, list] of Object.entries(prev)) {
            updated[tid] = list.map((m) =>
              m.id === payload.matchId ? { ...m, score: { ...m.score, ...payload.score } } : m,
            );
          }
          return updated;
        });
      }),
      socketService.onStatusChanged(() => {
        void loadWorkspace();
      }),
    ];
    return () => stops.forEach((stop) => stop());
  }, [loadWorkspace]);

  const allMatches = useMemo(() => {
    const flattened = Object.values(matchesByTournament).flat();
    const order: Record<string, number> = { LIVE: 0, SCHEDULED: 1, COMPLETED: 2 };
    return flattened.sort((a, b) => (order[a.matchStatus] ?? 9) - (order[b.matchStatus] ?? 9));
  }, [matchesByTournament]);

  const activeTournament = useMemo(
    () => tournaments.find((t) => t.id === activeTournamentId) || tournaments[0] || null,
    [tournaments, activeTournamentId],
  );

  const selectedScoreMatch = useMemo(() => {
    if (selectedMatchId) {
      const found = allMatches.find((m) => m.id === selectedMatchId);
      if (found) return found;
    }
    return allMatches[0] || null;
  }, [allMatches, selectedMatchId]);

  // Fill the scoreboard inputs when another match is opened. Live updates of the
  // same match must not overwrite what the organizer is typing.
  useEffect(() => {
    if (!selectedScoreMatch) return;
    const isCricket = selectedScoreMatch.sportType === 'CRICKET';
    const detailed = selectedScoreMatch.score?.detailedScorecardJson || {};
    setHomeScoreDraft(
      selectedScoreMatch.score?.homeTeamScoreDisplay || (isCricket ? '0/0' : '0'),
    );
    setAwayScoreDraft(
      selectedScoreMatch.score?.awayTeamScoreDisplay || (isCricket ? '0/0' : '0'),
    );
    setClockDraft(isCricket ? detailed.overs || '0.0' : detailed.clock || "0'");
    setPeriodDraft(
      detailed.currentInningsOrHalf || (isCricket ? '1st Innings' : 'First half'),
    );
    setStatusNoteDraft(detailed.currentStatus || '');
    setWinnerDraftId(selectedScoreMatch.winnerTeamId || '');
    setShowWinnerPicker(false);
    setScoreNotice(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedScoreMatch?.id]);

  const onRefresh = () => {
    setRefreshing(true);
    void loadWorkspace();
  };

  // Aggregated real KPI metrics
  const totalTeamsCount = useMemo(
    () =>
      tournaments.reduce((sum, t) => {
        const count =
          t.confirmedTeamsCount ??
          t.registrations?.filter((r) => r.registrationStatus === 'CONFIRMED').length ??
          0;
        return sum + count;
      }, 0),
    [tournaments],
  );

  const pendingRegistrationsCount = useMemo(
    () =>
      tournaments.reduce(
        (sum, t) =>
          sum +
          (t.registrations?.filter((r) => r.registrationStatus === 'PAYMENT_PENDING')
            .length ?? 0),
        0,
      ),
    [tournaments],
  );

  const firstTournamentWithPending = useMemo(
    () =>
      tournaments.find((t) =>
        t.registrations?.some((r) => r.registrationStatus === 'PAYMENT_PENDING'),
      ) || tournaments[0] || null,
    [tournaments],
  );

  const liveOrFirstMatch = allMatches[0] || null;
  const matchesTodayCount = useMemo(() => {
    return allMatches.filter((m) => isToday(m.scheduledStartTime) || m.matchStatus === 'LIVE').length;
  }, [allMatches]);

  const unreadCount = notifications.filter((n) => n.unread).length;

  const handleTournamentStatusChange = async (
    tournament: Tournament,
    nextStatus: TournamentStatus,
  ) => {
    if (!accessToken) return;
    setUpdatingStatusId(tournament.id);
    setHomeToast(null);
    try {
      await tournamentService.updateTournament(accessToken, tournament.id, {
        tournamentStatus: nextStatus,
      });
      await loadWorkspace();
      onMatchesChanged?.();
      setHomeToast({
        text:
          nextStatus === 'ONGOING'
            ? `"${tournament.tournamentName}" started and fixtures are ready.`
            : `"${tournament.tournamentName}" marked as completed.`,
      });
    } catch (err: any) {
      setHomeToast({
        text: err?.message || 'Could not update tournament status.',
        isError: true,
      });
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleStartMatch = async (match: Match) => {
    if (!accessToken) return;
    setStartingMatchId(match.id);
    setHomeToast(null);
    try {
      await matchService.updateMatchStatus(accessToken, match.id, { matchStatus: 'LIVE' });
      await loadWorkspace();
      onMatchesChanged?.();
      setSelectedMatchId(match.id);
      setSubView(null);
      setTab('Scores');
    } catch (err: any) {
      setHomeToast({ text: err?.message || 'Could not start match.', isError: true });
    } finally {
      setStartingMatchId(null);
    }
  };

  const handleScheduleNewMatch = async () => {
    if (!accessToken || !activeTournament) return;
    if (!newHomeId || !newAwayId || newHomeId === newAwayId) {
      setScheduleError('Select two different confirmed teams.');
      return;
    }
    const startsAt = parseDateTimeInput(newDateStr);
    if (!startsAt) {
      setScheduleError('Enter the start time as YYYY-MM-DD HH:MM.');
      return;
    }
    setSchedulingMatch(true);
    setScheduleError(null);
    try {
      await matchService.createMatch(accessToken, {
        tournamentId: activeTournament.id,
        homeTeamId: newHomeId,
        awayTeamId: newAwayId,
        venueId: activeTournament.venueId || undefined,
        sportType: activeTournament.sportType,
        scheduledStartTime: startsAt.toISOString(),
      });
      setScheduleModalOpen(false);
      await loadWorkspace();
      onMatchesChanged?.();
    } catch (err: any) {
      setScheduleError(err?.message || 'Could not schedule match.');
    } finally {
      setSchedulingMatch(false);
    }
  };

  const handlePublishScore = async () => {
    if (!accessToken || !selectedScoreMatch) return;
    const isCricket = selectedScoreMatch.sportType === 'CRICKET';
    setSavingScore(true);
    setScoreNotice(null);
    try {
      const existingDetailed = selectedScoreMatch.score?.detailedScorecardJson || {};
      const nextEvent: TimelineEvent = {
        id: `ev-${Date.now()}`,
        ballOrMinute: clockDraft || (isCricket ? '0.0' : 'Live'),
        type: isCricket ? 'RUN' : selectedScoreMatch.sportType === 'FUTSAL' ? 'GOAL' : 'POINT',
        badgeText: `${homeScoreDraft}:${awayScoreDraft}`,
        description:
          statusNoteDraft.trim() ||
          `${selectedScoreMatch.homeTeam?.teamName || 'Home'} ${homeScoreDraft} - ${awayScoreDraft} ${selectedScoreMatch.awayTeam?.teamName || 'Away'}`,
        at: new Date().toISOString(),
        timeAgo: 'Just now',
      };
      await matchService.updateScore(
        selectedScoreMatch.id,
        {
          homeTeamScoreDisplay: homeScoreDraft.trim() || '0',
          awayTeamScoreDisplay: awayScoreDraft.trim() || '0',
          detailedScorecardJson: {
            ...existingDetailed,
            overs: isCricket ? clockDraft.trim() : undefined,
            clock: !isCricket ? clockDraft.trim() : undefined,
            currentInningsOrHalf: periodDraft.trim() || undefined,
            currentStatus:
              statusNoteDraft.trim() ||
              `${selectedScoreMatch.homeTeam?.teamName || 'Home'} ${homeScoreDraft} - ${awayScoreDraft} ${selectedScoreMatch.awayTeam?.teamName || 'Away'}`,
            timeline: [nextEvent, ...(existingDetailed.timeline || [])].slice(0, 25),
          },
        },
        accessToken,
      );
      await loadWorkspace();
      onMatchesChanged?.();
      setScoreNotice({ text: 'Live score update published.' });
    } catch (err: any) {
      setScoreNotice({ text: err?.message || 'Could not publish score.', isError: true });
    } finally {
      setSavingScore(false);
    }
  };

  const handleSubmitFinalResult = async () => {
    if (!accessToken || !selectedScoreMatch) return;
    const isCricket = selectedScoreMatch.sportType === 'CRICKET';
    setSavingScore(true);
    setScoreNotice(null);
    try {
      const existingDetailed = selectedScoreMatch.score?.detailedScorecardJson || {};
      const homeName = selectedScoreMatch.homeTeam?.teamName || 'Home';
      const awayName = selectedScoreMatch.awayTeam?.teamName || 'Away';
      const summary =
        statusNoteDraft.trim() ||
        (winnerDraftId === selectedScoreMatch.homeTeamId
          ? `${homeName} won (${homeScoreDraft} - ${awayScoreDraft})`
          : winnerDraftId === selectedScoreMatch.awayTeamId
          ? `${awayName} won (${awayScoreDraft} - ${homeScoreDraft})`
          : `Final score ${homeScoreDraft} - ${awayScoreDraft}`);

      await matchService.updateMatchStatus(accessToken, selectedScoreMatch.id, {
        matchStatus: 'COMPLETED',
        winnerTeamId: winnerDraftId || undefined,
        homeTeamScoreDisplay: homeScoreDraft.trim() || '0',
        awayTeamScoreDisplay: awayScoreDraft.trim() || '0',
        detailedScorecardJson: {
          ...existingDetailed,
          overs: isCricket ? clockDraft.trim() : undefined,
          clock: !isCricket ? clockDraft.trim() : undefined,
          currentInningsOrHalf: 'Full time',
          currentStatus: summary,
        },
      });
      setShowWinnerPicker(false);
      await loadWorkspace();
      onMatchesChanged?.();
      setScoreNotice({ text: 'Final match result published for players & spectators.' });
    } catch (err: any) {
      setScoreNotice({ text: err?.message || 'Could not submit final result.', isError: true });
    } finally {
      setSavingScore(false);
    }
  };

  // Shared card renderer matching Screen 01 & 02
  const renderTournamentCard = (t: Tournament, index: number) => {
    const isOlive = index % 2 === 0;
    const confirmed =
      t.confirmedTeamsCount ??
      t.registrations?.filter((r) => r.registrationStatus === 'CONFIRMED').length ??
      0;
    const minReq = Math.max(2, t.minParticipatingTeams || 2);
    const maxTeams = t.maxParticipatingTeams || 16;
    const fee = Number(t.registrationFee || 0);
    const statusMeta = getStatusPillMeta(colors, t.tournamentStatus);
    const canStart =
      (t.tournamentStatus === 'DRAFT' ||
        t.tournamentStatus === 'OPEN_FOR_REGISTRATION' ||
        t.tournamentStatus === 'REGISTRATION_CLOSED') &&
      confirmed >= minReq;

    return (
      <View key={t.id} style={s.tourneyCard}>
        <Pressable
          onPress={() => setDetailTournament(t)}
          style={[
            s.tourneyBanner,
            isOlive ? s.tourneyBannerOlive : s.tourneyBannerSlate,
            Boolean(t.bannerImageUrl) && s.tourneyBannerPhoto,
          ]}
        >
          {t.bannerImageUrl ? (
            <Image source={{ uri: t.bannerImageUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          ) : (
            <>
              <Text
                style={[
                  s.tourneyBannerTitle,
                  { color: isOlive ? colors.olive : colors.slate },
                ]}
                numberOfLines={3}
              >
                {t.tournamentName}
              </Text>
              <TrophyIcon
                size={28}
                color={isOlive ? colors.olive : colors.slate}
              />
            </>
          )}
        </Pressable>

        <View style={s.tourneyMetaTop}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={s.sportPill}>
              <Text style={s.sportPillText}>{formatSportLabel(t.sportType)}</Text>
            </View>
            <View style={[s.statusMiniPill, { backgroundColor: statusMeta.bg }]}>
              <Text style={[s.statusMiniText, { color: statusMeta.color }]}>
                {statusMeta.label}
              </Text>
            </View>
          </View>
          <Text style={s.dateLabel}>{formatShortDate(t.startDate)}</Text>
        </View>

        <Text style={s.tourneyTitle}>{t.tournamentName}</Text>

        <View style={s.tourneyFootRow}>
          <Text style={s.tourneySubMeta} numberOfLines={1}>
            {confirmed} / {maxTeams} teams ·{' '}
            {fee > 0 ? `LKR ${fee.toLocaleString()}` : 'Free entry'}
          </Text>
          <Pressable onPress={() => setDetailTournament(t)}>
            <Text style={s.detailsLinkText}>Details</Text>
          </Pressable>
        </View>

        <View style={s.tourneyQuickLinks}>
          <Pressable
            style={s.smallChipBtn}
            onPress={() => {
              setActiveTournamentId(t.id);
              setSubView('TEAMS');
            }}
          >
            <Text style={s.smallChipBtnText}>Teams ({confirmed})</Text>
          </Pressable>

          <Pressable
            style={s.smallChipBtn}
            onPress={() => {
              setActiveTournamentId(t.id);
              setSubView('BRACKET');
            }}
          >
            <Text style={s.smallChipBtnText}>Bracket</Text>
          </Pressable>

          {canStart && (
            <Pressable
              style={[s.smallChipBtn, s.smallChipBtnDark]}
              disabled={updatingStatusId === t.id}
              onPress={() => void handleTournamentStatusChange(t, 'ONGOING')}
            >
              <Text style={s.smallChipBtnLightText}>
                {updatingStatusId === t.id ? 'Starting...' : 'Start tournament'}
              </Text>
            </Pressable>
          )}

          {t.tournamentStatus === 'ONGOING' && (
            <Pressable
              style={[s.smallChipBtn, s.smallChipBtnDark]}
              disabled={updatingStatusId === t.id}
              onPress={() => void handleTournamentStatusChange(t, 'COMPLETED')}
            >
              <Text style={s.smallChipBtnLightText}>
                {updatingStatusId === t.id ? 'Finishing...' : 'Finish tournament'}
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    );
  };

  const switchMainTab = (next: OrgTab) => {
    setSubView(null);
    setTab(next);
  };

  // Active Schedule & Scores matches
  const scheduleMatches = activeTournament
    ? matchesByTournament[activeTournament.id] || []
    : allMatches;

  const openScheduleMatchModal = async () => {
    if (!activeTournament) return;
    setScheduleError(null);
    setScheduleModalOpen(true);
    let regs = activeTournament.registrations || [];
    if (regs.length === 0) {
      try {
        regs = await tournamentService.getTournamentRegistrations(activeTournament.id, accessToken);
      } catch (error) {
        setScheduleError(errorMessage(error, 'Could not load the registered teams.'));
      }
    }
    const confirmedRegs = regs.filter((r) => r.registrationStatus === 'CONFIRMED' && r.team);
    setScheduleTeams(confirmedRegs);
    setNewHomeId(confirmedRegs[0]?.teamId || '');
    setNewAwayId(confirmedRegs[1]?.teamId || '');
  };

  return (
    <SafeAreaView style={s.safe} edges={['top', 'bottom']}>
      <ThemedStatusBar />
      <View style={s.frame}>
        {/* ── Shared Header (Official Logo + Workspace Grid + Bell) ──────── */}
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
              <GridIcon size={17} color={colors.text} />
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
              <BellIcon size={17} color={colors.text} />
              {unreadCount > 0 && <View style={s.unreadBadgeDot} />}
            </Pressable>
          </View>
        </View>

        <LoadErrorBar message={loadError} onRetry={onRefresh} />

        {/* ── Screen Content ───────────────────────────────────────────── */}
        {subView === 'CREATE_TOURNAMENT' ? (
          <TournamentFormView
            accessToken={accessToken}
            defaultCity={userCity}
            onBack={() => setSubView(null)}
            onSaved={async (created) => {
              setSubView(null);
              setTab('Tournaments');
              await loadWorkspace();
              if (created?.id) setActiveTournamentId(created.id);
              onMatchesChanged?.();
            }}
          />
        ) : subView === 'TEAMS' && activeTournament ? (
          <ParticipatingTeamsView
            tournament={activeTournament}
            accessToken={accessToken}
            onBack={() => setSubView(null)}
            onOpenBrackets={() => setSubView('BRACKET')}
            onUpdated={() => void loadWorkspace()}
          />
        ) : subView === 'BRACKET' && activeTournament ? (
          <BracketView
            tournament={activeTournament}
            accessToken={accessToken}
            onBack={() => setSubView(null)}
            onManageSchedule={() => {
              setSubView(null);
              setTab('Schedule');
            }}
            onUpdated={() => {
              void loadWorkspace();
              onMatchesChanged?.();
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
          /* ── 01 / Organizer Home ─────────────────────────────────────── */
          <ScrollView
            style={s.scroll}
            contentContainerStyle={s.scrollContent}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            showsVerticalScrollIndicator={false}
          >
            <Text style={s.pageTitle}>Make great games happen.</Text>
            <Text style={s.pageSubtitle}>Tournament Organizer workspace</Text>

            {homeToast && (
              <View style={[s.feedbackBox, homeToast.isError && s.feedbackBoxErr]}>
                <Text style={[s.feedbackText, homeToast.isError && s.feedbackTextErr]}>
                  {homeToast.text}
                </Text>
              </View>
            )}

            <View style={s.heroCard}>
              <Text style={s.heroEyebrow}>TOURNAMENT CONTROL</Text>
              <Text style={s.heroHeading}>{'BIG MOMENTS.\nWELL ORGANIZED.'}</Text>
              <Text style={s.heroDesc}>Manage every round, right from your phone.</Text>
              <Pressable
                style={s.heroLimeBtn}
                onPress={() => setSubView('CREATE_TOURNAMENT')}
              >
                <Text style={s.heroLimeBtnText}>Create tournament</Text>
              </Pressable>
            </View>

            <View style={s.kpiRow}>
              <View style={s.kpiBox}>
                <Text style={s.kpiVal}>{tournaments.length}</Text>
                <Text style={s.kpiLbl}>Tournaments</Text>
              </View>
              <View style={s.kpiBox}>
                <Text style={s.kpiVal}>{totalTeamsCount}</Text>
                <Text style={s.kpiLbl}>Teams</Text>
              </View>
              <View style={s.kpiBox}>
                <Text style={s.kpiVal}>{matchesTodayCount}</Text>
                <Text style={s.kpiLbl}>Matches today</Text>
              </View>
            </View>

            <Text style={s.sectionHeading}>Quick actions</Text>
            <View style={s.actionListCard}>
              <Pressable
                style={s.quickActionRow}
                onPress={() => {
                  if (firstTournamentWithPending) {
                    setActiveTournamentId(firstTournamentWithPending.id);
                    setSubView('TEAMS');
                  } else {
                    setTab('Tournaments');
                  }
                }}
              >
                <View style={s.softIconCircle}>
                  <UsersIcon size={17} color={colors.text} />
                </View>
                <View style={s.quickActionCopy}>
                  <Text style={s.quickActionTitle}>Review registrations</Text>
                  <Text style={s.quickActionSub}>
                    {pendingRegistrationsCount > 0
                      ? `${pendingRegistrationsCount} team${pendingRegistrationsCount === 1 ? '' : 's'} waiting for your review`
                      : `${totalTeamsCount} confirmed teams across your events`}
                  </Text>
                </View>
                <ChevronRightIcon size={15} color={colors.faint} />
              </Pressable>

              <Pressable
                style={s.quickActionRow}
                onPress={() => {
                  if (liveOrFirstMatch) setSelectedMatchId(liveOrFirstMatch.id);
                  setTab('Scores');
                }}
              >
                <View style={s.softIconCircleSlate}>
                  <ScoreboardIcon size={17} color={colors.text} />
                </View>
                <View style={s.quickActionCopy}>
                  <Text style={s.quickActionTitle}>Update live scores</Text>
                  <Text style={s.quickActionSub}>
                    {liveOrFirstMatch
                      ? `${liveOrFirstMatch.homeTeam?.teamName || 'Home'} vs ${liveOrFirstMatch.awayTeam?.teamName || 'Away'}`
                      : 'Open live match scoreboard controls'}
                  </Text>
                </View>
                <ChevronRightIcon size={15} color={colors.faint} />
              </Pressable>

              <Pressable
                style={[s.quickActionRow, { borderBottomWidth: 0 }]}
                onPress={() => setTab('Schedule')}
              >
                <View style={s.softIconCircle}>
                  <CalendarIcon size={17} color={colors.text} />
                </View>
                <View style={s.quickActionCopy}>
                  <Text style={s.quickActionTitle}>Manage schedule</Text>
                  <Text style={s.quickActionSub}>Upcoming fixtures and venues</Text>
                </View>
                <ChevronRightIcon size={15} color={colors.faint} />
              </Pressable>
            </View>

            <Text style={s.sectionHeading}>Your tournaments</Text>
            {loading ? (
              <ActivityIndicator size="small" color={colors.strong} style={{ marginVertical: 20 }} />
            ) : tournaments.length === 0 ? (
              <View style={s.listCard}>
                <Text style={s.listCardTitle}>No tournaments yet</Text>
                <Text style={s.listCardSub}>
                  Tap Create tournament above to host your first competition.
                </Text>
              </View>
            ) : (
              tournaments.map((t, idx) => renderTournamentCard(t, idx))
            )}
          </ScrollView>
        ) : tab === 'Tournaments' ? (
          /* ── 02 / My Tournaments ─────────────────────────────────────── */
          <ScrollView
            style={s.scroll}
            contentContainerStyle={s.scrollContent}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            showsVerticalScrollIndicator={false}
          >
            <Text style={s.pageTitle}>Your tournaments</Text>
            <Text style={s.pageSubtitle}>From first kickoff to the final whistle.</Text>

            {homeToast && (
              <View style={[s.feedbackBox, homeToast.isError && s.feedbackBoxErr]}>
                <Text style={[s.feedbackText, homeToast.isError && s.feedbackTextErr]}>
                  {homeToast.text}
                </Text>
              </View>
            )}

            <Pressable
              style={s.navyPrimaryBtnSelf}
              onPress={() => setSubView('CREATE_TOURNAMENT')}
            >
              <Text style={s.navyPrimaryText}>Create tournament</Text>
            </Pressable>

            {loading ? (
              <ActivityIndicator size="small" color={colors.strong} style={{ marginVertical: 20 }} />
            ) : tournaments.length === 0 ? (
              <View style={s.listCard}>
                <Text style={s.listCardTitle}>No tournaments found</Text>
                <Text style={s.listCardSub}>
                  Create a tournament to start accepting team registrations.
                </Text>
              </View>
            ) : (
              tournaments.map((t, idx) => renderTournamentCard(t, idx))
            )}
          </ScrollView>
        ) : tab === 'Schedule' ? (
          /* ── 06 / Match Schedule ─────────────────────────────────────── */
          <ScrollView
            style={s.scroll}
            contentContainerStyle={s.scrollContent}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            showsVerticalScrollIndicator={false}
          >
            <Text style={s.pageTitle}>Match schedule</Text>
            <Text style={s.pageSubtitle}>
              {activeTournament
                ? `${activeTournament.tournamentName} · ${formatShortDate(activeTournament.startDate)}`
                : 'Organizer fixture timeline'}
            </Text>

            {tournaments.length > 1 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={s.selectorScroll}
                contentContainerStyle={s.selectorTrack}
              >
                {tournaments.map((t) => {
                  const selected = t.id === activeTournament?.id;
                  return (
                    <Pressable
                      key={t.id}
                      style={[s.selectorChip, selected && s.selectorChipActive]}
                      onPress={() => setActiveTournamentId(t.id)}
                    >
                      <Text
                        style={[
                          s.selectorChipText,
                          selected && s.selectorChipTextActive,
                        ]}
                      >
                        {t.tournamentName}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}

            {scheduleMatches.length === 0 ? (
              <View style={s.listCard}>
                <Text style={s.listCardTitle}>No fixtures scheduled yet</Text>
                <Text style={s.listCardSub}>
                  Confirm teams and start the tournament or generate the bracket, or schedule a match manually below.
                </Text>
              </View>
            ) : (
              scheduleMatches.map((m, idx) => {
                const isLive = m.matchStatus === 'LIVE';
                const isDone = m.matchStatus === 'COMPLETED';
                const homeName = m.homeTeam?.teamName || 'Home Team';
                const awayName = m.awayTeam?.teamName || 'Away Team';
                return (
                  <View key={m.id || idx} style={s.listCard}>
                    <View style={s.listCardTop}>
                      <Text style={s.eyebrowMuted}>
                        {isLive ? 'LIVE MATCH' : isDone ? 'COMPLETED MATCH' : `FIXTURE ${idx + 1}`}
                      </Text>
                      {isLive && (
                        <View style={s.liveTagPill}>
                          <Text style={s.liveTagText}>Live</Text>
                        </View>
                      )}
                    </View>
                    <Text style={s.listCardTitle}>
                      {homeName} vs {awayName}
                    </Text>
                    <Text style={[s.listCardSub, { marginTop: 4 }]}>
                      {formatShortDate(m.scheduledStartTime)} ·{' '}
                      {m.scheduledStartTime
                        ? new Date(m.scheduledStartTime).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : 'TBD'}
                    </Text>
                    <Text style={s.listCardSub}>
                      {m.venue?.venueName ||
                        activeTournament?.venue?.venueName ||
                        activeTournament?.city ||
                        'Venue to be announced'}
                    </Text>

                    {(isLive || isDone) && (
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: '800',
                          color: colors.olive,
                          marginTop: 6,
                        }}
                      >
                        Score: {m.score?.homeTeamScoreDisplay || '0'} –{' '}
                        {m.score?.awayTeamScoreDisplay || '0'}
                      </Text>
                    )}

                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                      {!isLive && !isDone && (
                        <Pressable
                          style={[
                            s.outlineBtnSelf,
                            startingMatchId === m.id && { opacity: 0.6 },
                          ]}
                          disabled={startingMatchId === m.id}
                          onPress={() => void handleStartMatch(m)}
                        >
                          <Text style={s.outlineBtnText}>
                            {startingMatchId === m.id ? 'Starting...' : 'Start match'}
                          </Text>
                        </Pressable>
                      )}
                      <Pressable
                        style={s.outlineBtnSelf}
                        onPress={() => {
                          setSelectedMatchId(m.id);
                          setTab('Scores');
                        }}
                      >
                        <Text style={s.outlineBtnText}>
                          {isDone ? 'Update result' : 'Edit score'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })
            )}

            {activeTournament && (
              <Pressable
                style={[s.navyPrimaryBtn, { alignSelf: 'flex-start', marginTop: 6 }]}
                onPress={openScheduleMatchModal}
              >
                <Text style={s.navyPrimaryText}>Schedule a match</Text>
              </Pressable>
            )}
          </ScrollView>
        ) : tab === 'Scores' ? (
          /* ── 07 / Live Score Control ─────────────────────────────────── */
          <ScrollView
            style={s.scroll}
            contentContainerStyle={s.scrollContent}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            showsVerticalScrollIndicator={false}
          >
            <Text style={s.pageTitle}>Live score control</Text>

            {allMatches.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={[s.selectorScroll, { marginTop: 10 }]}
                contentContainerStyle={s.selectorTrack}
              >
                {allMatches.map((m) => {
                  const selected = m.id === selectedScoreMatch?.id;
                  const label = `${m.homeTeam?.shortName || m.homeTeam?.teamName || 'HM'} vs ${m.awayTeam?.shortName || m.awayTeam?.teamName || 'AW'}`;
                  return (
                    <Pressable
                      key={m.id}
                      style={[s.selectorChip, selected && s.selectorChipActive]}
                      onPress={() => setSelectedMatchId(m.id)}
                    >
                      <Text
                        style={[
                          s.selectorChipText,
                          selected && s.selectorChipTextActive,
                        ]}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}

            {!selectedScoreMatch ? (
              <View style={[s.listCard, { marginTop: 10 }]}>
                <Text style={s.listCardTitle}>No active matches to score</Text>
                <Text style={s.listCardSub}>
                  Start a tournament or schedule a fixture from the Schedule tab to control live scores here.
                </Text>
                <Pressable
                  style={[s.outlineBtnSelf, { marginTop: 12 }]}
                  onPress={() => setTab('Schedule')}
                >
                  <Text style={s.outlineBtnText}>Go to Match schedule</Text>
                </Pressable>
              </View>
            ) : (
              <>
                <Text style={s.pageSubtitle}>
                  {selectedScoreMatch.homeTeam?.teamName || 'Home Team'} vs{' '}
                  {selectedScoreMatch.awayTeam?.teamName || 'Away Team'}
                </Text>

                {scoreNotice && (
                  <View style={[s.feedbackBox, scoreNotice.isError && s.feedbackBoxErr]}>
                    <Text style={[s.feedbackText, scoreNotice.isError && s.feedbackTextErr]}>
                      {scoreNotice.text}
                    </Text>
                  </View>
                )}

                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 14,
                  }}
                >
                  <View
                    style={[
                      s.liveTagPill,
                      selectedScoreMatch.matchStatus === 'COMPLETED' && {
                        backgroundColor: colors.oliveSoft,
                      },
                      selectedScoreMatch.matchStatus === 'SCHEDULED' && {
                        backgroundColor: colors.infoSoft,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        s.liveTagText,
                        selectedScoreMatch.matchStatus === 'COMPLETED' && {
                          color: colors.olive,
                        },
                        selectedScoreMatch.matchStatus === 'SCHEDULED' && {
                          color: colors.info,
                        },
                      ]}
                    >
                      {selectedScoreMatch.matchStatus === 'LIVE'
                        ? 'Live'
                        : selectedScoreMatch.matchStatus === 'COMPLETED'
                        ? 'Completed'
                        : 'Scheduled'}
                    </Text>
                  </View>
                  <Text style={s.dateLabel}>
                    {clockDraft} · {periodDraft}
                  </Text>
                </View>

                {/* Main Team Scoreboard Control Card matching Screen 07 */}
                <View style={s.scoreControlCard}>
                  <View style={s.scoreTeamCol}>
                    <View style={s.monogramPill}>
                      <Text style={s.monogramText}>
                        {selectedScoreMatch.homeTeam?.shortName ||
                          (selectedScoreMatch.homeTeam?.teamName || 'HM')
                            .slice(0, 2)
                            .toUpperCase()}
                      </Text>
                    </View>
                    <Text style={s.scoreTeamTitle} numberOfLines={1}>
                      {selectedScoreMatch.homeTeam?.teamName || 'Home Team'}
                    </Text>
                    <Text style={s.scoreHugeNum}>{homeScoreDraft}</Text>
                    <View style={s.stepperRow}>
                      <Pressable
                        style={s.stepperBtn}
                        onPress={() =>
                          setHomeScoreDraft((curr) =>
                            incrementScoreStr(
                              curr,
                              -1,
                              selectedScoreMatch.sportType === 'CRICKET',
                            ),
                          )
                        }
                      >
                        <MinusIcon size={15} color={colors.text} />
                      </Pressable>
                      <Pressable
                        style={s.stepperBtn}
                        onPress={() =>
                          setHomeScoreDraft((curr) =>
                            incrementScoreStr(
                              curr,
                              1,
                              selectedScoreMatch.sportType === 'CRICKET',
                            ),
                          )
                        }
                      >
                        <PlusIcon size={15} color={colors.text} />
                      </Pressable>
                    </View>
                    {selectedScoreMatch.sportType === 'CRICKET' && (
                      <View style={[s.stepperRow, { marginTop: 8 }]}>
                        <Pressable
                          style={[s.smallChipBtn]}
                          onPress={() =>
                            setHomeScoreDraft((curr) => incrementScoreStr(curr, 4, true))
                          }
                        >
                          <Text style={s.smallChipBtnText}>+4</Text>
                        </Pressable>
                        <Pressable
                          style={s.smallChipBtn}
                          onPress={() =>
                            setHomeScoreDraft((curr) => incrementScoreStr(curr, 6, true))
                          }
                        >
                          <Text style={s.smallChipBtnText}>+6</Text>
                        </Pressable>
                        <Pressable
                          style={s.smallChipBtn}
                          onPress={() => setHomeScoreDraft((curr) => addCricketWicket(curr))}
                        >
                          <Text style={s.smallChipBtnText}>+W</Text>
                        </Pressable>
                      </View>
                    )}
                  </View>

                  <View style={s.scoreTeamCol}>
                    <View style={[s.monogramPill, s.monogramPillAlt]}>
                      <Text style={s.monogramText}>
                        {selectedScoreMatch.awayTeam?.shortName ||
                          (selectedScoreMatch.awayTeam?.teamName || 'AW')
                            .slice(0, 2)
                            .toUpperCase()}
                      </Text>
                    </View>
                    <Text style={s.scoreTeamTitle} numberOfLines={1}>
                      {selectedScoreMatch.awayTeam?.teamName || 'Away Team'}
                    </Text>
                    <Text style={s.scoreHugeNum}>{awayScoreDraft}</Text>
                    <View style={s.stepperRow}>
                      <Pressable
                        style={s.stepperBtn}
                        onPress={() =>
                          setAwayScoreDraft((curr) =>
                            incrementScoreStr(
                              curr,
                              -1,
                              selectedScoreMatch.sportType === 'CRICKET',
                            ),
                          )
                        }
                      >
                        <MinusIcon size={15} color={colors.text} />
                      </Pressable>
                      <Pressable
                        style={s.stepperBtn}
                        onPress={() =>
                          setAwayScoreDraft((curr) =>
                            incrementScoreStr(
                              curr,
                              1,
                              selectedScoreMatch.sportType === 'CRICKET',
                            ),
                          )
                        }
                      >
                        <PlusIcon size={15} color={colors.text} />
                      </Pressable>
                    </View>
                    {selectedScoreMatch.sportType === 'CRICKET' && (
                      <View style={[s.stepperRow, { marginTop: 8 }]}>
                        <Pressable
                          style={s.smallChipBtn}
                          onPress={() =>
                            setAwayScoreDraft((curr) => incrementScoreStr(curr, 4, true))
                          }
                        >
                          <Text style={s.smallChipBtnText}>+4</Text>
                        </Pressable>
                        <Pressable
                          style={s.smallChipBtn}
                          onPress={() =>
                            setAwayScoreDraft((curr) => incrementScoreStr(curr, 6, true))
                          }
                        >
                          <Text style={s.smallChipBtnText}>+6</Text>
                        </Pressable>
                        <Pressable
                          style={s.smallChipBtn}
                          onPress={() => setAwayScoreDraft((curr) => addCricketWicket(curr))}
                        >
                          <Text style={s.smallChipBtnText}>+W</Text>
                        </Pressable>
                      </View>
                    )}
                  </View>
                </View>

                {/* Period & Note Inputs */}
                <View style={[s.rowTwoCol, { marginBottom: 12 }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.fieldLabel, { marginTop: 0 }]}>
                      {selectedScoreMatch.sportType === 'CRICKET' ? 'Overs' : 'Clock'}
                    </Text>
                    <TextInput
                      style={s.inputBox}
                      value={clockDraft}
                      onChangeText={setClockDraft}
                      placeholder={selectedScoreMatch.sportType === 'CRICKET' ? '14.2' : "67'"}
                      placeholderTextColor={colors.faint}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.fieldLabel, { marginTop: 0 }]}>Period</Text>
                    <TextInput
                      style={s.inputBox}
                      value={periodDraft}
                      onChangeText={setPeriodDraft}
                      placeholder="Second half"
                      placeholderTextColor={colors.faint}
                    />
                  </View>
                </View>

                <Text style={[s.fieldLabel, { marginTop: 0 }]}>Match update note</Text>
                <TextInput
                  style={[s.inputBox, { marginBottom: 16 }]}
                  value={statusNoteDraft}
                  onChangeText={setStatusNoteDraft}
                  placeholder="Optional live update note shown to users"
                  placeholderTextColor={colors.faint}
                />

                {selectedScoreMatch.matchStatus === 'SCHEDULED' && (
                  <Pressable
                    style={[
                      s.outlineBtnSelf,
                      { marginBottom: 10 },
                      startingMatchId === selectedScoreMatch.id && { opacity: 0.6 },
                    ]}
                    disabled={startingMatchId === selectedScoreMatch.id}
                    onPress={() => void handleStartMatch(selectedScoreMatch)}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <PlayIcon size={13} color={colors.text} />
                      <Text style={s.outlineBtnText}>Start match (Go Live)</Text>
                    </View>
                  </Pressable>
                )}

                <View style={{ alignSelf: 'flex-start', gap: 10 }}>
                  <Pressable
                    style={[s.navyPrimaryBtn, savingScore && { opacity: 0.6 }]}
                    disabled={savingScore}
                    onPress={handlePublishScore}
                  >
                    <Text style={s.navyPrimaryText}>
                      {savingScore ? 'Publishing...' : 'Publish score update'}
                    </Text>
                  </Pressable>

                  <Pressable
                    style={s.outlineBtnSelf}
                    onPress={() => setShowWinnerPicker((v) => !v)}
                  >
                    <Text style={s.outlineBtnText}>
                      {selectedScoreMatch.matchStatus === 'COMPLETED'
                        ? 'Update final result'
                        : 'Submit final result'}
                    </Text>
                  </Pressable>
                </View>

                {showWinnerPicker && (
                  <View style={[s.listCard, { marginTop: 14 }]}>
                    <Text style={s.listCardTitle}>Select winning team</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10, marginBottom: 12 }}>
                      {[
                        {
                          id: selectedScoreMatch.homeTeamId,
                          name: selectedScoreMatch.homeTeam?.teamName || 'Home Team',
                        },
                        {
                          id: selectedScoreMatch.awayTeamId,
                          name: selectedScoreMatch.awayTeam?.teamName || 'Away Team',
                        },
                        { id: '', name: 'Draw / No result' },
                      ].map((opt) => {
                        const chosen = winnerDraftId === opt.id;
                        return (
                          <Pressable
                            key={opt.id || 'draw'}
                            style={[s.selectorChip, chosen && s.selectorChipActive]}
                            onPress={() => setWinnerDraftId(opt.id)}
                          >
                            <Text
                              style={[
                                s.selectorChipText,
                                chosen && s.selectorChipTextActive,
                              ]}
                            >
                              {opt.name}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                    <Pressable
                      style={[s.navyPrimaryBtn, savingScore && { opacity: 0.6 }]}
                      disabled={savingScore}
                      onPress={handleSubmitFinalResult}
                    >
                      <Text style={s.navyPrimaryText}>Confirm & publish result</Text>
                    </Pressable>
                  </View>
                )}
              </>
            )}
          </ScrollView>
        ) : (
          /* ── 09 / Settings ───────────────────────────────────────────── */
          <SettingsView
            onEditProfile={onOpenEditProfile}
            onSwitchWorkspace={() => setSubView('SWITCH_WORKSPACE')}
            onApplyWorkspace={() => onOpenApplyModal()}
            onSignOut={signOut}
          />
        )}

        {/* ── Bottom Navigation Bar (5 Tabs) ───────────────────────────── */}
        <View style={s.bottomNav}>
          <Pressable style={s.tabButton} onPress={() => switchMainTab('Home')}>
            <HomeIcon
              color={!subView && tab === 'Home' ? colors.text : colors.faint}
              size={22}
            />
            <Text style={[s.tabLabel, !subView && tab === 'Home' && s.tabLabelActive]}>
              Home
            </Text>
          </Pressable>

          <Pressable style={s.tabButton} onPress={() => switchMainTab('Tournaments')}>
            <TrophyIcon
              size={21}
              color={!subView && tab === 'Tournaments' ? colors.text : colors.faint}
            />
            <Text
              style={[s.tabLabel, !subView && tab === 'Tournaments' && s.tabLabelActive]}
            >
              Tournaments
            </Text>
          </Pressable>

          <Pressable style={s.tabButton} onPress={() => switchMainTab('Schedule')}>
            <CalendarIcon
              size={21}
              color={!subView && tab === 'Schedule' ? colors.text : colors.faint}
            />
            <Text style={[s.tabLabel, !subView && tab === 'Schedule' && s.tabLabelActive]}>
              Schedule
            </Text>
          </Pressable>

          <Pressable style={s.tabButton} onPress={() => switchMainTab('Scores')}>
            <ScoreboardIcon
              size={22}
              color={!subView && tab === 'Scores' ? colors.text : colors.faint}
            />
            <Text style={[s.tabLabel, !subView && tab === 'Scores' && s.tabLabelActive]}>
              Scores
            </Text>
          </Pressable>

          <Pressable style={s.tabButton} onPress={() => switchMainTab('Settings')}>
            <UserIcon
              size={21}
              color={!subView && tab === 'Settings' ? colors.text : colors.faint}
            />
            <Text style={[s.tabLabel, !subView && tab === 'Settings' && s.tabLabelActive]}>
              Settings
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Tournament Details Modal */}
      <Modal
        visible={Boolean(detailTournament)}
        animationType="slide"
        onRequestClose={() => setDetailTournament(null)}
      >
        {detailTournament && (
          <TournamentDetailScreen
            tournament={detailTournament}
            onBack={() => setDetailTournament(null)}
            onTournamentUpdated={() => {
              void loadWorkspace();
              onMatchesChanged?.();
            }}
            onOpenBrackets={(t) => {
              setDetailTournament(null);
              setActiveTournamentId(t.id);
              setSubView('BRACKET');
            }}
            onOpenSchedules={(t) => {
              setDetailTournament(null);
              setActiveTournamentId(t.id);
              setSubView(null);
              setTab('Schedule');
            }}
            onSelectMatch={(m) => {
              setDetailTournament(null);
              setSelectedMatchId(m.id);
              setSubView(null);
              setTab('Scores');
            }}
          />
        )}
      </Modal>

      {/* Schedule a Match Modal */}
      <Modal
        visible={scheduleModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setScheduleModalOpen(false)}
      >
        <View style={s.modalBackdrop}>
          <Pressable style={{ flex: 1 }} onPress={() => setScheduleModalOpen(false)} />
          <View style={s.modalCard}>
            <View style={[s.listCardTop, { marginBottom: 10 }]}>
              <Text style={s.listCardTitle}>Schedule a match</Text>
              <Pressable onPress={() => setScheduleModalOpen(false)}>
                <CloseIcon size={18} color={colors.text} />
              </Pressable>
            </View>
            {scheduleError && (
              <View style={[s.feedbackBox, s.feedbackBoxErr]}>
                <Text style={[s.feedbackText, s.feedbackTextErr]}>{scheduleError}</Text>
              </View>
            )}
            <Text style={s.fieldLabel}>Home Team</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.selectorScroll}>
              {scheduleTeams.map((r) => (
                  <Pressable
                    key={r.id}
                    style={[
                      s.selectorChip,
                      { marginRight: 8 },
                      newHomeId === r.teamId && s.selectorChipActive,
                    ]}
                    onPress={() => setNewHomeId(r.teamId)}
                  >
                    <Text
                      style={[
                        s.selectorChipText,
                        newHomeId === r.teamId && s.selectorChipTextActive,
                      ]}
                    >
                      {r.team?.teamName}
                    </Text>
                  </Pressable>
                ))}
            </ScrollView>

            <Text style={s.fieldLabel}>Away Team</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.selectorScroll}>
              {scheduleTeams.map((r) => (
                  <Pressable
                    key={r.id}
                    style={[
                      s.selectorChip,
                      { marginRight: 8 },
                      newAwayId === r.teamId && s.selectorChipActive,
                    ]}
                    onPress={() => setNewAwayId(r.teamId)}
                  >
                    <Text
                      style={[
                        s.selectorChipText,
                        newAwayId === r.teamId && s.selectorChipTextActive,
                      ]}
                    >
                      {r.team?.teamName}
                    </Text>
                  </Pressable>
                ))}
            </ScrollView>

            <Text style={s.fieldLabel}>Date & Time (YYYY-MM-DD HH:MM)</Text>
            <TextInput
              style={[s.inputBox, { marginBottom: 16 }]}
              value={newDateStr}
              onChangeText={setNewDateStr}
              placeholder="2026-12-20 15:00"
              placeholderTextColor={colors.faint}
            />

            <Pressable
              style={[s.navyPrimaryBtn, schedulingMatch && { opacity: 0.6 }]}
              disabled={schedulingMatch}
              onPress={handleScheduleNewMatch}
            >
              <Text style={s.navyPrimaryText}>
                {schedulingMatch ? 'Scheduling...' : 'Create fixture'}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
