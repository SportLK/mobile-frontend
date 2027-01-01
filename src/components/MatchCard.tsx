import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Match } from '../types/match.types';
import { LocationPinIcon, SportIcon, TrophyIcon } from './AppIcons';
import { themedStyles, useColors } from '../theme/theme';

interface MatchCardProps {
  match: Match;
  onPress: () => void;
}

export const MatchCard: React.FC<MatchCardProps> = ({ match, onPress }) => {
  const styles = useStyles();
  const colors = useColors();
  const isLive = match.matchStatus === 'LIVE';
  const isScheduled = match.matchStatus === 'SCHEDULED';
  const isCompleted = match.matchStatus === 'COMPLETED';
  const homeWon = isCompleted && match.winnerTeamId === match.homeTeamId;
  const awayWon = isCompleted && match.winnerTeamId === match.awayTeamId;
  const winnerName = homeWon
    ? match.homeTeam.teamName
    : awayWon
    ? match.awayTeam.teamName
    : null;

  return (
    <TouchableOpacity
      style={[styles.card, isLive && styles.liveCardBorder]}
      activeOpacity={0.85}
      onPress={onPress}
    >
      {/* Top Header Row */}
      <View style={styles.topRow}>
        <View style={styles.tournamentContainer}>
          <View style={styles.tournamentNameRow}>
            <SportIcon sport={match.sportType} size={14} color={colors.text} />
            <Text style={styles.tournamentName} numberOfLines={1}>
              {match.tournament?.tournamentName || 'SportLK Championship'}
            </Text>
          </View>
          <View style={styles.venueRow}>
            <LocationPinIcon size={12} color={colors.muted} />
            <Text style={styles.venueText} numberOfLines={1}>
              {match.venue?.venueName || 'Venue TBA'}
            </Text>
          </View>
        </View>

        {/* Status Badge */}
        {isLive && (
          <View style={styles.liveBadge}>
            <View style={styles.liveDot} />
            <Text style={styles.liveBadgeText}>LIVE</Text>
          </View>
        )}
        {isScheduled && (
          <View style={styles.scheduledBadge}>
            <Text style={styles.scheduledBadgeText}>UPCOMING</Text>
          </View>
        )}
        {isCompleted && (
          <View style={styles.completedBadge}>
            <Text style={styles.completedBadgeText}>FINAL</Text>
          </View>
        )}
      </View>

      {/* Teams Head-to-Head Row */}
      <View style={styles.teamsRow}>
        {/* Home Team */}
        <View style={styles.teamSide}>
          <View style={[styles.teamAvatar, { backgroundColor: colors.primary }]}>
            <Text style={styles.teamAvatarText}>{match.homeTeam.shortName || 'HT'}</Text>
          </View>
          <Text style={[styles.teamName, homeWon && styles.winningTeamName]} numberOfLines={1}>
            {match.homeTeam.teamName}
          </Text>
          <Text style={[styles.teamScore, homeWon && styles.winningTeamScore]}>
            {match.score?.homeTeamScoreDisplay || (isScheduled ? '-' : '0')}
          </Text>
        </View>

        {/* Center VS / Clock */}
        <View style={styles.vsContainer}>
          <Text style={styles.vsText}>VS</Text>
          {isLive && match.score?.detailedScorecardJson?.overs && (
            <Text style={styles.oversText}>Ov {match.score.detailedScorecardJson.overs}</Text>
          )}
          {isLive && match.score?.detailedScorecardJson?.clock && (
            <Text style={styles.oversText}>{match.score.detailedScorecardJson.clock}</Text>
          )}
          {isScheduled && (
            <Text style={styles.scheduledTimeText}>
              {new Date(match.scheduledStartTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </Text>
          )}
          {isCompleted && (
            <Text style={styles.finalCenterLabel}>FINAL</Text>
          )}
        </View>

        {/* Away Team */}
        <View style={[styles.teamSide, styles.awayTeamSide]}>
          <View style={[styles.teamAvatar, { backgroundColor: colors.infoSolid }]}>
            <Text style={styles.teamAvatarText}>{match.awayTeam.shortName || 'AT'}</Text>
          </View>
          <Text style={[styles.teamName, awayWon && styles.winningTeamName]} numberOfLines={1}>
            {match.awayTeam.teamName}
          </Text>
          <Text style={[styles.teamScore, awayWon && styles.winningTeamScore]}>
            {match.score?.awayTeamScoreDisplay || (isScheduled ? '-' : '0')}
          </Text>
        </View>
      </View>

      {isCompleted && winnerName && (
        <View style={styles.winnerStrip}>
          <TrophyIcon size={12} color={colors.success} />
          <Text style={styles.winnerStripText} numberOfLines={1}>
            Winner: {winnerName}
          </Text>
        </View>
      )}

      {/* Card Footer / Status ticker */}
      <View style={styles.footerRow}>
        <Text style={[styles.footerText, isLive && styles.footerTextLive]} numberOfLines={1}>
          {match.score?.detailedScorecardJson?.currentStatus || (
            isLive ? 'Match currently in progress' :
            isScheduled ? `Scheduled for ${new Date(match.scheduledStartTime).toLocaleDateString()}` :
            winnerName ? `${winnerName} won the match` : 'Match completed'
          )}
        </Text>
        <Text style={styles.viewLinkText}>
          {isLive ? 'Live Scoreboard →' : isCompleted ? 'Result →' : 'Details →'}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

const useStyles = themedStyles((c) => ({
  card: {
    backgroundColor: c.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: c.line,
    shadowColor: c.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  liveCardBorder: {
    borderColor: c.successTint,
    borderWidth: 1.5,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  tournamentContainer: {
    flex: 1,
    marginRight: 8,
  },
  tournamentNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  tournamentName: {
    fontSize: 13,
    fontWeight: '700',
    color: c.text,
    flex: 1,
  },
  venueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  venueText: {
    fontSize: 11,
    color: c.textSoft,
    flex: 1,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: c.dangerSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: c.dangerSolid,
    marginRight: 4,
  },
  liveBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: c.danger,
  },
  scheduledBadge: {
    backgroundColor: c.infoSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  scheduledBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: c.info,
  },
  completedBadge: {
    backgroundColor: c.subtle,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  completedBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: c.textSoft,
  },
  teamsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  teamSide: {
    flex: 1,
    alignItems: 'center',
  },
  awayTeamSide: {
    alignItems: 'center',
  },
  teamAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  teamAvatarText: {
    fontSize: 12,
    fontWeight: '800',
    color: c.onStrong,
  },
  teamName: {
    fontSize: 12,
    fontWeight: '600',
    color: c.text,
    textAlign: 'center',
    marginBottom: 4,
  },
  teamScore: {
    fontSize: 18,
    fontWeight: '800',
    color: c.text,
  },
  vsContainer: {
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  vsText: {
    fontSize: 12,
    fontWeight: '800',
    color: c.faint,
    letterSpacing: 0.5,
  },
  oversText: {
    fontSize: 10,
    color: c.accent,
    fontWeight: '700',
    marginTop: 2,
  },
  scheduledTimeText: {
    fontSize: 10,
    color: c.textSoft,
    fontWeight: '600',
    marginTop: 2,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: c.line,
  },
  footerText: {
    flex: 1,
    fontSize: 11,
    color: c.textSoft,
    marginRight: 8,
  },
  winningTeamName: {
    fontWeight: '800',
    color: c.accent,
  },
  winningTeamScore: {
    color: c.accent,
  },
  finalCenterLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: c.textSoft,
    marginTop: 2,
  },
  winnerStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: c.successSoft,
    borderRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 10,
    marginTop: 8,
  },
  winnerStripText: {
    fontSize: 11,
    fontWeight: '800',
    color: c.success,
  },
  footerTextLive: {
    color: c.warning,
    fontWeight: '600',
  },
  viewLinkText: {
    fontSize: 11,
    fontWeight: '700',
    color: c.accent,
  },
}));
