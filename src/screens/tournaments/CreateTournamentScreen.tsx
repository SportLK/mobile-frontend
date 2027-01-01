import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,  Text,
  TextInput,
  View,
} from 'react-native';
import { Alert } from '../../utils/alert';
import { toDateInput } from '../../utils/dates';
import { tournamentFormError } from '../../utils/tournamentForm';
import { useAuth } from '../../context/AuthContext';
import { tournamentService } from '../../services/tournamentService';
import { SportType, Tournament, TournamentFormat } from '../../types/tournament.types';
import { Venue } from '../../types/venue.types';
import { formatCoordinates, openVenueInMaps } from '../../utils/mapLinks';
import {
  BackIcon,
  CompassIcon,
  LocationPinIcon,
  MapViewIcon,
  RefreshIcon,
  RocketIcon,
  SportIcon,
  TrophyIcon,
  ZapIcon,
} from '../../components/AppIcons';
import { ImageField } from '../../components/ImageField';
import { themedStyles, useColors } from '../../theme/theme';

interface Props {
  onBack: () => void;
  onCreateSuccess: (tournament: Tournament) => void;
}

const SPORTS_LIST: { id: SportType; label: string }[] = [
  { id: 'CRICKET', label: 'Cricket' },
  { id: 'FOOTBALL', label: 'Football' },
  { id: 'BADMINTON', label: 'Badminton' },
  { id: 'BASKETBALL', label: 'Basketball' },
  { id: 'VOLLEYBALL', label: 'Volleyball' },
];

const FORMAT_OPTIONS: { id: TournamentFormat; title: string; subtitle: string }[] = [
  {
    id: 'KNOCKOUT_SINGLE',
    title: 'Single Elimination (Knockout)',
    subtitle: 'Loser is eliminated immediately each round',
  },
  {
    id: 'ROUND_ROBIN',
    title: 'Round Robin (League)',
    subtitle: 'Every team plays against all other teams',
  },
  {
    id: 'GROUP_AND_KNOCKOUT',
    title: 'Group Stage + Knockout',
    subtitle: 'Group round-robin followed by knockout playoffs',
  },
];

const TEAM_CAPACITY_PRESETS = [4, 8, 16, 32];

