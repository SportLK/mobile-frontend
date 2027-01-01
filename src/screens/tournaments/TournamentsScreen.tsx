import React, { useState, useEffect, useCallback } from 'react';
import {
  Image,
  View,
  Text,  TouchableOpacity,
  ScrollView,
  TextInput,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { errorMessage } from '../../api';
import LoadErrorBar from '../../components/LoadErrorBar';
import { useAuth } from '../../context/AuthContext';
import { tournamentService } from '../../services/tournamentService';
import { Tournament, TournamentStatus, SportType } from '../../types/tournament.types';
import {
  BracketIcon,
  CalendarIcon,
  SettingsIcon,
  StadiumIcon,
  TrophyIcon,
  UsersIcon,
} from '../../components/AppIcons';
import { formatEventStart } from '../../utils/dates';
import { themedStyles, useColors } from '../../theme/theme';

interface TournamentsScreenProps {
  onSelectTournament: (tournament: Tournament) => void;
  onOpenBrackets: (tournament: Tournament) => void;
  onOpenSchedules: (tournament: Tournament) => void;
  onCreateTournament: () => void;
  onOpenOrganizerWorkspace: () => void;
}


type StatusFilter = 'ALL' | 'OPEN' | 'ONGOING' | 'COMPLETED';

export default function TournamentsScreen({
  onSelectTournament,
  onOpenBrackets,
  onOpenSchedules,
  onCreateTournament,
  onOpenOrganizerWorkspace,
}: TournamentsScreenProps) {
  const colors = useColors();
  const s = useStyles();
  const { roles } = useAuth();
  const isOrganizer = roles.includes('organizer');

  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [selectedSport, setSelectedSport] = useState('All');

  const fetchTournaments = useCallback(async () => {
    try {
      const data = await tournamentService.getTournaments({
        sportType: selectedSport === 'All' ? undefined : selectedSport.toUpperCase(),
        status: statusFilter === 'ALL' ? undefined : statusFilter === 'OPEN' ? 'OPEN_FOR_REGISTRATION' : statusFilter,
        search: search.trim() || undefined,
      });
      setTournaments(Array.isArray(data) ? data : []);
      setLoadError(null);
    } catch (error) {
      setLoadError(errorMessage(error, 'Could not load tournaments.'));
    }
  }, [selectedSport, statusFilter, search]);

  useEffect(() => {
    fetchTournaments();
  }, [fetchTournaments]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchTournaments();
    setRefreshing(false);
  };

  const filteredTournaments = tournaments.filter((t) => {
    const rawStatus = t.tournamentStatus || (t as any).status || '';
    if (statusFilter === 'OPEN' && (rawStatus as string) !== 'OPEN_FOR_REGISTRATION' && (rawStatus as string) !== 'OPEN') return false;
    if (statusFilter === 'ONGOING' && rawStatus !== 'ONGOING') return false;
    if (statusFilter === 'COMPLETED' && rawStatus !== 'COMPLETED') return false;

    if (selectedSport !== 'All' && t.sportType.toUpperCase() !== selectedSport.toUpperCase()) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const title = (t.tournamentName || (t as any).name || '').toLowerCase();
      const city = (t.city || '').toLowerCase();
      const venue = (t.venue?.venueName || (t.venue as any)?.name || (t as any).venueName || '').toLowerCase();
      return title.includes(q) || city.includes(q) || venue.includes(q);
    }
    return true;
  });

  const getStatusColor = (rawStatus: string) => {
    if (rawStatus === 'OPEN_FOR_REGISTRATION' || rawStatus === 'OPEN') {
      return { bg: colors.successTint, text: colors.success, label: 'REGISTRATIONS OPEN' };
    }
    if (rawStatus === 'ONGOING') {
      return { bg: colors.infoSoft, text: colors.info, label: 'IN PROGRESS' };
    }
    if (rawStatus === 'COMPLETED') {
      return { bg: colors.subtle, text: colors.textSoft, label: 'COMPLETED' };
    }
    return { bg: colors.warningSoft, text: colors.warning, label: rawStatus };
  };

  return (
    <View style={s.container}>
      {/* Top Header */}
      <View style={s.header}>
        <Text style={s.headerTitle}>Tournaments</Text>
        {isOrganizer && (
          <TouchableOpacity style={s.organizerBtn} onPress={onOpenOrganizerWorkspace}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Text style={s.organizerBtnText}>Organizer Workspace</Text>
              <SettingsIcon size={13} color={colors.onStrong} />
            </View>
          </TouchableOpacity>
        )}
      </View>

      <LoadErrorBar message={loadError} onRetry={onRefresh} />

      {/* Search Input */}
      <View style={s.searchWrap}>
        <TextInput
          style={s.searchInput}
          placeholder="Search tournaments, venues, cities..."
          value={search}
          onChangeText={setSearch}
          placeholderTextColor={colors.faint}
        />
      </View>

      {/* Status Filter Chips */}
      <View style={s.filterRow}>
        {(['ALL', 'OPEN', 'ONGOING', 'COMPLETED'] as StatusFilter[]).map((st) => (
          <TouchableOpacity
            key={st}
            style={[s.filterChip, statusFilter === st && s.filterChipActive]}
            onPress={() => setStatusFilter(st)}
          >
            <Text style={[s.filterChipText, statusFilter === st && s.filterChipTextActive]}>
              {st}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Sport Filter Strip */}
      <View style={s.sportStripWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={s.sportScroll}
          contentContainerStyle={s.sportStrip}
        >
          {['All', 'Cricket', 'Football', 'Badminton', 'Basketball'].map((sp) => (
            <TouchableOpacity
              key={sp}
              style={[s.sportChip, selectedSport === sp && s.sportChipActive]}
              onPress={() => setSelectedSport(sp)}
            >
              <Text style={[s.sportChipText, selectedSport === sp && s.sportChipTextActive]}>
                {sp}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Tournaments List */}
      <ScrollView
        style={s.listScroll}
        contentContainerStyle={s.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {filteredTournaments.length === 0 ? (
          <View style={s.emptyBox}>
            <Text style={s.emptyTitle}>No tournaments found</Text>
            <Text style={s.emptySub}>Try adjusting your search query or sport filter.</Text>
          </View>
        ) : (
          filteredTournaments.map((t) => {
            const rawStatus = t.tournamentStatus || (t as any).status || '';
            const stInfo = getStatusColor(rawStatus);
            const title = t.tournamentName || (t as any).name || 'Tournament';
            const venue = t.venue?.venueName || (t.venue as any)?.name || (t as any).venueName || '';
            const confirmedTeams = t.confirmedTeamsCount ?? (t as any).registeredTeamsCount ?? 0;
            const maxTeams = t.maxParticipatingTeams ?? (t as any).maxTeams ?? 16;

            return (
              <View key={t.id} style={s.card}>
                {Boolean(t.bannerImageUrl) && (
                  <Image source={{ uri: t.bannerImageUrl! }} style={s.cardImage} resizeMode="cover" />
                )}
                <View style={s.cardTopRow}>
                  <View style={s.sportTag}>
                    <Text style={s.sportTagText}>{t.sportType}</Text>
                  </View>
                  <View style={[s.statusBadge, { backgroundColor: stInfo.bg }]}>
                    <Text style={[s.statusBadgeText, { color: stInfo.text }]}>{stInfo.label}</Text>
                  </View>
                </View>

                <Text style={s.cardTitle}>{title}</Text>
                {Boolean(t.description) && (
                  <Text style={s.cardDesc} numberOfLines={2}>
                    {t.description}
                  </Text>
                )}

                <View style={s.metaGrid}>
                  <View style={s.metaItemRow}>
                    <StadiumIcon size={13} color={colors.text} />
                    <Text style={s.metaItem}>{[venue, t.city].filter(Boolean).join(' · ') || 'Venue to be announced'}</Text>
                  </View>
                  <View style={s.metaItemRow}>
                    <CalendarIcon size={13} color={colors.text} />
                    <Text style={s.metaItem}>{formatEventStart(t)} - {t.endDate}</Text>
                  </View>
                  <View style={s.metaItemRow}>
                    <UsersIcon size={13} color={colors.text} />
                    <Text style={s.metaItem}>
                      {confirmedTeams} / {maxTeams} Teams Registered
                    </Text>
                  </View>
                  {Boolean(t.prizePool) && (
                    <View style={s.metaItemRow}>
                      <TrophyIcon size={13} color={colors.text} />
                      <Text style={[s.metaItem, s.metaPrize]}>
                        Prize: {t.prizePool}
                      </Text>
                    </View>
                  )}
                </View>

                {/* Card Action Buttons */}
                <View style={s.cardActions}>
                  <TouchableOpacity
                    style={s.primaryAction}
                    onPress={() => onSelectTournament(t)}
                  >
                    <Text style={s.primaryActionText}>View Details & Teams</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={s.secondaryAction}
                    onPress={() => onOpenBrackets(t)}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Text style={s.secondaryActionText}>Brackets</Text>
                      <BracketIcon size={12} color={colors.text} />
                    </View>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={s.secondaryAction}
                    onPress={() => onOpenSchedules(t)}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Text style={s.secondaryActionText}>Schedules</Text>
                      <CalendarIcon size={12} color={colors.text} />
                    </View>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const useStyles = themedStyles((c) => ({
  container: {
    flex: 1,
    backgroundColor: c.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: c.card,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  headerKicker: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: c.accent,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: c.text,
  },
  organizerBtn: {
    backgroundColor: c.primaryStrong,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  organizerBtnText: {
    color: c.onStrong,
    fontSize: 11,
    fontWeight: '700',
  },
  searchWrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    backgroundColor: c.card,
  },
  searchInput: {
    backgroundColor: c.subtle,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: c.text,
  },
  filterRow: {
    flexDirection: 'row',
    backgroundColor: c.card,
    paddingHorizontal: 16,
    paddingBottom: 10,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: c.subtle,
  },
  filterChipActive: {
    backgroundColor: c.strong,
  },
  filterChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: c.textSoft,
  },
  filterChipTextActive: {
    color: c.onStrong,
  },
  sportStripWrap: {
    flexGrow: 0,
    flexShrink: 0,
    backgroundColor: c.card,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  sportScroll: {
    flexGrow: 0,
  },
  sportStrip: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 12,
    gap: 8,
    alignItems: 'center',
  },
  sportChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    alignSelf: 'flex-start',
  },
  sportChipActive: {
    backgroundColor: c.successSoft,
    borderColor: c.primaryStrong,
  },
  sportChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: c.textSoft,
  },
  sportChipTextActive: {
    color: c.accent,
    fontWeight: '700',
  },
  listScroll: {
    flex: 1,
    paddingHorizontal: 16,
  },
  listContent: {
    paddingTop: 12,
    paddingBottom: 32,
  },
  emptyBox: {
    backgroundColor: c.card,
    padding: 24,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 20,
    borderWidth: 1,
    borderColor: c.line,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: c.text,
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 13,
    color: c.muted,
    textAlign: 'center',
  },
  card: {
    backgroundColor: c.card,
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: c.line,
    shadowColor: c.shadow,
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
  },
  cardImage: { width: '100%', aspectRatio: 16 / 9, borderRadius: 10, marginBottom: 12 },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sportTag: {
    backgroundColor: c.subtle,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  sportTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: c.textSoft,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: c.text,
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: 12,
    color: c.textSoft,
    lineHeight: 17,
    marginBottom: 10,
  },
  metaGrid: {
    backgroundColor: c.background,
    borderRadius: 8,
    padding: 10,
    gap: 5,
    marginBottom: 12,
  },
  metaItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaItem: {
    fontSize: 11,
    color: c.textSoft,
    fontWeight: '500',
  },
  metaPrize: {
    color: c.warning,
    fontWeight: '700',
  },
  cardActions: {
    flexDirection: 'row',
    gap: 8,
  },
  primaryAction: {
    flex: 1.4,
    backgroundColor: c.primaryStrong,
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
  },
  primaryActionText: {
    fontSize: 11,
    fontWeight: '700',
    color: c.onStrong,
  },
  secondaryAction: {
    flex: 1,
    borderWidth: 1,
    borderColor: c.lineStrong,
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
  },
  secondaryActionText: {
    fontSize: 11,
    fontWeight: '600',
    color: c.textSoft,
  },
}));
