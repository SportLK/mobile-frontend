import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Alert } from '../../utils/alert';
import { apiRequest, errorMessage } from '../../api';
import { toDateInput } from '../../utils/dates';
import { tournamentFormError } from '../../utils/tournamentForm';
import { tournamentService } from '../../services/tournamentService';
import { venueService } from '../../services/venueService';
import { Notification, RoleApplication, Workspace } from '../../types';
import {
  BracketTreeResponse,
  SportType,
  Tournament,
  TournamentFormat,
  TournamentRegistration,
} from '../../types/tournament.types';
import { Venue } from '../../types/venue.types';
import { openVenueInMaps } from '../../utils/mapLinks';
import {
  BackIcon,
  BellIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CloseIcon,
  GridIcon,
  LocationPinIcon,
  LockIcon,
  ShieldCheckIcon,
  TrophyIcon,
  UserIcon,
  UsersIcon,
} from '../../components/AppIcons';
import { ORG_COLORS, orgStyles as s } from './organizerStyles';

// ── 03 / Create Tournament ────────────────────────────────────────────────────
const SPORT_OPTIONS: Array<{ id: SportType; label: string }> = [
  { id: 'FUTSAL', label: 'Futsal' },
  { id: 'CRICKET', label: 'Cricket' },
  { id: 'FOOTBALL', label: 'Football' },
  { id: 'BADMINTON', label: 'Badminton' },
  { id: 'BASKETBALL', label: 'Basketball' },
  { id: 'VOLLEYBALL', label: 'Volleyball' },
];

const FORMAT_OPTIONS: Array<{ id: TournamentFormat; label: string }> = [
  { id: 'KNOCKOUT_SINGLE', label: 'Single elimination' },
  { id: 'ROUND_ROBIN', label: 'Round robin' },
  { id: 'GROUP_AND_KNOCKOUT', label: 'Group + knockout' },
];