export default function CreateTournamentScreen({ onBack, onCreateSuccess }: Props) {
  const s = useStyles();
  const colors = useColors();
  const { accessToken, userCity } = useAuth();

  const [submitting, setSubmitting] = useState(false);
  const [loadingVenues, setLoadingVenues] = useState(false);
  const [venueError, setVenueError] = useState<string | null>(null);
  const [venues, setVenues] = useState<Venue[]>([]);
  const [venueSearch, setVenueSearch] = useState('');
  const [matchSportOnly, setMatchSportOnly] = useState(false);

  // Form State
  const [tournamentName, setTournamentName] = useState('');
  const [sportType, setSportType] = useState<SportType>('FOOTBALL');
  const [tournamentFormat, setTournamentFormat] = useState<TournamentFormat>('KNOCKOUT_SINGLE');
  const [minTeams, setMinTeams] = useState('4');
  const [maxTeams, setMaxTeams] = useState('16');
  const [registrationFee, setRegistrationFee] = useState('5000');
  const [prizePool, setPrizePool] = useState('');

  // Dates
  const today = new Date();
  const nextMonth = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);
  const nextMonthEnd = new Date(today.getTime() + 35 * 24 * 60 * 60 * 1000);
  const deadlineDate = new Date(today.getTime() + 20 * 24 * 60 * 60 * 1000);

  const [startDate, setStartDate] = useState(toDateInput(nextMonth));
  const [endDate, setEndDate] = useState(toDateInput(nextMonthEnd));
  const [startTime, setStartTime] = useState('');
  const [banner, setBanner] = useState('');
  const [registrationDeadline, setRegistrationDeadline] = useState(toDateInput(deadlineDate));

  // Venue & City
  const [city, setCity] = useState(userCity || 'Colombo');
  const [selectedVenueId, setSelectedVenueId] = useState<string | null>(null);

  // Description & Rules
  const [description, setDescription] = useState('');
  const [rules, setRules] = useState('');

  // Load active venues from backend database
  const loadVenues = useCallback(async () => {
    try {
      setLoadingVenues(true);
      setVenueError(null);
      const liveVenues = await tournamentService.getVenues();
      setVenues(Array.isArray(liveVenues) ? liveVenues : []);
    } catch (err: any) {
      setVenues([]);
      setVenueError(err?.message || 'Unable to load venues from the server.');
    } finally {
      setLoadingVenues(false);
    }
  }, []);

  useEffect(() => {
    loadVenues();
  }, [loadVenues]);

  const sportMatchingCount = useMemo(
    () =>
      venues.filter((v) =>
        v.facilities?.some((f) => String(f.sportType).toUpperCase() === sportType),
      ).length,
    [venues, sportType],
  );

  const filteredVenues = useMemo(() => {
    const q = venueSearch.trim().toLowerCase();
    return venues.filter((v) => {
      if (matchSportOnly) {
        const supportsSport = v.facilities?.some(
          (f) => String(f.sportType).toUpperCase() === sportType,
        );
        if (!supportsSport) return false;
      }
      if (!q) return true;
      const haystack = [v.venueName, v.addressLine, v.city, v.district, v.province]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [venues, venueSearch, matchSportOnly, sportType]);

  const selectedVenue = useMemo(
    () => venues.find((v) => v.id === selectedVenueId) || null,
    [venues, selectedVenueId],
  );

  const handleToggleVenue = (v: Venue) => {
    if (selectedVenueId === v.id) {
      setSelectedVenueId(null);
    } else {
      setSelectedVenueId(v.id);
      if (v.city) {
        setCity(v.city);
      }
    }
  };

  const handleSubmit = async () => {
    const trimmedName = tournamentName.trim();
    if (trimmedName.length < 3) {
      Alert.alert('Required Field', 'Please enter a tournament name (at least 3 characters).');
      return;
    }

    const minNum = parseInt(minTeams, 10);
    const maxNum = parseInt(maxTeams, 10);

    const problem = tournamentFormError({
      tournamentFormat, minTeams: minNum, maxTeams: maxNum, startDate, endDate, startTime, registrationDeadline,
    });
    if (problem) {
      Alert.alert('Check the tournament details', problem);
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        tournamentName: trimmedName,
        sportType,
        tournamentFormat,
        minParticipatingTeams: minNum,
        maxParticipatingTeams: maxNum,
        registrationFee: parseFloat(registrationFee) || 0,
        prizePool: prizePool.trim() || undefined,
        startDate,
        endDate,
        registrationDeadline: registrationDeadline || undefined,
        startTime: startTime.trim() || undefined,
        bannerImageUrl: banner || undefined,
        venueId: selectedVenueId || undefined,
        city: city.trim() || undefined,
        description: description.trim() || undefined,
        rules: rules.trim() || undefined,
      };

      if (!accessToken) {
        Alert.alert('Authentication Required', 'Please log in to publish a tournament.');
        return;
      }

      const created = await tournamentService.createTournament(accessToken, payload);
      Alert.alert(
        'Tournament Published!',
        `"${trimmedName}" is now open for registrations and live in the tournament directory.`,
        [
          {
            text: 'Done',
            onPress: () => onCreateSuccess(created),
          },
        ],
      );
    } catch (err: any) {
      Alert.alert('Creation Failed', err?.message || 'Could not publish tournament.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={s.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* ── Top Header ────────────────────────────────────────────── */}
      <View style={s.topBar}>
        <Pressable style={s.backBtn} onPress={onBack} hitSlop={8} accessibilityLabel="Go back">
          <BackIcon size={18} color={colors.text} />
        </Pressable>
        <View style={s.headerTitleWrap}>
          <Text style={s.screenTitle}>Create Tournament</Text>
          <Text style={s.screenSubtitle}>Open to teams as soon as you publish</Text>
        </View>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        contentContainerStyle={s.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Banner */}
        <View style={s.bannerCard}>
          <View style={s.bannerBadge}>
            <Text style={s.bannerBadgeText}>NEW TOURNAMENT</Text>
          </View>
          <Text style={s.bannerTitle}>Launch Your Championship</Text>
          <Text style={s.bannerDesc}>
            Configure competition rules, bracket format, venue, and team entry criteria.
            Registered teams will appear in your organizer workspace immediately.
          </Text>
        </View>

        {/* ── SECTION 1: Basic Information ────────────────────────── */}
        <View style={s.sectionCard}>
          <Text style={s.sectionHeader}>1. BASIC INFORMATION</Text>

          <Text style={s.label}>IMAGE</Text>
          <ImageField kind="banner" value={banner} onChange={setBanner} />

          <Text style={s.label}>TOURNAMENT NAME *</Text>
          <TextInput
            style={s.input}
            placeholder="e.g. Colombo Premier Futsal Championship 2026"
            placeholderTextColor={colors.faint}
            value={tournamentName}
            onChangeText={setTournamentName}
          />

          <Text style={s.label}>SPORT DISCIPLINE *</Text>
          <View style={s.sportChipGrid}>
            {SPORTS_LIST.map((sp) => {
              const active = sportType === sp.id;
              return (
                <Pressable
                  key={sp.id}
                  style={[s.sportChip, active && s.sportChipActive]}
                  onPress={() => setSportType(sp.id)}
                >
                  <SportIcon sport={sp.id} size={15} color={colors.text} />
                  <Text style={[s.sportLabel, active && s.sportLabelActive]}>{sp.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={s.label}>TOURNAMENT FORMAT *</Text>
          <View style={s.formatList}>
            {FORMAT_OPTIONS.map((f) => {
              const active = tournamentFormat === f.id;
              return (
                <Pressable
                  key={f.id}
                  style={[s.formatCard, active && s.formatCardActive]}
                  onPress={() => setTournamentFormat(f.id)}
                >
                  <View style={s.formatHeader}>
                    {f.id === 'KNOCKOUT_SINGLE' ? (
                      <ZapIcon size={19} color={colors.text} />
                    ) : f.id === 'ROUND_ROBIN' ? (
                      <RefreshIcon size={19} color={colors.text} />
                    ) : (
                      <TrophyIcon size={19} color={colors.text} />
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={[s.formatTitle, active && s.formatTitleActive]}>
                        {f.title}
                      </Text>
                      <Text style={s.formatDesc}>{f.subtitle}</Text>
                    </View>
                    <View style={[s.radioCircle, active && s.radioCircleActive]}>
                      {active && <View style={s.radioDot} />}
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* ── SECTION 2: Capacity & Economics ─────────────────────── */}
        <View style={s.sectionCard}>
          <Text style={s.sectionHeader}>2. CAPACITY & ENTRY ECONOMICS</Text>

          <Text style={s.label}>MAX PARTICIPATING TEAMS *</Text>
          <View style={s.presetRow}>
            {TEAM_CAPACITY_PRESETS.map((count) => {
              const active = maxTeams === count.toString();
              return (
                <Pressable
                  key={count}
                  style={[s.presetPill, active && s.presetPillActive]}
                  onPress={() => setMaxTeams(count.toString())}
                >
                  <Text style={[s.presetText, active && s.presetTextActive]}>
                    {count} Teams
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={s.twoColRow}>
            <View style={s.col}>
              <Text style={s.label}>MIN TEAMS</Text>
              <TextInput
                style={s.input}
                keyboardType="numeric"
                value={minTeams}
                onChangeText={setMinTeams}
              />
            </View>
            <View style={s.col}>
              <Text style={s.label}>MAX TEAMS</Text>
              <TextInput
                style={s.input}
                keyboardType="numeric"
                value={maxTeams}
                onChangeText={setMaxTeams}
              />
            </View>
          </View>

          <View style={s.twoColRow}>
            <View style={s.col}>
              <Text style={s.label}>ENTRY FEE (LKR)</Text>
              <TextInput
                style={s.input}
                placeholder="0"
                placeholderTextColor={colors.faint}
                keyboardType="numeric"
                value={registrationFee}
                onChangeText={setRegistrationFee}
              />
            </View>
            <View style={s.col}>
              <Text style={s.label}>PRIZE POOL</Text>
              <TextInput
                style={s.input}
                placeholder="e.g. LKR 100,000"
                placeholderTextColor={colors.faint}
                value={prizePool}
                onChangeText={setPrizePool}
              />
            </View>
          </View>
        </View>

        {/* ── SECTION 3: Schedule & Deadlines ─────────────────────── */}
        <View style={s.sectionCard}>
          <Text style={s.sectionHeader}>3. SCHEDULE & DEADLINES</Text>

          <View style={s.twoColRow}>
            <View style={s.col}>
              <Text style={s.label}>START DATE (YYYY-MM-DD) *</Text>
              <TextInput
                style={s.input}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.faint}
                value={startDate}
                onChangeText={setStartDate}
              />
            </View>
            <View style={s.col}>
              <Text style={s.label}>END DATE (YYYY-MM-DD) *</Text>
              <TextInput
                style={s.input}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.faint}
                value={endDate}
                onChangeText={setEndDate}
              />
            </View>
          </View>

          <Text style={s.label}>START TIME (HH:MM)</Text>
          <TextInput
            style={s.input}
            placeholder="e.g. 18:30"
            placeholderTextColor={colors.faint}
            value={startTime}
            onChangeText={setStartTime}
          />

          <Text style={s.label}>REGISTRATION DEADLINE (YYYY-MM-DD)</Text>
          <TextInput
            style={s.input}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={colors.faint}
            value={registrationDeadline}
            onChangeText={setRegistrationDeadline}
          />
        </View>

        {/* ── SECTION 4: Venue & Location ─────────────────────────── */}
        <View style={s.sectionCard}>
          <Text style={s.sectionHeader}>4. VENUE & EVENT LOCATION</Text>

          <Text style={s.label}>HOST CITY / DISTRICT</Text>
          <TextInput
            style={s.input}
            placeholder="e.g. Colombo"
            placeholderTextColor={colors.faint}
            value={city}
            onChangeText={setCity}
          />

          <View style={s.venueHeaderRow}>
            <Text style={s.label}>CHOOSE OFFICIAL VENUE & MAP PIN</Text>
            <View style={s.venueHeaderActions}>
              {loadingVenues && <ActivityIndicator size="small" color={colors.accent} />}
              <Pressable style={[s.refreshVenuesBtn, { flexDirection: 'row', alignItems: 'center', gap: 4 }]} onPress={loadVenues}>
                <RefreshIcon size={11} color={colors.text} />
                <Text style={s.refreshVenuesText}>Refresh</Text>
              </Pressable>
            </View>
          </View>

          {/* Selected Venue Summary & Map Preview */}
          {selectedVenue && (
            <View style={s.selectedVenueBanner}>
              <View style={s.selectedVenueTop}>
                <View style={{ flex: 1 }}>
                  <Text style={s.selectedVenueKicker}>SELECTED EVENT LOCATION</Text>
                  <Text style={s.selectedVenueName}>{selectedVenue.venueName}</Text>
                  <Text style={s.selectedVenueMeta}>
                    {selectedVenue.addressLine}, {selectedVenue.city}
                    {selectedVenue.district ? `, ${selectedVenue.district}` : ''}
                  </Text>
                  {formatCoordinates(selectedVenue) && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
                      <CompassIcon size={12} color={colors.text} />
                      <Text style={s.coordsText}>
                        GPS: {formatCoordinates(selectedVenue)}
                      </Text>
                    </View>
                  )}
                </View>
                <Pressable
                  style={s.clearVenueBtn}
                  onPress={() => setSelectedVenueId(null)}
                >
                  <Text style={s.clearVenueText}>Clear</Text>
                </Pressable>
              </View>
              <Pressable
                style={s.selectedMapBtn}
                onPress={() =>
                  openVenueInMaps(
                    selectedVenue,
                    `${selectedVenue.venueName}, ${selectedVenue.addressLine}, ${selectedVenue.city}, Sri Lanka`,
                  )
                }
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <MapViewIcon size={14} color={colors.onStrong} />
                  <Text style={s.selectedMapBtnText}>Open Venue Map Location ↗</Text>
                </View>
              </Pressable>
            </View>
          )}

          {/* Venue Search + Filter */}
          <TextInput
            style={s.input}
            placeholder="Search admin-added venues by name, city, or district..."
            placeholderTextColor={colors.faint}
            value={venueSearch}
            onChangeText={setVenueSearch}
          />

          <View style={s.venueFilterRow}>
            <Pressable
              style={[s.venueFilterPill, !matchSportOnly && s.venueFilterPillActive]}
              onPress={() => setMatchSportOnly(false)}
            >
              <Text
                style={[
                  s.venueFilterText,
                  !matchSportOnly && s.venueFilterTextActive,
                ]}
              >
                All Venues ({venues.length})
              </Text>
            </Pressable>
            <Pressable
              style={[s.venueFilterPill, matchSportOnly && s.venueFilterPillActive]}
              onPress={() => setMatchSportOnly(true)}
            >
              <Text
                style={[
                  s.venueFilterText,
                  matchSportOnly && s.venueFilterTextActive,
                ]}
              >
                {sportType} Grounds ({sportMatchingCount})
              </Text>
            </Pressable>
          </View>

          {venueError ? (
            <View style={s.venueEmptyBox}>
              <Text style={s.venueEmptyTitle}>Could not load venues</Text>
              <Text style={s.venueEmptySub}>{venueError}</Text>
              <Pressable style={s.retryVenuesBtn} onPress={loadVenues}>
                <Text style={s.retryVenuesBtnText}>Try Again</Text>
              </Pressable>
            </View>
          ) : loadingVenues && venues.length === 0 ? (
            <View style={s.venueEmptyBox}>
              <ActivityIndicator size="small" color={colors.accent} />
              <Text style={s.venueEmptySub}>Loading official SportLK venues...</Text>
            </View>
          ) : filteredVenues.length === 0 ? (
            <View style={s.venueEmptyBox}>
              <Text style={s.venueEmptyTitle}>
                {venues.length === 0
                  ? 'No Admin Venues Registered Yet'
                  : 'No Matching Venues Found'}
              </Text>
              <Text style={s.venueEmptySub}>
                {venues.length === 0
                  ? 'Ask an Admin to add a venue and map location in the Admin Portal, or continue with your host city above.'
                  : 'Try switching to "All Venues" or clearing your search filter.'}
              </Text>
            </View>
          ) : (
            <View style={s.venueList}>
              {filteredVenues.map((v) => {
                const active = selectedVenueId === v.id;
                const coordsLabel = formatCoordinates(v);
                const sportsTags = (v.facilities || []).map((f) => f.sportType);
                const supportsSelectedSport = sportsTags.some(
                  (st) => String(st).toUpperCase() === sportType,
                );
                return (
                  <Pressable
                    key={v.id}
                    style={[s.venueCard, active && s.venueCardActive]}
                    onPress={() => handleToggleVenue(v)}
                  >
                    <View style={s.venueHeader}>
                      <View style={{ marginTop: 2 }}><LocationPinIcon size={17} color={colors.text} /></View>
                      <View style={{ flex: 1 }}>
                        <View style={s.venueNameRow}>
                          <Text style={[s.venueName, active && s.venueNameActive]}>
                            {v.venueName}
                          </Text>
                          {supportsSelectedSport && (
                            <View style={s.matchBadge}>
                              <Text style={s.matchBadgeText}>{sportType}</Text>
                            </View>
                          )}
                        </View>
                        <Text style={s.venueAddress}>
                          {v.addressLine}, {v.city}
                          {v.district ? ` • ${v.district}` : ''}
                        </Text>
                        <View style={s.venueMetaRow}>
                          <Text style={s.venueRateText}>
                            {Number(v.hourlyBaseRate) > 0
                              ? `LKR ${Number(v.hourlyBaseRate).toLocaleString()}/hr`
                              : 'Official Venue'}
                          </Text>
                          {coordsLabel && (
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                              <CompassIcon size={11} color={colors.text} />
                              <Text style={s.venueCoordsInline}>{coordsLabel}</Text>
                            </View>
                          )}
                        </View>
                        {sportsTags.length > 0 && (
                          <View style={s.venueTagRow}>
                            {sportsTags.map((st) => (
                              <View key={st} style={s.venueSportTag}>
                                <Text style={s.venueSportTagText}>{st}</Text>
                              </View>
                            ))}
                          </View>
                        )}
                      </View>
                      <View style={s.venueRightCol}>
                        <View style={[s.radioCircle, active && s.radioCircleActive]}>
                          {active && <View style={s.radioDot} />}
                        </View>
                        <Pressable
                          style={s.cardMapBtn}
                          onPress={(e) => {
                            e.stopPropagation();
                            openVenueInMaps(
                              v,
                              `${v.venueName}, ${v.addressLine}, ${v.city}, Sri Lanka`,
                            );
                          }}
                        >
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <MapViewIcon size={11} color={colors.text} />
                            <Text style={s.cardMapBtnText}>Map</Text>
                          </View>
                        </Pressable>
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        {/* ── SECTION 5: Description & Rules ──────────────────────── */}
        <View style={s.sectionCard}>
          <Text style={s.sectionHeader}>5. EVENT DETAILS & RULES</Text>

          <Text style={s.label}>TOURNAMENT OVERVIEW</Text>
          <TextInput
            style={[s.input, s.textArea]}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            placeholder="Introduce the competition, participating club requirements, spectators, etc..."
            placeholderTextColor={colors.faint}
            value={description}
            onChangeText={setDescription}
          />

          <Text style={s.label}>OFFICIAL RULES & REGULATIONS</Text>
          <TextInput
            style={[s.input, s.textArea]}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            placeholder="Specify player eligibility, substitution rules, match duration, tie-breaker penalties..."
            placeholderTextColor={colors.faint}
            value={rules}
            onChangeText={setRules}
          />
        </View>

        {/* ── Submit CTA ──────────────────────────────────────────── */}
        <Pressable
          style={[s.submitBtn, submitting && s.submitBtnDisabled]}
          onPress={handleSubmit}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color={colors.onStrong} />
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={s.submitBtnText}>Publish Tournament</Text>
              <RocketIcon size={16} color={colors.onStrong} />
            </View>
          )}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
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
  headerTitleWrap: {
    alignItems: 'center',
  },
  screenTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: c.text,
  },
  screenSubtitle: {
    fontSize: 11,
    color: c.accent,
    fontWeight: '700',
    marginTop: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  bannerCard: {
    backgroundColor: c.strong,
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  bannerBadge: {
    alignSelf: 'flex-start',
    backgroundColor: c.glassSuccess,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 8,
  },
  bannerBadgeText: {
    color: c.onStrongAccent,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  bannerTitle: {
    color: c.onStrong,
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 6,
  },
  bannerDesc: {
    color: c.faint,
    fontSize: 13,
    lineHeight: 18,
  },
  sectionCard: {
    backgroundColor: c.card,
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: c.line,
    shadowColor: c.shadow,
    shadowOpacity: 0.03,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 2,
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '800',
    color: c.accent,
    letterSpacing: 0.8,
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
    paddingBottom: 6,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: c.textSoft,
    marginBottom: 6,
    marginTop: 6,
    letterSpacing: 0.5,
  },
  input: {
    backgroundColor: c.background,
    borderWidth: 1,
    borderColor: c.lineStrong,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: c.text,
    marginBottom: 8,
  },
  textArea: {
    minHeight: 85,
  },
  sportChipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  sportChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: c.subtle,
    borderWidth: 1,
    borderColor: c.line,
  },
  sportChipActive: {
    backgroundColor: c.successSoft,
    borderColor: c.primary,
  },
  sportIcon: {
    fontSize: 16,
  },
  sportLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: c.textSoft,
  },
  sportLabelActive: {
    color: c.success,
    fontWeight: '700',
  },
  formatList: {
    gap: 10,
    marginBottom: 6,
  },
  formatCard: {
    backgroundColor: c.background,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: c.line,
  },
  formatCardActive: {
    backgroundColor: c.successSoft,
    borderColor: c.primary,
  },
  formatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  formatIcon: {
    fontSize: 20,
  },
  formatTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: c.text,
  },
  formatTitleActive: {
    color: c.success,
  },
  formatDesc: {
    fontSize: 12,
    color: c.muted,
    marginTop: 2,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: c.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleActive: {
    borderColor: c.primary,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: c.primary,
  },
  presetRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  presetPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: c.subtle,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: c.line,
  },
  presetPillActive: {
    backgroundColor: c.successSoft,
    borderColor: c.primary,
  },
  presetText: {
    fontSize: 12,
    fontWeight: '600',
    color: c.textSoft,
  },
  presetTextActive: {
    color: c.success,
    fontWeight: '700',
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
  },
  col: {
    flex: 1,
  },
  venueHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  venueHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  refreshVenuesBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: c.successSoft,
  },
  refreshVenuesText: {
    fontSize: 11,
    fontWeight: '700',
    color: c.accent,
  },
  selectedVenueBanner: {
    backgroundColor: c.successSoft,
    borderWidth: 1,
    borderColor: c.primary,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  selectedVenueTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  selectedVenueKicker: {
    fontSize: 10,
    fontWeight: '800',
    color: c.accent,
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  selectedVenueName: {
    fontSize: 15,
    fontWeight: '800',
    color: c.success,
  },
  selectedVenueMeta: {
    fontSize: 12,
    color: c.success,
    marginTop: 2,
  },
  coordsText: {
    fontSize: 11,
    fontWeight: '600',
    color: c.accent,
    marginTop: 4,
  },
  clearVenueBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.successLine,
  },
  clearVenueText: {
    fontSize: 11,
    fontWeight: '700',
    color: c.success,
  },
  selectedMapBtn: {
    marginTop: 10,
    backgroundColor: c.primaryStrong,
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
  },
  selectedMapBtnText: {
    color: c.onStrong,
    fontSize: 12,
    fontWeight: '800',
  },
  venueFilterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  venueFilterPill: {
    flex: 1,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: c.subtle,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
  },
  venueFilterPillActive: {
    backgroundColor: c.successSoft,
    borderColor: c.primary,
  },
  venueFilterText: {
    fontSize: 11,
    fontWeight: '600',
    color: c.textSoft,
  },
  venueFilterTextActive: {
    color: c.success,
    fontWeight: '800',
  },
  venueEmptyBox: {
    backgroundColor: c.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: c.line,
    padding: 16,
    alignItems: 'center',
    gap: 6,
  },
  venueEmptyTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: c.text,
  },
  venueEmptySub: {
    fontSize: 12,
    color: c.muted,
    textAlign: 'center',
    lineHeight: 18,
  },
  retryVenuesBtn: {
    marginTop: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: c.primary,
  },
  retryVenuesBtnText: {
    color: c.onStrong,
    fontSize: 12,
    fontWeight: '700',
  },
  venueList: {
    gap: 8,
    marginTop: 4,
  },
  venueCard: {
    backgroundColor: c.background,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: c.line,
  },
  venueCardActive: {
    backgroundColor: c.successSoft,
    borderColor: c.primary,
  },
  venueHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  venuePinIcon: {
    fontSize: 18,
    marginTop: 2,
  },
  venueNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  venueName: {
    fontSize: 14,
    fontWeight: '700',
    color: c.text,
  },
  venueNameActive: {
    color: c.success,
  },
  matchBadge: {
    backgroundColor: c.successTint,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  matchBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: c.success,
  },
  venueAddress: {
    fontSize: 12,
    color: c.muted,
    marginTop: 2,
  },
  venueMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  venueRateText: {
    fontSize: 11,
    fontWeight: '700',
    color: c.accent,
  },
  venueCoordsInline: {
    fontSize: 11,
    color: c.textSoft,
  },
  venueTagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 6,
  },
  venueSportTag: {
    backgroundColor: c.line,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  venueSportTagText: {
    fontSize: 9,
    fontWeight: '700',
    color: c.textSoft,
  },
  venueRightCol: {
    alignItems: 'flex-end',
    gap: 8,
  },
  cardMapBtn: {
    backgroundColor: c.infoSoft,
    borderWidth: 1,
    borderColor: c.infoLine,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  cardMapBtnText: {
    fontSize: 10,
    fontWeight: '700',
    color: c.info,
  },
  submitBtn: {
    backgroundColor: c.primary,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 8,
    shadowColor: c.shadow,
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 3,
  },
  submitBtnDisabled: {
    opacity: 0.6,
  },
  submitBtnText: {
    color: c.onStrong,
    fontSize: 16,
    fontWeight: '800',
  },
}));

