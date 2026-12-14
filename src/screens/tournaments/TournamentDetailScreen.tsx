import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useAuth } from '../../context/AuthContext';
import { tournamentService } from '../../services/tournamentService';
import { teamService } from '../../services/teamService';
import { Team } from '../../types/team.types';
import { Match } from '../../types/match.types';
import {
  RegistrationStatus,
  Tournament,
  TournamentRegistration,
  TournamentStatus,
} from '../../types/tournament.types';
import OrganizerScoreModal from '../../components/OrganizerScoreModal';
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
  EditIcon,
  LivePulseIcon,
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
  onSelectMatch?: (match: Match) => void;
  onTournamentUpdated?: () => void;
}

type DetailTab = 'OVERVIEW' | 'RESULTS' | 'TEAMS' | 'RULES';

export default function TournamentDetailScreen({
  tournament: initialTournament,
  onBack,
  onOpenBrackets,
  onOpenSchedules,
  onSelectMatch,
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
  const [matches, setMatches] = useState<Match[]>(initialTournament.matches || []);
  const [editingMatch, setEditingMatch] = useState<Match | null>(null);

  // Team Registration Modal (for Team Managers)
  const [registerModalOpen, setRegisterModalOpen] = useState(false);
  const [managerTeams, setManagerTeams] = useState<Team[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [loadingManagerTeams, setLoadingManagerTeams] = useState(false);
  const [teamLoadError, setTeamLoadError] = useState('');
  const [registering, setRegistering] = useState(false);
  const [receiptImageDataUrl, setReceiptImageDataUrl] = useState<string | null>(null);
  const [receiptFileName, setReceiptFileName] = useState<string | null>(null);
  const [paymentReference, setPaymentReference] = useState('');
  const [pickingReceipt, setPickingReceipt] = useState(false);
  const [openingPdf, setOpeningPdf] = useState(false);
  const [viewingReceiptReg, setViewingReceiptReg] = useState<TournamentRegistration | null>(null);

  const entryFee = Number(tournament.registrationFee || 0);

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

  const isPdfReceipt = (uri?: string | null): boolean =>
    Boolean(uri && (uri.startsWith('data:application/pdf') || uri.toLowerCase().includes('.pdf')));

  const openRegisterModal = () => {
    if (!accessToken || !canRegisterTeam) {
      Alert.alert('Team manager access required', 'Only an approved team manager can register a team.');
      return;
    }
    setReceiptImageDataUrl(null);
    setReceiptFileName(null);
    setPaymentReference('');
    setRegisterModalOpen(true);
  };

  const applyPickedAsset = (asset: ImagePicker.ImagePickerAsset) => {
    setReceiptFileName(asset.fileName || 'receipt-image.jpg');
    if (asset.base64) {
      const mime = asset.mimeType || 'image/jpeg';
      setReceiptImageDataUrl(`data:${mime};base64,${asset.base64}`);
    } else if (asset.uri) {
      setReceiptImageDataUrl(asset.uri);
    }
  };

  const handlePickReceiptDocument = async () => {
    try {
      setPickingReceipt(true);
      const result = await DocumentPicker.getDocumentAsync({
        type: ['image/*', 'application/pdf'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.[0]) return;

      const asset = result.assets[0];
      if (asset.size && asset.size > 3.5 * 1024 * 1024) {
        Alert.alert('File Too Large', 'Please choose a PDF or image file smaller than 3.5 MB.');
        return;
      }

      const isPdf = asset.mimeType === 'application/pdf' || asset.name?.toLowerCase().endsWith('.pdf');
      const mime = asset.mimeType || (isPdf ? 'application/pdf' : 'image/jpeg');
      setReceiptFileName(asset.name || (isPdf ? 'bank-slip.pdf' : 'bank-slip.jpg'));

      if (asset.base64) {
        const dataUrl = asset.base64.startsWith('data:')
          ? asset.base64
          : `data:${mime};base64,${asset.base64}`;
        setReceiptImageDataUrl(dataUrl);
      } else if (asset.uri) {
        const pickedFile = new File(asset.uri);
        const base64 = await pickedFile.base64();
        setReceiptImageDataUrl(`data:${mime};base64,${base64}`);
      }
    } catch (err: any) {
      Alert.alert('File Upload Error', err?.message || 'Could not attach selected file.');
    } finally {
      setPickingReceipt(false);
    }
  };

  const handleOpenPdfReceipt = async (uri: string, label = 'payment-receipt.pdf') => {
    try {
      setOpeningPdf(true);
      if (Platform.OS === 'web') {
        await Linking.openURL(uri);
        return;
      }

      let targetUri = uri;
      if (uri.startsWith('data:')) {
        const base64Part = uri.split(',')[1] || '';
        const safeName = label.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.pdf$/i, '') + `-${Date.now()}.pdf`;
        const pdfFile = new File(Paths.cache, safeName);
        pdfFile.create({ intermediates: true, overwrite: true });
        await pdfFile.write(base64Part, { encoding: 'base64' });
        targetUri = pdfFile.uri;

        try {
          if (await pdfFile.canPreview({ mimeType: 'application/pdf' })) {
            await pdfFile.preview({ mimeType: 'application/pdf', title: 'Payment Receipt' });
            return;
          }
        } catch {
          // Fall back to system share/open sheet below
        }
      }

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(targetUri, {
          mimeType: 'application/pdf',
          UTI: 'com.adobe.pdf',
          dialogTitle: 'Open Payment Receipt PDF',
        });
      } else {
        await Linking.openURL(targetUri);
      }
    } catch (err: any) {
      Alert.alert('Unable to Open PDF', err?.message || 'No PDF viewer available on this device.');
    } finally {
      setOpeningPdf(false);
    }
  };

  const handlePickReceiptImage = async () => {
    try {
      setPickingReceipt(true);
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permission Required', 'Allow photo library access to upload your payment receipt.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.45,
        base64: true,
      });
      if (!result.canceled && result.assets?.[0]) {
        applyPickedAsset(result.assets[0]);
      }
    } catch (err: any) {
      Alert.alert('Upload Error', err?.message || 'Could not select receipt image.');
    } finally {
      setPickingReceipt(false);
    }
  };

  const handleTakeReceiptPhoto = async () => {
    try {
      setPickingReceipt(true);
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Camera Permission Required', 'Allow camera access to capture your payment receipt.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        quality: 0.45,
        base64: true,
      });
      if (!result.canceled && result.assets?.[0]) {
        applyPickedAsset(result.assets[0]);
      }
    } catch (err: any) {
      Alert.alert('Camera Error', err?.message || 'Could not capture receipt photo.');
    } finally {
      setPickingReceipt(false);
    }
  };

  // Load fresh details, registrations, and matches/results
  const loadData = useCallback(async () => {
    try {
      const [freshTournament, freshRegistrations, freshMatches] = await Promise.all([
        tournamentService.getTournamentDetails(tournament.id).catch(() => null),
        tournamentService.getTournamentRegistrations(tournament.id).catch(() => null),
        tournamentService.getTournamentSchedules(tournament.id).catch(() => null),
      ]);

      if (freshTournament) {
        setTournament(freshTournament);
        if (!freshMatches && Array.isArray(freshTournament.matches)) {
          setMatches(freshTournament.matches);
        }
      }
      if (freshRegistrations) {
        setRegistrations(freshRegistrations);
      }
      if (Array.isArray(freshMatches)) {
        setMatches(freshMatches);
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
      if (Array.isArray(updated?.matches)) {
        setMatches(updated.matches);
      }
      await loadData();
      const label =
        nextStatus === 'ONGOING'
          ? 'Tournament started and match fixtures are ready for live scoring!'
          : nextStatus === 'COMPLETED'
          ? 'Tournament finished! Completed match results are now published.'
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
    if (entryFee > 0 && !receiptImageDataUrl) {
      Alert.alert(
        'Payment Receipt Required',
        `This tournament requires an entry fee of LKR ${entryFee.toLocaleString()}. Please upload your payment receipt image before submitting.`,
      );
      return;
    }
    if (!accessToken) {
      Alert.alert('Authentication', 'Please sign in to register your squad.');
      return;
    }
    try {
      setRegistering(true);
      await tournamentService.registerTeam(accessToken, tournament.id, selectedTeamId, {
        receiptImageUrl: receiptImageDataUrl || undefined,
        paymentReference: paymentReference.trim() || undefined,
      });
      Alert.alert(
        'Registration Submitted!',
        receiptImageDataUrl || entryFee > 0
          ? 'Your squad registration and payment receipt have been submitted for organizer verification.'
          : 'Your team is confirmed for this tournament.',
        [{ text: 'OK', onPress: () => setRegisterModalOpen(false) }],
      );
      setSelectedTeamId('');
      setReceiptImageDataUrl(null);
      setReceiptFileName(null);
      setPaymentReference('');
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

  const minRequiredTeams = Math.max(2, tournament.minParticipatingTeams || 2);
  const confirmedTeamsCount = registrations.filter(
    (r) => r.registrationStatus === 'CONFIRMED',
  ).length;
  const pendingTeamsCount = registrations.filter(
    (r) => r.registrationStatus === 'PAYMENT_PENDING',
  ).length;
  const allRequiredTeamsReady = confirmedTeamsCount >= minRequiredTeams;
  const completedMatches = matches.filter((m) => m.matchStatus === 'COMPLETED');
  const activeOrUpcomingMatches = matches.filter(
    (m) => m.matchStatus === 'LIVE' || m.matchStatus === 'SCHEDULED',
  );
  const championMatch = [...completedMatches]
    .reverse()
    .find((m) => Boolean(m.winnerTeamId));
  const championTeamName = championMatch
    ? championMatch.winnerTeam?.teamName ||
      (championMatch.winnerTeamId === championMatch.homeTeamId
        ? championMatch.homeTeam?.teamName
        : championMatch.awayTeam?.teamName)
    : null;

  return (
    <View style={s.container}>
      {/* ── Top Header ────────────────────────────────────────────── */}
      <View style={s.topBar}>
        <Pressable style={s.backBtn} onPress={onBack} hitSlop={8} accessibilityLabel="Go back">
          <BackIcon size={18} color="#111827" />
        </Pressable>
        <View style={s.topBarTitleWrap}>
          <Text style={s.topBarTitle} numberOfLines={1}>
            {tournament.tournamentName}
          </Text>
          <Text style={s.topBarSubtitle}>Step 4 • Tournament Hub</Text>
        </View>
        <View style={{ width: 36 }} />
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
              <View style={{ gap: 10 }}>
                <View style={s.completedNoticeRow}>
                  <CheckIcon size={15} color="#065F46" />
                  <Text style={s.completedNoticeText}>
                    Tournament finished. Users can view all completed match results below.
                  </Text>
                </View>
                {onOpenSchedules && (
                  <Pressable
                    style={s.orgStatusDarkBtn}
                    onPress={() => onOpenSchedules(tournament)}
                  >
                    <EditIcon size={14} color="#FFFFFF" />
                    <Text style={s.orgStatusPrimaryText}>
                      Update Match Results & Scores
                    </Text>
                  </Pressable>
                )}
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                <View style={s.readinessBox}>
                  <Text style={s.readinessText}>
                    Teams ready: {confirmedTeamsCount} / {minRequiredTeams} required
                    {pendingTeamsCount > 0 ? ` (${pendingTeamsCount} pending review)` : ''}
                  </Text>
                </View>

                <View style={s.organizerStatusBtnRow}>
                  {(tournament.tournamentStatus === 'DRAFT' ||
                    tournament.tournamentStatus === 'OPEN_FOR_REGISTRATION' ||
                    tournament.tournamentStatus === 'REGISTRATION_CLOSED') && (
                    <Pressable
                      style={[
                        s.orgStatusPrimaryBtn,
                        (!allRequiredTeamsReady || Boolean(updatingStatus)) && s.btnDisabled,
                      ]}
                      disabled={Boolean(updatingStatus)}
                      onPress={() => {
                        if (!allRequiredTeamsReady) {
                          setStatusFeedback({
                            text: `Confirm at least ${minRequiredTeams} teams in the Teams tab before starting (${confirmedTeamsCount} confirmed).`,
                            isError: true,
                          });
                          setActiveTab('TEAMS');
                          return;
                        }
                        void handleUpdateTournamentStatus('ONGOING');
                      }}
                    >
                      {updatingStatus === 'ONGOING' ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <>
                          <PlayIcon size={14} color="#FFFFFF" />
                          <Text style={s.orgStatusPrimaryText}>
                            {allRequiredTeamsReady
                              ? 'Start Tournament'
                              : `Need ${minRequiredTeams - confirmedTeamsCount} More Team(s)`}
                          </Text>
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
                    <>
                      {onOpenSchedules && (
                        <Pressable
                          style={s.orgStatusPrimaryBtn}
                          onPress={() => onOpenSchedules(tournament)}
                        >
                          <LivePulseIcon size={14} color="#FFFFFF" />
                          <Text style={s.orgStatusPrimaryText}>
                            Live Scoring ({activeOrUpcomingMatches.length})
                          </Text>
                        </Pressable>
                      )}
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
                              Finish Tournament
                            </Text>
                          </>
                        )}
                      </Pressable>
                    </>
                  )}
                </View>
              </View>
            )}
          </View>
        )}

        {/* ── Champion Banner (when Tournament Completed) ────────── */}
        {tournament.tournamentStatus === 'COMPLETED' && championTeamName && (
          <View style={s.championBanner}>
            <View style={s.championIconWrap}>
              <TrophyIcon size={20} color="#92400E" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.championEyebrow}>TOURNAMENT CHAMPION</Text>
              <Text style={s.championTitle}>{championTeamName}</Text>
            </View>
          </View>
        )}

        {/* ── Tab Switcher ────────────────────────────────────────── */}
        <View style={s.tabBar}>
          {(['OVERVIEW', 'RESULTS', 'TEAMS', 'RULES'] as DetailTab[]).map((tab) => (
            <Pressable
              key={tab}
              style={[s.tabButton, activeTab === tab && s.tabButtonActive]}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[s.tabText, activeTab === tab && s.tabTextActive]}>
                {tab === 'OVERVIEW'
                  ? 'Overview'
                  : tab === 'RESULTS'
                  ? `Results (${completedMatches.length})`
                  : tab === 'TEAMS'
                  ? `Teams (${registrations.length})`
                  : 'Rules'}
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

            {/* Completed Matches Snapshot (in Overview for immediate visibility) */}
            {completedMatches.length > 0 && (
              <View style={s.card}>
                <View style={s.cardHeaderRow}>
                  <Text style={s.cardHeader}>COMPLETED MATCH RESULTS</Text>
                  <Pressable onPress={() => setActiveTab('RESULTS')}>
                    <Text style={s.capacityCount}>See all ({completedMatches.length}) →</Text>
                  </Pressable>
                </View>
                {completedMatches.slice(0, 3).map((m) => {
                  const winnerName =
                    m.winnerTeamId === m.homeTeamId
                      ? m.homeTeam?.teamName
                      : m.winnerTeamId === m.awayTeamId
                      ? m.awayTeam?.teamName
                      : null;
                  return (
                    <Pressable
                      key={m.id}
                      style={s.miniResultRow}
                      onPress={() => onSelectMatch && onSelectMatch(m)}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={s.miniResultTeams} numberOfLines={1}>
                          {m.homeTeam?.teamName || 'Home'} vs {m.awayTeam?.teamName || 'Away'}
                        </Text>
                        <Text style={s.miniResultMeta} numberOfLines={1}>
                          {winnerName ? `Winner: ${winnerName}` : 'Completed'}
                        </Text>
                      </View>
                      <Text style={s.miniResultScore}>
                        {m.score?.homeTeamScoreDisplay || '0'} - {m.score?.awayTeamScoreDisplay || '0'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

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

        {/* ── TAB 2: MATCHES & RESULTS ──────────────────────────── */}
        {activeTab === 'RESULTS' && (
          <View style={s.tabContent}>
            {matches.length === 0 ? (
              <View style={s.emptyCard}>
                <View style={{ marginBottom: 10 }}><TrophyIcon size={32} color="#111827" /></View>
                <Text style={s.emptyTitle}>No Matches Scheduled Yet</Text>
                <Text style={s.emptySubtitle}>
                  Once required teams are confirmed and the organizer starts the tournament, fixtures, live scores, and completed match results appear here.
                </Text>
              </View>
            ) : (
              [...matches]
                .sort((a, b) => {
                  const order: Record<string, number> = {
                    COMPLETED: 0,
                    LIVE: 1,
                    SCHEDULED: 2,
                  };
                  return (order[a.matchStatus] ?? 9) - (order[b.matchStatus] ?? 9);
                })
                .map((m, idx) => {
                  const isDone = m.matchStatus === 'COMPLETED';
                  const isLiveMatch = m.matchStatus === 'LIVE';
                  const winnerName =
                    m.winnerTeamId === m.homeTeamId
                      ? m.homeTeam?.teamName
                      : m.winnerTeamId === m.awayTeamId
                      ? m.awayTeam?.teamName
                      : null;
                  return (
                    <View key={m.id || idx} style={s.resultCard}>
                      <View style={s.resultCardTop}>
                        <Text style={s.resultMatchDate}>
                          {m.scheduledStartTime
                            ? new Date(m.scheduledStartTime).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                              })
                            : 'Match'}
                        </Text>
                        <View
                          style={[
                            s.resultStatusPill,
                            isDone
                              ? { backgroundColor: '#D1FAE5' }
                              : isLiveMatch
                              ? { backgroundColor: '#FEE2E2' }
                              : { backgroundColor: '#E0E7FF' },
                          ]}
                        >
                          <Text
                            style={[
                              s.resultStatusText,
                              isDone
                                ? { color: '#065F46' }
                                : isLiveMatch
                                ? { color: '#DC2626' }
                                : { color: '#3730A3' },
                            ]}
                          >
                            {isDone ? 'COMPLETED' : isLiveMatch ? 'LIVE' : 'SCHEDULED'}
                          </Text>
                        </View>
                      </View>

                      <View style={s.resultTeamsRow}>
                        <Text
                          style={[
                            s.resultTeamName,
                            m.winnerTeamId === m.homeTeamId && s.resultWinnerTeam,
                          ]}
                          numberOfLines={1}
                        >
                          {m.homeTeam?.teamName || 'Home Team'}
                        </Text>
                        <Text style={s.resultScoreVal}>
                          {m.score?.homeTeamScoreDisplay || (m.matchStatus === 'SCHEDULED' ? '-' : '0')}
                        </Text>
                      </View>

                      <View style={s.resultTeamsRow}>
                        <Text
                          style={[
                            s.resultTeamName,
                            m.winnerTeamId === m.awayTeamId && s.resultWinnerTeam,
                          ]}
                          numberOfLines={1}
                        >
                          {m.awayTeam?.teamName || 'Away Team'}
                        </Text>
                        <Text style={s.resultScoreVal}>
                          {m.score?.awayTeamScoreDisplay || (m.matchStatus === 'SCHEDULED' ? '-' : '0')}
                        </Text>
                      </View>

                      {isDone && (
                        <View style={s.resultWinnerBanner}>
                          <TrophyIcon size={13} color="#065F46" />
                          <Text style={s.resultWinnerBannerText} numberOfLines={1}>
                            {winnerName
                              ? `Winner: ${winnerName}`
                              : m.score?.detailedScorecardJson?.currentStatus || 'Match Completed'}
                          </Text>
                        </View>
                      )}

                      <View style={s.resultActionsRow}>
                        {onSelectMatch && (
                          <Pressable
                            style={s.resultViewBtn}
                            onPress={() => onSelectMatch(m)}
                          >
                            <Text style={s.resultViewBtnText}>
                              {isLiveMatch ? 'Watch Live →' : 'View Full Scorecard →'}
                            </Text>
                          </Pressable>
                        )}
                        {isTournamentOwner && tournament.tournamentStatus !== 'CANCELLED' && (
                          <Pressable
                            style={s.resultEditBtn}
                            onPress={() => setEditingMatch(m)}
                          >
                            <EditIcon size={12} color="#111827" />
                            <Text style={s.resultEditBtnText}>
                              {isDone ? 'Update Result' : 'Live Score'}
                            </Text>
                          </Pressable>
                        )}
                      </View>
                    </View>
                  );
                })
            )}
          </View>
        )}

        {/* ── TAB 3: TEAMS & REGISTRATIONS ───────────────────────── */}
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

                    {/* Payment Receipt Row */}
                    {Boolean(reg.receiptImageUrl || reg.paymentReference) && (
                      <View style={s.receiptRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={s.receiptRowTitle}>
                            {isPdfReceipt(reg.receiptImageUrl) ? 'Bank Slip PDF Uploaded' : 'Payment Receipt Uploaded'}
                          </Text>
                          {Boolean(reg.paymentReference) && (
                            <Text style={s.receiptRowRef}>Ref: {reg.paymentReference}</Text>
                          )}
                        </View>
                        {Boolean(reg.receiptImageUrl) && (
                          <Pressable
                            style={s.viewReceiptBtn}
                            onPress={() => setViewingReceiptReg(reg)}
                          >
                            <Text style={s.viewReceiptBtnText}>
                              {isPdfReceipt(reg.receiptImageUrl) ? 'View PDF' : 'View Receipt'}
                            </Text>
                          </Pressable>
                        )}
                      </View>
                    )}

                    {/* Organizer Status Change Actions */}
                    {isTournamentOwner && (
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

      <OrganizerScoreModal
        visible={Boolean(editingMatch)}
        match={editingMatch}
        accessToken={accessToken}
        onClose={() => setEditingMatch(null)}
        onSaved={() => {
          void loadData();
          onTournamentUpdated?.();
        }}
      />

      {/* ── Modal: Register Team (For Team Managers) ─────────────── */}
      <Modal
        visible={registerModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setRegisterModalOpen(false)}
      >
        <KeyboardAvoidingView
          style={s.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setRegisterModalOpen(false)} />
          <View style={s.modalCard}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Register Team Squad</Text>
              <Pressable onPress={() => setRegisterModalOpen(false)}>
                <CloseIcon size={16} color="#111827" />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ maxHeight: 540 }}>
              <View style={s.feeBanner}>
                <BanknoteIcon size={16} color="#065F46" />
                <View style={{ flex: 1 }}>
                  <Text style={s.feeBannerTitle}>
                    {entryFee > 0 ? `Entry Fee: LKR ${entryFee.toLocaleString()}` : 'Tournament Registration'}
                  </Text>
                  <Text style={s.feeBannerSub}>
                    {entryFee > 0
                      ? 'Select your squad and upload your payment receipt for organizer approval.'
                      : `Register your active ${tournament.sportType} team for "${tournament.tournamentName}" and upload a payment receipt if applicable.`}
                  </Text>
                </View>
              </View>

              <Text style={s.modalLabel}>YOUR ELIGIBLE TEAMS *</Text>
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

              {/* Payment Receipt Upload Section */}
              <Text style={s.modalLabel}>
                UPLOAD BANK SLIP / RECEIPT (IMAGE OR PDF) {entryFee > 0 ? '*' : '(OPTIONAL)'}
              </Text>
              {receiptImageDataUrl ? (
                <View style={s.receiptPreviewBox}>
                  {isPdfReceipt(receiptImageDataUrl) ? (
                    <View style={s.pdfAttachedCard}>
                      <View style={s.pdfBadge}>
                        <Text style={s.pdfBadgeText}>PDF</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={s.pdfFileName} numberOfLines={1}>
                          {receiptFileName || 'bank-slip-receipt.pdf'}
                        </Text>
                        <Text style={s.pdfFileSub}>PDF document ready to upload</Text>
                      </View>
                      <Pressable
                        style={s.pdfPreviewBtn}
                        onPress={() => handleOpenPdfReceipt(receiptImageDataUrl, receiptFileName || 'bank-slip.pdf')}
                        disabled={openingPdf}
                      >
                        <Text style={s.pdfPreviewBtnText}>{openingPdf ? 'Opening…' : 'Open PDF'}</Text>
                      </Pressable>
                    </View>
                  ) : (
                    <Image
                      source={{ uri: receiptImageDataUrl }}
                      style={s.receiptPreviewImg}
                      resizeMode="cover"
                    />
                  )}
                  <View style={s.receiptPreviewFooter}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                      <CheckIcon size={13} color="#065F46" />
                      <Text style={s.receiptAttachedText}>
                        {isPdfReceipt(receiptImageDataUrl) ? 'Bank slip PDF attached' : 'Bank slip image attached'}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <Pressable onPress={handlePickReceiptDocument} disabled={pickingReceipt}>
                        <Text style={s.receiptChangeLink}>Change</Text>
                      </Pressable>
                      <Pressable onPress={() => { setReceiptImageDataUrl(null); setReceiptFileName(null); }}>
                        <Text style={s.receiptRemoveLink}>Remove</Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              ) : (
                <View style={s.uploadDropBox}>
                  <Text style={s.uploadDropTitle}>Attach bank slip image or PDF</Text>
                  <Text style={s.uploadDropSub}>Supports PDF documents, PNG, and JPG photos (max 3.5 MB)</Text>
                  <Pressable
                    style={[s.uploadPrimaryFileBtn, pickingReceipt && s.btnDisabled]}
                    onPress={handlePickReceiptDocument}
                    disabled={pickingReceipt}
                  >
                    <Text style={s.uploadPickerBtnText}>
                      {pickingReceipt ? 'Opening…' : 'Choose PDF or Image File'}
                    </Text>
                  </Pressable>
                  <View style={s.uploadBtnRow}>
                    <Pressable
                      style={[s.uploadCameraBtn, pickingReceipt && s.btnDisabled]}
                      onPress={handlePickReceiptImage}
                      disabled={pickingReceipt}
                    >
                      <Text style={s.uploadCameraBtnText}>Photo Gallery</Text>
                    </Pressable>
                    <Pressable
                      style={[s.uploadCameraBtn, pickingReceipt && s.btnDisabled]}
                      onPress={handleTakeReceiptPhoto}
                      disabled={pickingReceipt}
                    >
                      <Text style={s.uploadCameraBtnText}>Take Photo</Text>
                    </Pressable>
                  </View>
                </View>
              )}

              <Text style={s.modalLabel}>PAYMENT REFERENCE / SLIP NO. (OPTIONAL)</Text>
              <TextInput
                style={s.modalInput}
                value={paymentReference}
                onChangeText={setPaymentReference}
                placeholder="e.g. TXN-984210 / Bank Transfer Ref"
                placeholderTextColor="#9CA3AF"
                maxLength={120}
              />

              <Pressable
                style={[
                  s.modalSubmitBtn,
                  (registering || loadingManagerTeams || !selectedTeamId || (entryFee > 0 && !receiptImageDataUrl)) && s.btnDisabled,
                ]}
                onPress={handleRegisterTeam}
                disabled={registering || loadingManagerTeams || !selectedTeamId}
              >
                {registering ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={s.modalSubmitText}>Submit Registration</Text>
                    <RocketIcon size={15} color="#FFFFFF" />
                  </View>
                )}
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── Modal: View Uploaded Payment Receipt ─────────────────── */}
      <Modal
        visible={Boolean(viewingReceiptReg)}
        transparent
        animationType="fade"
        onRequestClose={() => setViewingReceiptReg(null)}
      >
        <View style={s.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setViewingReceiptReg(null)} />
          <View style={s.modalCard}>
            <View style={s.modalHeader}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={s.modalTitle}>Payment Receipt</Text>
                <Text style={s.receiptModalTeam}>
                  {viewingReceiptReg?.team?.teamName || 'Registered Team'}
                  {viewingReceiptReg?.paymentReference ? ` · Ref: ${viewingReceiptReg.paymentReference}` : ''}
                </Text>
              </View>
              <Pressable onPress={() => setViewingReceiptReg(null)}>
                <CloseIcon size={18} color="#111827" />
              </Pressable>
            </View>
            {Boolean(viewingReceiptReg?.receiptImageUrl) && (
              isPdfReceipt(viewingReceiptReg!.receiptImageUrl) ? (
                <View style={s.fullPdfCard}>
                  <View style={s.fullPdfBadge}>
                    <Text style={s.fullPdfBadgeText}>PDF</Text>
                  </View>
                  <Text style={s.fullPdfTitle}>Bank Slip PDF Receipt</Text>
                  <Text style={s.fullPdfSub}>
                    Open this PDF in your device PDF viewer to verify the payment slip before confirming registration.
                  </Text>
                  <Pressable
                    style={[s.modalSubmitBtn, { width: '100%', marginTop: 14 }, openingPdf && s.btnDisabled]}
                    onPress={() =>
                      handleOpenPdfReceipt(
                        viewingReceiptReg!.receiptImageUrl!,
                        `${viewingReceiptReg?.team?.teamName || 'team'}-receipt.pdf`,
                      )
                    }
                    disabled={openingPdf}
                  >
                    <Text style={s.modalSubmitText}>
                      {openingPdf ? 'Opening PDF…' : 'Open / Save PDF Receipt'}
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <Image
                  source={{ uri: viewingReceiptReg!.receiptImageUrl! }}
                  style={s.fullReceiptImage}
                  resizeMode="contain"
                />
              )
            )}
            <Pressable
              style={[s.modalSubmitBtn, { backgroundColor: '#111827', marginTop: 12 }]}
              onPress={() => setViewingReceiptReg(null)}
            >
              <Text style={s.modalSubmitText}>Close</Text>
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
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
    backgroundColor: '#F3F4F6',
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
  feeBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  feeBannerTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#065F46',
  },
  feeBannerSub: {
    fontSize: 11,
    color: '#047857',
    marginTop: 2,
    lineHeight: 15,
  },
  uploadDropBox: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    padding: 14,
    alignItems: 'center',
    marginBottom: 12,
  },
  uploadDropTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#111827',
  },
  uploadDropSub: {
    fontSize: 10,
    color: '#6B7280',
    marginTop: 2,
    marginBottom: 10,
  },
  uploadBtnRow: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
  },
  uploadPrimaryFileBtn: {
    width: '100%',
    backgroundColor: '#111827',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 8,
  },
  pdfAttachedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#A7F3D0',
  },
  pdfBadge: {
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pdfBadgeText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#B91C1C',
  },
  pdfFileName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#111827',
  },
  pdfFileSub: {
    fontSize: 10,
    color: '#6B7280',
    marginTop: 2,
  },
  pdfPreviewBtn: {
    backgroundColor: '#111827',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  pdfPreviewBtnText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  fullPdfCard: {
    alignItems: 'center',
    padding: 20,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 10,
  },
  fullPdfBadge: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  fullPdfBadgeText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#B91C1C',
  },
  fullPdfTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#111827',
  },
  fullPdfSub: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 17,
    marginTop: 4,
  },
  uploadPickerBtn: {
    flex: 1,
    backgroundColor: '#111827',
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  uploadPickerBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  uploadCameraBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  uploadCameraBtnText: {
    color: '#111827',
    fontSize: 11,
    fontWeight: '700',
  },
  receiptPreviewBox: {
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 12,
    backgroundColor: '#ECFDF5',
    overflow: 'hidden',
    marginBottom: 12,
  },
  receiptPreviewImg: {
    width: '100%',
    height: 150,
    backgroundColor: '#E5E7EB',
  },
  receiptPreviewFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  receiptAttachedText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#065F46',
  },
  receiptChangeLink: {
    fontSize: 11,
    fontWeight: '700',
    color: '#047857',
  },
  receiptRemoveLink: {
    fontSize: 11,
    fontWeight: '700',
    color: '#DC2626',
  },
  receiptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 10,
    padding: 9,
    borderRadius: 8,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  receiptRowTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#111827',
  },
  receiptRowRef: {
    fontSize: 10,
    color: '#6B7280',
    marginTop: 1,
  },
  viewReceiptBtn: {
    backgroundColor: '#111827',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  viewReceiptBtnText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  receiptModalTeam: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 2,
  },
  fullReceiptImage: {
    width: '100%',
    height: 360,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
    marginTop: 8,
  },
  readinessBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  readinessText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  championBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  championIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  championEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    color: '#92400E',
    letterSpacing: 0.7,
  },
  championTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#78350F',
    marginTop: 2,
  },
  miniResultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    gap: 10,
  },
  miniResultTeams: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111827',
  },
  miniResultMeta: {
    fontSize: 11,
    color: '#059669',
    fontWeight: '600',
    marginTop: 2,
  },
  miniResultScore: {
    fontSize: 13,
    fontWeight: '800',
    color: '#111827',
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  resultCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  resultCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  resultMatchDate: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6B7280',
  },
  resultStatusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  resultStatusText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  resultTeamsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
    gap: 10,
  },
  resultTeamName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },
  resultWinnerTeam: {
    fontWeight: '900',
    color: '#065F46',
  },
  resultScoreVal: {
    fontSize: 15,
    fontWeight: '800',
    color: '#111827',
  },
  resultWinnerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ECFDF5',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 8,
  },
  resultWinnerBannerText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#065F46',
    flex: 1,
  },
  resultActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  resultViewBtn: {
    flex: 1,
    backgroundColor: '#111827',
    borderRadius: 8,
    paddingVertical: 9,
    alignItems: 'center',
  },
  resultViewBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  resultEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    paddingVertical: 9,
    paddingHorizontal: 12,
  },
  resultEditBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#111827',
  },
});