export function CreateTournamentView({
  accessToken,
  defaultCity,
  onBack,
  onCreated,
}: {
  accessToken?: string;
  defaultCity?: string;
  onBack: () => void;
  onCreated: (t: Tournament) => void;
}) {
  const today = new Date();
  const nextWeek = new Date(today.getTime() + 7 * 86400000);
  const nextWeekEnd = new Date(today.getTime() + 9 * 86400000);

  const [name, setName] = useState('');
  const [sportType, setSportType] = useState<SportType>('FUTSAL');
  const [description, setDescription] = useState('');
  const [format, setFormat] = useState<TournamentFormat>('KNOCKOUT_SINGLE');
  const [startDate, setStartDate] = useState(toDateInput(nextWeek));
  const [endDate, setEndDate] = useState(toDateInput(nextWeekEnd));
  const [selectedVenueId, setSelectedVenueId] = useState<string>('');
  const [venues, setVenues] = useState<Venue[]>([]);
  const [showVenuesList, setShowVenuesList] = useState(false);
  const [showSportPicker, setShowSportPicker] = useState(false);
  const [showFormatPicker, setShowFormatPicker] = useState(false);
  const [minTeams, setMinTeams] = useState('4');
  const [maxTeams, setMaxTeams] = useState('16');
  const [fee, setFee] = useState('5000');
  const [city, setCity] = useState(defaultCity || 'Colombo');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    venueService
      .getAllVenues()
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) {
          setVenues(list);
          setSelectedVenueId((prev) => prev || list[0].id);
          if (!defaultCity && list[0].city) setCity(list[0].city);
        }
      })
      .catch(() => undefined);
  }, [defaultCity]);

  const selectedVenue = venues.find((v) => v.id === selectedVenueId) || null;
  const sportLabel = SPORT_OPTIONS.find((o) => o.id === sportType)?.label || sportType;
  const formatLabel = FORMAT_OPTIONS.find((o) => o.id === format)?.label || format;

  const handleSave = async () => {
    if (!accessToken) {
      setError('Sign in as a Tournament Organizer to create a tournament.');
      return;
    }
    if (!name.trim()) {
      setError('Please enter a tournament name.');
      return;
    }
    const minN = parseInt(minTeams, 10);
    const maxN = parseInt(maxTeams, 10);
    const problem = tournamentFormError({
      tournamentFormat: format, minTeams: minN, maxTeams: maxN, startDate, endDate,
    });
    if (problem) {
      setError(problem);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const created = await tournamentService.createTournament(accessToken, {
        tournamentName: name.trim(),
        sportType,
        tournamentFormat: format,
        description: description.trim() || undefined,
        startDate: startDate.trim(),
        endDate: endDate.trim(),
        venueId: selectedVenue?.id || undefined,
        city: selectedVenue?.city || city.trim() || undefined,
        minParticipatingTeams: minN,
        maxParticipatingTeams: maxN,
        registrationFee: parseFloat(fee) || 0,
      });
      onCreated(created);
    } catch (err: any) {
      setError(err?.message || 'Could not create tournament.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      style={s.scroll}
      contentContainerStyle={s.scrollContent}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <Pressable style={s.backLinkRow} onPress={onBack}>
        <BackIcon size={15} color={ORG_COLORS.muted} />
        <Text style={s.backLinkText}>Back to tournaments</Text>
      </Pressable>

      <Text style={s.pageTitle}>Create tournament</Text>
      <Text style={s.pageSubtitle}>Set the stage for your next competition.</Text>

      {error && (
        <View style={[s.feedbackBox, s.feedbackBoxErr]}>
          <Text style={[s.feedbackText, s.feedbackTextErr]}>{error}</Text>
        </View>
      )}

      <Text style={s.fieldLabel}>Tournament name</Text>
      <TextInput
        style={s.inputBox}
        value={name}
        onChangeText={setName}
        placeholder="e.g. Colombo Futsal Cup"
        placeholderTextColor={ORG_COLORS.mutedLight}
      />

      <Text style={s.fieldLabel}>Sport</Text>
      <Pressable
        style={s.selectBox}
        onPress={() => setShowSportPicker((v) => !v)}
      >
        <Text style={s.selectBoxText}>{sportLabel}</Text>
        <ChevronDownIcon size={15} color={ORG_COLORS.muted} />
      </Pressable>
      {showSportPicker && (
        <View style={[s.listCard, { marginTop: 6, padding: 8 }]}>
          {SPORT_OPTIONS.map((opt) => (
            <Pressable
              key={opt.id}
              style={{
                paddingVertical: 8,
                paddingHorizontal: 10,
                borderRadius: 8,
                backgroundColor: opt.id === sportType ? ORG_COLORS.oliveBg : 'transparent',
              }}
              onPress={() => {
                setSportType(opt.id);
                setShowSportPicker(false);
              }}
            >
              <Text style={{ fontSize: 13, fontWeight: '600', color: ORG_COLORS.ink }}>
                {opt.label}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      <Text style={s.fieldLabel}>Description</Text>
      <TextInput
        style={s.inputBox}
        value={description}
        onChangeText={setDescription}
        placeholder="Brief competition summary and prizes"
        placeholderTextColor={ORG_COLORS.mutedLight}
      />

      <Text style={s.fieldLabel}>Format</Text>
      <Pressable
        style={s.selectBox}
        onPress={() => setShowFormatPicker((v) => !v)}
      >
        <Text style={s.selectBoxText}>{formatLabel}</Text>
        <ChevronDownIcon size={15} color={ORG_COLORS.muted} />
      </Pressable>
      {showFormatPicker && (
        <View style={[s.listCard, { marginTop: 6, padding: 8 }]}>
          {FORMAT_OPTIONS.map((opt) => (
            <Pressable
              key={opt.id}
              style={{
                paddingVertical: 8,
                paddingHorizontal: 10,
                borderRadius: 8,
                backgroundColor: opt.id === format ? ORG_COLORS.oliveBg : 'transparent',
              }}
              onPress={() => {
                setFormat(opt.id);
                setShowFormatPicker(false);
              }}
            >
              <Text style={{ fontSize: 13, fontWeight: '600', color: ORG_COLORS.ink }}>
                {opt.label}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      <View style={s.rowTwoCol}>
        <View style={{ flex: 1 }}>
          <Text style={s.fieldLabel}>Start date</Text>
          <TextInput
            style={s.inputBox}
            value={startDate}
            onChangeText={setStartDate}
            placeholder="YYYY-MM-DD"
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.fieldLabel}>End date</Text>
          <TextInput
            style={s.inputBox}
            value={endDate}
            onChangeText={setEndDate}
            placeholder="YYYY-MM-DD"
          />
        </View>
      </View>

      <Text style={s.fieldLabel}>Venue</Text>
      <Pressable
        style={s.selectBox}
        onPress={() => setShowVenuesList((v) => !v)}
      >
        <Text style={s.selectBoxText} numberOfLines={1}>
          {selectedVenue
            ? `${selectedVenue.venueName} (${selectedVenue.city})`
            : 'Select a verified SportLK venue'}
        </Text>
        <ChevronDownIcon size={15} color={ORG_COLORS.muted} />
      </Pressable>

      <Pressable onPress={() => setShowVenuesList((v) => !v)}>
        <Text style={s.browseVenuesLink}>
          {showVenuesList ? 'Hide venues' : 'Browse venues'}
        </Text>
      </Pressable>

      {showVenuesList && (
        <View style={[s.listCard, { marginTop: 8, padding: 10 }]}>
          {venues.length === 0 ? (
            <Text style={s.listCardSub}>No venues available yet.</Text>
          ) : (
            venues.map((v) => {
              const active = v.id === selectedVenueId;
              return (
                <Pressable
                  key={v.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingVertical: 9,
                    paddingHorizontal: 10,
                    borderRadius: 8,
                    backgroundColor: active ? ORG_COLORS.oliveBg : 'transparent',
                  }}
                  onPress={() => {
                    setSelectedVenueId(v.id);
                    if (v.city) setCity(v.city);
                    setShowVenuesList(false);
                  }}
                >
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: ORG_COLORS.ink }}>
                      {v.venueName}
                    </Text>
                    <Text style={{ fontSize: 11, color: ORG_COLORS.muted }}>
                      {v.city} · LKR {Number(v.hourlyBaseRate || 0).toLocaleString()}/hr
                    </Text>
                  </View>
                  <Pressable
                    onPress={() =>
                      openVenueInMaps(v, `${v.venueName}, ${v.addressLine}, ${v.city}, Sri Lanka`)
                    }
                  >
                    <LocationPinIcon size={15} color={ORG_COLORS.oliveText} />
                  </Pressable>
                </Pressable>
              );
            })
          )}
        </View>
      )}

      <View style={s.rowTwoCol}>
        <View style={{ flex: 1 }}>
          <Text style={s.fieldLabel}>Minimum teams</Text>
          <TextInput
            style={s.inputBox}
            value={minTeams}
            onChangeText={setMinTeams}
            keyboardType="numeric"
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.fieldLabel}>Maximum teams</Text>
          <TextInput
            style={s.inputBox}
            value={maxTeams}
            onChangeText={setMaxTeams}
            keyboardType="numeric"
          />
        </View>
      </View>

      <Text style={s.fieldLabel}>Registration fee LKR</Text>
      <TextInput
        style={s.inputBox}
        value={fee}
        onChangeText={setFee}
        keyboardType="numeric"
      />

      <Pressable
        style={[s.navyPrimaryBtn, { marginTop: 22 }, submitting && { opacity: 0.6 }]}
        disabled={submitting}
        onPress={handleSave}
      >
        {submitting ? (
          <ActivityIndicator size="small" color="#FFFFFF" />
        ) : (
          <Text style={s.navyPrimaryText}>Create tournament</Text>
        )}
      </Pressable>
    </ScrollView>
  );
}

// ── 04 / Participating Teams ──────────────────────────────────────────────────
export function ParticipatingTeamsView({
  tournament,
  accessToken,
  onBack,
  onOpenBrackets,
  onUpdated,
}: {
  tournament: Tournament;
  accessToken?: string;
  onBack: () => void;
  onOpenBrackets: () => void;
  onUpdated: () => void;
}) {
  const [registrations, setRegistrations] = useState<TournamentRegistration[]>(
    tournament.registrations || [],
  );
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [viewingReceipt, setViewingReceipt] = useState<TournamentRegistration | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  const loadRegistrations = useCallback(async () => {
    try {
      const list = await tournamentService.getTournamentRegistrations(tournament.id, accessToken);
      if (Array.isArray(list)) setRegistrations(list);
    } catch (error) {
      setFeedback({ text: errorMessage(error, 'Could not load the registrations.'), isError: true });
    } finally {
      setLoading(false);
    }
  }, [tournament.id, accessToken]);

  useEffect(() => {
    void loadRegistrations();
  }, [loadRegistrations]);

  const confirmTeam = async (reg: TournamentRegistration) => {
    if (!accessToken) return;
    setUpdatingId(reg.id);
    setFeedback(null);
    try {
      await tournamentService.updateRegistrationStatus(
        accessToken,
        tournament.id,
        reg.id,
        'CONFIRMED',
      );
      await loadRegistrations();
      onUpdated();
      setFeedback({ text: `${reg.team?.teamName || 'Team'} confirmed.` });
    } catch (err: any) {
      setFeedback({ text: err?.message || 'Could not confirm entry.', isError: true });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleGenerateBracket = async () => {
    if (!accessToken) return;
    setGenerating(true);
    setFeedback(null);
    try {
      await tournamentService.generateBracket(accessToken, tournament.id, {
        seedRandomly: true,
      });
      onUpdated();
      onOpenBrackets();
    } catch (err: any) {
      setFeedback({
        text: err?.message || 'Confirm enough participating teams before generating bracket.',
        isError: true,
      });
    } finally {
      setGenerating(false);
    }
  };

  const confirmedCount = registrations.filter(
    (r) => r.registrationStatus === 'CONFIRMED',
  ).length;
  const pendingCount = registrations.filter(
    (r) => r.registrationStatus === 'PAYMENT_PENDING',
  ).length;
  const feeText = `LKR ${Number(tournament.registrationFee || 0).toLocaleString()}`;

  return (
    <ScrollView
      style={s.scroll}
      contentContainerStyle={s.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <Pressable style={s.backLinkRow} onPress={onBack}>
        <BackIcon size={15} color={ORG_COLORS.muted} />
        <Text style={s.backLinkText}>Back to tournaments</Text>
      </Pressable>

      <Text style={s.pageTitle}>Participating teams</Text>
      <Text style={s.pageSubtitle}>
        {tournament.tournamentName} · {registrations.length} registered teams
      </Text>

      <View style={s.kpiRow}>
        <View style={s.kpiBox}>
          <Text style={s.kpiVal}>{registrations.length}</Text>
          <Text style={s.kpiLbl}>Registered</Text>
        </View>
        <View style={s.kpiBox}>
          <Text style={s.kpiVal}>{confirmedCount}</Text>
          <Text style={s.kpiLbl}>Confirmed</Text>
        </View>
        <View style={s.kpiBox}>
          <Text style={s.kpiVal}>{pendingCount}</Text>
          <Text style={s.kpiLbl}>Pending</Text>
        </View>
      </View>

      {feedback && (
        <View style={[s.feedbackBox, feedback.isError && s.feedbackBoxErr]}>
          <Text style={[s.feedbackText, feedback.isError && s.feedbackTextErr]}>
            {feedback.text}
          </Text>
        </View>
      )}

      {loading ? (
        <ActivityIndicator size="small" color={ORG_COLORS.navy} style={{ marginVertical: 20 }} />
      ) : registrations.length === 0 ? (
        <View style={s.listCard}>
          <Text style={s.listCardTitle}>No registered teams yet</Text>
          <Text style={s.listCardSub}>
            Teams registered by Team Managers will appear here for review and confirmation.
          </Text>
        </View>
      ) : (
        registrations.map((reg) => {
          const isConfirmed = reg.registrationStatus === 'CONFIRMED';
          const isPending = reg.registrationStatus === 'PAYMENT_PENDING';
          return (
            <View key={reg.id} style={s.listCard}>
              <View style={s.listCardTop}>
                <Text style={s.listCardTitle} numberOfLines={1}>
                  {reg.team?.teamName || 'Registered Team'}
                </Text>
                <View
                  style={[
                    s.statusMiniPill,
                    {
                      backgroundColor: isConfirmed
                        ? ORG_COLORS.olivePill
                        : isPending
                        ? ORG_COLORS.amberBg
                        : ORG_COLORS.roseBg,
                    },
                  ]}
                >
                  <Text
                    style={[
                      s.statusMiniText,
                      {
                        color: isConfirmed
                          ? ORG_COLORS.oliveText
                          : isPending
                          ? ORG_COLORS.amberText
                          : ORG_COLORS.roseText,
                      },
                    ]}
                  >
                    {isConfirmed ? 'Confirmed' : isPending ? 'Pending' : 'Disqualified'}
                  </Text>
                </View>
              </View>
              <Text style={s.listCardSub}>
                {feeText} ·{' '}
                {reg.paymentReference
                  ? `Ref ${reg.paymentReference}`
                  : reg.receiptImageUrl || reg.hasReceipt
                  ? 'Receipt uploaded'
                  : isConfirmed
                  ? 'Payment received'
                  : 'Awaiting organizer review'}
              </Text>

              {(isPending || Boolean(reg.receiptImageUrl)) && (
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                  {isPending && (
                    <Pressable
                      style={s.outlineBtnSelf}
                      disabled={updatingId === reg.id}
                      onPress={() => void confirmTeam(reg)}
                    >
                      <Text style={s.outlineBtnText}>
                        {updatingId === reg.id ? 'Confirming...' : 'Confirm entry'}
                      </Text>
                    </Pressable>
                  )}
                  {Boolean(reg.receiptImageUrl) && (
                    <Pressable
                      style={s.outlineBtnSelf}
                      onPress={() => setViewingReceipt(reg)}
                    >
                      <Text style={s.outlineBtnText}>View receipt</Text>
                    </Pressable>
                  )}
                </View>
              )}
            </View>
          );
        })
      )}

      <Pressable
        style={[
          s.navyPrimaryBtn,
          { alignSelf: 'flex-start', marginTop: 8 },
          generating && { opacity: 0.6 },
        ]}
        disabled={generating}
        onPress={handleGenerateBracket}
      >
        <Text style={s.navyPrimaryText}>
          {generating ? 'Generating...' : 'Generate bracket'}
        </Text>
      </Pressable>

      {/* Receipt Preview Modal */}
      <Modal
        visible={Boolean(viewingReceipt)}
        transparent
        animationType="fade"
        onRequestClose={() => setViewingReceipt(null)}
      >
        <View style={s.modalBackdrop}>
          <Pressable style={{ flex: 1 }} onPress={() => setViewingReceipt(null)} />
          <View style={s.modalCard}>
            <View style={[s.listCardTop, { marginBottom: 12 }]}>
              <Text style={s.listCardTitle}>Payment Receipt</Text>
              <Pressable onPress={() => setViewingReceipt(null)}>
                <CloseIcon size={18} color={ORG_COLORS.ink} />
              </Pressable>
            </View>
            {viewingReceipt?.receiptImageUrl?.startsWith('data:application/pdf') ? (
              <Pressable
                style={s.navyPrimaryBtn}
                onPress={() => Linking.openURL(viewingReceipt.receiptImageUrl || '')}
              >
                <Text style={s.navyPrimaryText}>Open PDF Receipt</Text>
              </Pressable>
            ) : viewingReceipt?.receiptImageUrl ? (
              <Image
                source={{ uri: viewingReceipt.receiptImageUrl }}
                style={{ width: '100%', height: 320, borderRadius: 12, backgroundColor: '#F1F5F9' }}
                resizeMode="contain"
              />
            ) : null}
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

// ── 05 / Tournament Bracket ───────────────────────────────────────────────────
export function BracketView({
  tournament,
  accessToken,
  onBack,
  onManageSchedule,
  onUpdated,
}: {
  tournament: Tournament;
  accessToken?: string;
  onBack: () => void;
  onManageSchedule: () => void;
  onUpdated: () => void;
}) {
  const [tree, setTree] = useState<BracketTreeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [advancingId, setAdvancingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  const loadTree = useCallback(async () => {
    try {
      const data = await tournamentService.getBracketTree(tournament.id);
      setTree(data);
    } catch {
      setTree(null);
    } finally {
      setLoading(false);
    }
  }, [tournament.id]);

  useEffect(() => {
    void loadTree();
  }, [loadTree]);

  const handleGenerate = async () => {
    if (!accessToken) return;
    setGenerating(true);
    setFeedback(null);
    try {
      await tournamentService.generateBracket(accessToken, tournament.id, {
        seedRandomly: true,
      });
      await loadTree();
      onUpdated();
      setFeedback({ text: 'Bracket generated and matches scheduled.' });
    } catch (err: any) {
      setFeedback({
        text: err?.message || 'Confirm required teams before generating bracket.',
        isError: true,
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleAdvance = async (bracketId: string, winnerId: string, name: string) => {
    if (!accessToken) return;
    setAdvancingId(bracketId);
    setFeedback(null);
    try {
      await tournamentService.advanceMatchWinner(
        accessToken,
        tournament.id,
        bracketId,
        winnerId,
      );
      await loadTree();
      onUpdated();
      setFeedback({ text: `${name} advanced.` });
    } catch (err: any) {
      setFeedback({ text: err?.message || 'Could not advance winner.', isError: true });
    } finally {
      setAdvancingId(null);
    }
  };

  const confirmedCount =
    tournament.confirmedTeamsCount ??
    tournament.registrations?.filter((r) => r.registrationStatus === 'CONFIRMED').length ??
    0;

  return (
    <ScrollView
      style={s.scroll}
      contentContainerStyle={s.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <Pressable style={s.backLinkRow} onPress={onBack}>
        <BackIcon size={15} color={ORG_COLORS.muted} />
        <Text style={s.backLinkText}>Back to tournaments</Text>
      </Pressable>

      <Text style={s.pageTitle}>Tournament bracket</Text>
      <Text style={s.pageSubtitle}>
        {tournament.tournamentName} · {tournament.tournamentFormat.replace(/_/g, ' ')}
      </Text>

      {feedback && (
        <View style={[s.feedbackBox, feedback.isError && s.feedbackBoxErr]}>
          <Text style={[s.feedbackText, feedback.isError && s.feedbackTextErr]}>
            {feedback.text}
          </Text>
        </View>
      )}

      <View style={s.listCard}>
        <Text style={[s.listCardSub, { marginBottom: 12 }]}>
          Preview bracket for {confirmedCount} confirmed team{confirmedCount === 1 ? '' : 's'}.
        </Text>
        <Pressable
          style={[s.navyPrimaryBtn, { alignSelf: 'flex-start' }, generating && { opacity: 0.6 }]}
          disabled={generating}
          onPress={handleGenerate}
        >
          <Text style={s.navyPrimaryText}>
            {generating ? 'Generating...' : 'Generate bracket'}
          </Text>
        </Pressable>
      </View>

      {loading ? (
        <ActivityIndicator size="small" color={ORG_COLORS.navy} style={{ marginVertical: 20 }} />
      ) : !tree?.rounds?.length ? (
        <View style={s.listCard}>
          <Text style={s.listCardTitle}>No bracket rounds yet</Text>
          <Text style={s.listCardSub}>
            Confirm participating teams and tap Generate bracket to seed matches.
          </Text>
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
          {tree.rounds.map((round) => (
            <View key={round.roundNumber} style={s.roundColumn}>
              <Text style={s.eyebrowMuted}>{round.roundName}</Text>
              {round.matches.map((node) => {
                const t1Winner = Boolean(node.winner && node.winner.id === node.team1?.id);
                const t2Winner = Boolean(node.winner && node.winner.id === node.team2?.id);
                const s1 = node.match?.score?.homeTeamScoreDisplay ?? '-';
                const s2 = node.match?.score?.awayTeamScoreDisplay ?? '-';
                return (
                  <View key={node.bracketId} style={s.bracketCard}>
                    <Pressable
                      disabled={!node.team1 || Boolean(node.winner) || advancingId === node.bracketId}
                      onPress={() =>
                        node.team1 &&
                        !node.winner &&
                        void handleAdvance(node.bracketId, node.team1.id, node.team1.name)
                      }
                      style={s.bracketTeamRow}
                    >
                      <Text
                        style={[s.bracketTeamName, t1Winner && s.bracketTeamWinner]}
                        numberOfLines={1}
                      >
                        {node.team1?.name || 'TBD'}
                      </Text>
                      <Text style={[s.bracketScore, t1Winner && s.bracketTeamWinner]}>{s1}</Text>
                    </Pressable>

                    <Pressable
                      disabled={!node.team2 || Boolean(node.winner) || advancingId === node.bracketId}
                      onPress={() =>
                        node.team2 &&
                        !node.winner &&
                        void handleAdvance(node.bracketId, node.team2.id, node.team2.name)
                      }
                      style={s.bracketTeamRow}
                    >
                      <Text
                        style={[s.bracketTeamName, t2Winner && s.bracketTeamWinner]}
                        numberOfLines={1}
                      >
                        {node.team2?.name || 'TBD'}
                      </Text>
                      <Text style={[s.bracketScore, t2Winner && s.bracketTeamWinner]}>{s2}</Text>
                    </Pressable>

                    {node.match?.scheduledStartTime && (
                      <Text style={[s.listCardSub, { fontSize: 11, marginTop: 6 }]}>
                        {new Date(node.match.scheduledStartTime).toLocaleDateString('en-GB', {
                          day: '2-digit',
                          month: 'short',
                        })}{' '}
                        ·{' '}
                        {new Date(node.match.scheduledStartTime).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </Text>
                    )}
                  </View>
                );
              })}
            </View>
          ))}
        </ScrollView>
      )}

      <Pressable style={s.outlineBtnSelf} onPress={onManageSchedule}>
        <Text style={s.outlineBtnText}>Manage match schedule</Text>
      </Pressable>
    </ScrollView>
  );
}

// ── 08 / Notifications ────────────────────────────────────────────────────────
export function NotificationsView({
  notifications,
  setNotifications,
  onMarkAll,
  accessToken,
  onBack,
}: {
  notifications: Notification[];
  setNotifications: React.Dispatch<React.SetStateAction<Notification[]>>;
  onMarkAll: () => void;
  accessToken?: string;
  onBack: () => void;
}) {
  return (
    <ScrollView
      style={s.scroll}
      contentContainerStyle={s.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <Pressable style={s.backLinkRow} onPress={onBack}>
        <BackIcon size={15} color={ORG_COLORS.muted} />
        <Text style={s.backLinkText}>Back</Text>
      </Pressable>

      <Text style={s.pageTitle}>You’re up to date.</Text>
      <Text style={s.pageSubtitle}>Team, tournament and match updates.</Text>

      <Pressable style={[s.outlineBtnSelf, { marginBottom: 14 }]} onPress={onMarkAll}>
        <Text style={s.outlineBtnText}>Mark all as read</Text>
      </Pressable>

      {notifications.length === 0 ? (
        <View style={s.listCard}>
          <Text style={s.listCardTitle}>No notifications yet</Text>
          <Text style={s.listCardSub}>
            Registration requests, approvals, and match updates will appear here.
          </Text>
        </View>
      ) : (
        notifications.map((n, index) => (
          <Pressable
            key={n.id}
            style={s.quickActionRow}
            onPress={() => {
              setNotifications((items) =>
                items.map((it) => (it.id === n.id ? { ...it, unread: false } : it)),
              );
              if (accessToken) {
                apiRequest(`/notifications/${n.id}/read`, { method: 'PATCH' }, accessToken).catch(
                  () => undefined,
                );
              }
            }}
          >
            <View style={s.softIconCircle}>
              {index % 3 === 0 ? (
                <TrophyIcon size={16} color={ORG_COLORS.ink} />
              ) : index % 3 === 1 ? (
                <UsersIcon size={16} color={ORG_COLORS.ink} />
              ) : (
                <ShieldCheckIcon size={16} color={ORG_COLORS.ink} />
              )}
            </View>
            <View style={s.quickActionCopy}>
              <Text style={[s.quickActionTitle, n.unread && { fontWeight: '800' }]}>
                {n.title}
              </Text>
              <Text style={s.quickActionSub} numberOfLines={2}>
                {n.body} · {n.ago}
              </Text>
            </View>
            <ChevronRightIcon size={15} color={ORG_COLORS.mutedLight} />
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

// ── 09 / Settings ─────────────────────────────────────────────────────────────
export function SettingsView({
  workspaceSubtitle = 'Tournament Organizer workspace active',
  onEditProfile,
  onSwitchWorkspace,
  onApplyWorkspace,
  onSignOut,
}: {
  workspaceSubtitle?: string;
  onEditProfile: () => void;
  onSwitchWorkspace: () => void;
  onApplyWorkspace: () => void;
  onSignOut: () => void;
}) {
  const [pushEnabled, setPushEnabled] = useState(true);

  return (
    <ScrollView
      style={s.scroll}
      contentContainerStyle={s.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <Text style={s.pageTitle}>Settings</Text>
      <Text style={s.pageSubtitle}>Your game. Your preferences.</Text>

      <Pressable style={s.quickActionRow} onPress={onEditProfile}>
        <View style={s.softIconCircle}>
          <UserIcon size={17} color={ORG_COLORS.ink} />
        </View>
        <View style={s.quickActionCopy}>
          <Text style={s.quickActionTitle}>Edit profile</Text>
          <Text style={s.quickActionSub}>Personal details and sports interests</Text>
        </View>
        <ChevronRightIcon size={15} color={ORG_COLORS.mutedLight} />
      </Pressable>

      <Pressable style={s.quickActionRow} onPress={onSwitchWorkspace}>
        <View style={s.softIconCircle}>
          <GridIcon size={17} color={ORG_COLORS.ink} />
        </View>
        <View style={s.quickActionCopy}>
          <Text style={s.quickActionTitle}>Switch workspace</Text>
          <Text style={s.quickActionSub}>{workspaceSubtitle}</Text>
        </View>
        <ChevronRightIcon size={15} color={ORG_COLORS.mutedLight} />
      </Pressable>

      <Pressable style={s.quickActionRow} onPress={onApplyWorkspace}>
        <View style={s.softIconCircle}>
          <ShieldCheckIcon size={17} color={ORG_COLORS.ink} />
        </View>
        <View style={s.quickActionCopy}>
          <Text style={s.quickActionTitle}>Apply for a workspace</Text>
          <Text style={s.quickActionSub}>Team Manager or Tournament Organizer</Text>
        </View>
        <ChevronRightIcon size={15} color={ORG_COLORS.mutedLight} />
      </Pressable>

      <View style={s.settingsGroupCard}>
        <Pressable
          style={s.settingsGroupRow}
          onPress={() => setPushEnabled((v) => !v)}
        >
          <Text style={s.settingsGroupLabel}>Push notifications</Text>
          <View style={[s.checkboxBox, pushEnabled && s.checkboxBoxChecked]}>
            {pushEnabled && <CheckIcon size={12} color={ORG_COLORS.ink} />}
          </View>
        </Pressable>

        <View style={s.settingsGroupDivider} />

        <Pressable
          style={s.settingsGroupRow}
          onPress={() =>
            Alert.alert(
              'Privacy & data',
              'Your SportLK organizer tournaments, match schedules, and live score updates are stored securely in real time.',
            )
          }
        >
          <Text style={s.settingsGroupLabel}>Privacy & data</Text>
          <ChevronRightIcon size={14} color={ORG_COLORS.mutedLight} />
        </Pressable>

        <View style={s.settingsGroupDivider} />

        <Pressable
          style={s.settingsGroupRow}
          onPress={() =>
            Alert.alert(
              'Account deletion',
              'Contact support@sportlk.lk to schedule permanent account deletion.',
            )
          }
        >
          <Text style={s.settingsGroupLabel}>Request account deletion</Text>
          <ChevronRightIcon size={14} color={ORG_COLORS.mutedLight} />
        </Pressable>
      </View>

      <Pressable style={s.outlineBtnSelf} onPress={onSignOut}>
        <Text style={s.outlineBtnText}>Sign out</Text>
      </Pressable>
    </ScrollView>
  );
}

// ── 10 / Switch Workspace ─────────────────────────────────────────────────────
export function SwitchWorkspaceView({
  roles,
  activeWorkspace,
  applications,
  userEmail,
  onSelectWorkspace,
  onApplyRole,
  onBack,
}: {
  roles: Workspace[];
  activeWorkspace: Workspace;
  applications: RoleApplication[];
  userEmail?: string;
  onSelectWorkspace: (w: Workspace) => void;
  onApplyRole: (role: Exclude<Workspace, 'player'>) => void;
  onBack: () => void;
}) {
  const items: Array<{
    key: Workspace;
    label: string;
    subtitle: string;
  }> = [
    {
      key: 'player',
      label: 'Player',
      subtitle: 'Your default workspace',
    },
    {
      key: 'team_manager',
      label: 'Team Manager',
      subtitle: roles.includes('team_manager')
        ? `Approved · ${userEmail || 'Active squad role'}`
        : 'Apply to unlock Team Manager',
    },
    {
      key: 'organizer',
      label: 'Tournament Organizer',
      subtitle: roles.includes('organizer')
        ? `Approved · ${userEmail || 'Active organizer role'}`
        : 'Apply to unlock Tournament Organizer',
    },
  ];

  return (
    <ScrollView
      style={s.scroll}
      contentContainerStyle={s.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <Pressable style={s.backLinkRow} onPress={onBack}>
        <BackIcon size={15} color={ORG_COLORS.muted} />
        <Text style={s.backLinkText}>Back</Text>
      </Pressable>

      <Text style={s.pageTitle}>Your account. Your roles.</Text>
      <Text style={s.pageSubtitle}>Choose an approved workspace.</Text>

      {items.map((item) => {
        const hasRole = item.key === 'player' || roles.includes(item.key);
        const isActive = activeWorkspace === item.key;
        const pendingApp = applications.find((a) => a.role === item.key);
        return (
          <Pressable
            key={item.key}
            style={[s.workspaceCardItem, isActive && s.workspaceCardActive]}
            onPress={() => {
              if (hasRole) {
                onSelectWorkspace(item.key);
              } else if (item.key !== 'player') {
                onApplyRole(item.key);
              }
            }}
          >
            <View
              style={
                item.key === 'player' ? s.softIconCircle : s.softIconCircleSlate
              }
            >
              {item.key === 'player' ? (
                <UserIcon size={17} color={ORG_COLORS.ink} />
              ) : item.key === 'team_manager' ? (
                <UsersIcon size={17} color={ORG_COLORS.ink} />
              ) : (
                <TrophyIcon size={17} color={ORG_COLORS.ink} />
              )}
            </View>
            <View style={s.quickActionCopy}>
              <Text style={s.quickActionTitle}>{item.label}</Text>
              <Text style={s.quickActionSub} numberOfLines={1}>
                {hasRole
                  ? item.subtitle
                  : pendingApp
                  ? `${pendingApp.status} application`
                  : item.subtitle}
              </Text>
            </View>
            {isActive ? (
              <View style={s.activeBadgePill}>
                <Text style={s.activeBadgeText}>Active</Text>
              </View>
            ) : hasRole ? (
              <ChevronRightIcon size={16} color={ORG_COLORS.mutedLight} />
            ) : (
              <LockIcon size={15} color={ORG_COLORS.mutedLight} />
            )}
          </Pressable>
        );
      })}

      <Text style={[s.pageSubtitle, { marginTop: 12 }]}>
        Switch between your approved roles anytime without signing out.
      </Text>
    </ScrollView>
  );
}
