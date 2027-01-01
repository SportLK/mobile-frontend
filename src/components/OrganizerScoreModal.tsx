import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,  Text,
  TextInput,
  View,
} from 'react-native';
import { matchService } from '../services/matchService';
import {
  DetailedScorecard,
  Match,
  MatchScorecard,
  TimelineEvent,
} from '../types/match.types';
import {
  CheckIcon,
  CloseIcon,
  LivePulseIcon,
  PlayIcon,
  TrophyIcon,
} from './AppIcons';
import { themedStyles, useColors } from '../theme/theme';

interface Props {
  visible: boolean;
  match: Match | null;
  accessToken?: string;
  onClose: () => void;
  onSaved?: (result: { match?: Match; score?: MatchScorecard }) => void;
}

function incrementNumericScore(current: string, delta: number): string {
  const num = parseInt(current.trim(), 10);
  const safe = Number.isFinite(num) ? num : 0;
  return String(Math.max(0, safe + delta));
}

function incrementCricketScore(
  current: string,
  runDelta: number,
  wicketDelta: number,
): string {
  const clean = current.trim() || '0/0';
  const parts = clean.split('/');
  const runs = parseInt(parts[0] || '0', 10);
  const wickets = parseInt(parts[1] || '0', 10);
  const nextRuns = Math.max(0, (Number.isFinite(runs) ? runs : 0) + runDelta);
  const nextWickets = Math.min(
    10,
    Math.max(0, (Number.isFinite(wickets) ? wickets : 0) + wicketDelta),
  );
  return `${nextRuns}/${nextWickets}`;
}

export default function OrganizerScoreModal({
  visible,
  match,
  accessToken,
  onClose,
  onSaved,
}: Props) {
  const s = useStyles();
  const colors = useColors();
  const [homeScore, setHomeScore] = useState('0');
  const [awayScore, setAwayScore] = useState('0');
  const [clockOrOvers, setClockOrOvers] = useState('');
  const [periodLabel, setPeriodLabel] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [activeSide, setActiveSide] = useState<'HOME' | 'AWAY'>('HOME');
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [winnerTeamId, setWinnerTeamId] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!match || !visible) return;
    const isCricket = match.sportType === 'CRICKET';
    const detailed = match.score?.detailedScorecardJson || {};
    setHomeScore(match.score?.homeTeamScoreDisplay || (isCricket ? '0/0' : '0'));
    setAwayScore(match.score?.awayTeamScoreDisplay || (isCricket ? '0/0' : '0'));
    setClockOrOvers(
      isCricket ? detailed.overs || '0.0' : detailed.clock || '00:00',
    );
    setPeriodLabel(
      detailed.currentInningsOrHalf ||
        (isCricket ? '1st Innings' : '1st Half'),
    );
    setStatusNote(detailed.currentStatus || '');
    setTimeline(Array.isArray(detailed.timeline) ? detailed.timeline : []);
    setWinnerTeamId(match.winnerTeamId || '');
    setActiveSide('HOME');
    setErrorMsg(null);
  }, [match, visible]);

  if (!match) return null;

  const isCricket = match.sportType === 'CRICKET';
  const homeName = match.homeTeam?.teamName || 'Home Team';
  const awayName = match.awayTeam?.teamName || 'Away Team';

  const appendEvent = (
    type: TimelineEvent['type'],
    badgeText: string,
    description: string,
  ) => {
    const newEvent: TimelineEvent = {
      id: `ev-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      ballOrMinute: clockOrOvers || (isCricket ? '0.0' : 'Live'),
      type,
      badgeText,
      description,
      at: new Date().toISOString(),
      timeAgo: 'Just now',
    };
    setTimeline((prev) => [newEvent, ...prev].slice(0, 30));
  };

  const handleCricketQuickAction = (runs: number, wickets: number, label: string) => {
    const battingTeam = activeSide === 'HOME' ? homeName : awayName;
    if (activeSide === 'HOME') {
      setHomeScore((prev) => incrementCricketScore(prev, runs, wickets));
    } else {
      setAwayScore((prev) => incrementCricketScore(prev, runs, wickets));
    }
    const evType: TimelineEvent['type'] =
      wickets > 0
        ? 'WICKET'
        : runs === 6
        ? 'SIX'
        : runs === 4
        ? 'FOUR'
        : 'RUN';
    appendEvent(evType, label, `${battingTeam}: ${label} update`);
  };

  const handleStandardQuickAction = (side: 'HOME' | 'AWAY', delta: number) => {
    const teamName = side === 'HOME' ? homeName : awayName;
    if (side === 'HOME') {
      setHomeScore((prev) => incrementNumericScore(prev, delta));
    } else {
      setAwayScore((prev) => incrementNumericScore(prev, delta));
    }
    const evType: TimelineEvent['type'] =
      match.sportType === 'FUTSAL' ? 'GOAL' : 'POINT';
    appendEvent(evType, `+${delta}`, `${teamName} scored +${delta}`);
  };

  const buildDetailedScorecard = (): DetailedScorecard => ({
    ...(match.score?.detailedScorecardJson || {}),
    currentInningsOrHalf: periodLabel.trim() || undefined,
    overs: isCricket ? clockOrOvers.trim() || '0.0' : undefined,
    clock: !isCricket ? clockOrOvers.trim() || '00:00' : undefined,
    currentStatus:
      statusNote.trim() || `${homeName} ${homeScore} - ${awayScore} ${awayName}`,
    timeline,
  });

  const ensureAuthToken = (): string | null => {
    if (!accessToken) {
      setErrorMsg('Sign in as the tournament organizer to update live scores.');
      return null;
    }
    return accessToken;
  };

  const handleStartMatch = async () => {
    const token = ensureAuthToken();
    if (!token) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const updated = await matchService.updateMatchStatus(token, match.id, {
        matchStatus: 'LIVE',
        homeTeamScoreDisplay: homeScore.trim() || '0',
        awayTeamScoreDisplay: awayScore.trim() || '0',
        detailedScorecardJson: buildDetailedScorecard(),
      });
      onSaved?.({ match: updated });
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not start match.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveScore = async () => {
    const token = ensureAuthToken();
    if (!token) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const updatedScore = await matchService.updateScore(
        match.id,
        {
          homeTeamScoreDisplay: homeScore.trim() || '0',
          awayTeamScoreDisplay: awayScore.trim() || '0',
          detailedScorecardJson: buildDetailedScorecard(),
        },
        token,
      );
      onSaved?.({ score: updatedScore });
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not save live score.');
    } finally {
      setSaving(false);
    }
  };

  const handleCompleteMatch = async () => {
    const token = ensureAuthToken();
    if (!token) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const updated = await matchService.updateMatchStatus(token, match.id, {
        matchStatus: 'COMPLETED',
        winnerTeamId: winnerTeamId || undefined,
        homeTeamScoreDisplay: homeScore.trim() || '0',
        awayTeamScoreDisplay: awayScore.trim() || '0',
        detailedScorecardJson: {
          ...buildDetailedScorecard(),
          currentStatus:
            statusNote.trim() ||
            (winnerTeamId === match.homeTeamId
              ? `${homeName} won the match`
              : winnerTeamId === match.awayTeamId
              ? `${awayName} won the match`
              : 'Match completed'),
        },
      });
      onSaved?.({ match: updated });
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not complete match.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={s.backdrop}>
        <View style={s.sheet}>
          <View style={s.headerRow}>
            <View style={{ flex: 1 }}>
              <View style={s.headerBadgeRow}>
                <LivePulseIcon size={14} color={colors.text} />
                <Text style={s.headerEyebrow}>ORGANIZER LIVE CONSOLE</Text>
              </View>
              <Text style={s.headerTitle} numberOfLines={1}>
                {homeName} vs {awayName}
              </Text>
            </View>
            <Pressable style={s.closeBtn} onPress={onClose}>
              <CloseIcon size={18} color={colors.text} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={s.scrollBody}
          >
            {errorMsg && (
              <View style={s.errorBox}>
                <Text style={s.errorText}>{errorMsg}</Text>
              </View>
            )}

            {/* Quick Start for Scheduled Match */}
            {match.matchStatus !== 'LIVE' && match.matchStatus !== 'COMPLETED' && (
              <Pressable
                style={[s.startMatchBanner, saving && s.disabledBtn]}
                disabled={saving}
                onPress={handleStartMatch}
              >
                <PlayIcon size={16} color={colors.onStrong} />
                <Text style={s.startMatchText}>
                  Start Match Now (Go Live)
                </Text>
              </Pressable>
            )}

            {/* Manual Score Inputs */}
            <View style={s.scoreGrid}>
              <View style={s.scoreField}>
                <Text style={s.fieldLabel} numberOfLines={1}>
                  {homeName}
                </Text>
                <TextInput
                  style={s.scoreInput}
                  value={homeScore}
                  onChangeText={setHomeScore}
                  placeholder={isCricket ? '120/2' : '0'}
                  placeholderTextColor={colors.faint}
                />
              </View>
              <View style={s.scoreField}>
                <Text style={s.fieldLabel} numberOfLines={1}>
                  {awayName}
                </Text>
                <TextInput
                  style={s.scoreInput}
                  value={awayScore}
                  onChangeText={setAwayScore}
                  placeholder={isCricket ? '0/0' : '0'}
                  placeholderTextColor={colors.faint}
                />
              </View>
            </View>

            {/* Quick Score Buttons */}
            {isCricket ? (
              <View style={s.quickBox}>
                <View style={s.quickHeaderRow}>
                  <Text style={s.sectionLabel}>BATTING TEAM QUICK UPDATE</Text>
                  <View style={s.toggleRow}>
                    <Pressable
                      style={[
                        s.toggleChip,
                        activeSide === 'HOME' && s.toggleChipActive,
                      ]}
                      onPress={() => setActiveSide('HOME')}
                    >
                      <Text
                        style={[
                          s.toggleChipText,
                          activeSide === 'HOME' && s.toggleChipTextActive,
                        ]}
                      >
                        Home
                      </Text>
                    </Pressable>
                    <Pressable
                      style={[
                        s.toggleChip,
                        activeSide === 'AWAY' && s.toggleChipActive,
                      ]}
                      onPress={() => setActiveSide('AWAY')}
                    >
                      <Text
                        style={[
                          s.toggleChipText,
                          activeSide === 'AWAY' && s.toggleChipTextActive,
                        ]}
                      >
                        Away
                      </Text>
                    </Pressable>
                  </View>
                </View>
                <View style={s.quickBtnRow}>
                  <Pressable
                    style={s.quickBtn}
                    onPress={() => handleCricketQuickAction(1, 0, '+1')}
                  >
                    <Text style={s.quickBtnText}>+1 Run</Text>
                  </Pressable>
                  <Pressable
                    style={[s.quickBtn, s.quickBtnGreen]}
                    onPress={() => handleCricketQuickAction(4, 0, '4')}
                  >
                    <Text style={s.quickBtnLightText}>4</Text>
                  </Pressable>
                  <Pressable
                    style={[s.quickBtn, s.quickBtnDark]}
                    onPress={() => handleCricketQuickAction(6, 0, '6')}
                  >
                    <Text style={s.quickBtnLightText}>6</Text>
                  </Pressable>
                  <Pressable
                    style={[s.quickBtn, s.quickBtnRed]}
                    onPress={() => handleCricketQuickAction(0, 1, 'W')}
                  >
                    <Text style={s.quickBtnLightText}>Wicket</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={s.quickBox}>
                <Text style={s.sectionLabel}>QUICK SCORE INCREMENTS</Text>
                <View style={s.twoColQuick}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.quickTeamTitle} numberOfLines={1}>
                      {homeName}
                    </Text>
                    <View style={s.quickBtnRow}>
                      <Pressable
                        style={s.quickBtn}
                        onPress={() => handleStandardQuickAction('HOME', 1)}
                      >
                        <Text style={s.quickBtnText}>+1</Text>
                      </Pressable>
                      <Pressable
                        style={s.quickBtn}
                        onPress={() => handleStandardQuickAction('HOME', 2)}
                      >
                        <Text style={s.quickBtnText}>+2</Text>
                      </Pressable>
                      {match.sportType === 'BASKETBALL' && (
                        <Pressable
                          style={s.quickBtn}
                          onPress={() => handleStandardQuickAction('HOME', 3)}
                        >
                          <Text style={s.quickBtnText}>+3</Text>
                        </Pressable>
                      )}
                    </View>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.quickTeamTitle} numberOfLines={1}>
                      {awayName}
                    </Text>
                    <View style={s.quickBtnRow}>
                      <Pressable
                        style={s.quickBtn}
                        onPress={() => handleStandardQuickAction('AWAY', 1)}
                      >
                        <Text style={s.quickBtnText}>+1</Text>
                      </Pressable>
                      <Pressable
                        style={s.quickBtn}
                        onPress={() => handleStandardQuickAction('AWAY', 2)}
                      >
                        <Text style={s.quickBtnText}>+2</Text>
                      </Pressable>
                      {match.sportType === 'BASKETBALL' && (
                        <Pressable
                          style={s.quickBtn}
                          onPress={() => handleStandardQuickAction('AWAY', 3)}
                        >
                          <Text style={s.quickBtnText}>+3</Text>
                        </Pressable>
                      )}
                    </View>
                  </View>
                </View>
              </View>
            )}

            {/* Period & Clock */}
            <View style={s.scoreGrid}>
              <View style={s.scoreField}>
                <Text style={s.fieldLabel}>
                  {isCricket ? 'OVERS' : 'CLOCK / SET'}
                </Text>
                <TextInput
                  style={s.textInput}
                  value={clockOrOvers}
                  onChangeText={setClockOrOvers}
                  placeholder={isCricket ? '14.3' : "67'"}
                  placeholderTextColor={colors.faint}
                />
              </View>
              <View style={s.scoreField}>
                <Text style={s.fieldLabel}>
                  {isCricket ? 'INNINGS' : 'HALF / PERIOD'}
                </Text>
                <TextInput
                  style={s.textInput}
                  value={periodLabel}
                  onChangeText={setPeriodLabel}
                  placeholder={isCricket ? '1st Innings' : '2nd Half'}
                  placeholderTextColor={colors.faint}
                />
              </View>
            </View>

            {/* Commentary / Status Note */}
            <Text style={s.fieldLabel}>LIVE STATUS NOTE</Text>
            <TextInput
              style={[s.textInput, { marginBottom: 14 }]}
              value={statusNote}
              onChangeText={setStatusNote}
              placeholder="e.g. Second half in progress • Colombo Lions leading"
              placeholderTextColor={colors.faint}
            />

            {/* Save Live Score Button */}
            <Pressable
              style={[s.saveBtn, saving && s.disabledBtn]}
              disabled={saving}
              onPress={handleSaveScore}
            >
              {saving ? (
                <ActivityIndicator size="small" color={colors.onStrong} />
              ) : (
                <>
                  <CheckIcon size={16} color={colors.onStrong} />
                  <Text style={s.saveBtnText}>Publish Live Score</Text>
                </>
              )}
            </Pressable>

            {/* Finish Match / Update Final Match Result Section */}
            <View style={s.completeSection}>
              <View style={s.completeHeader}>
                <TrophyIcon size={14} color={colors.text} />
                <Text style={s.completeTitle}>
                  {match.matchStatus === 'COMPLETED'
                    ? 'UPDATE MATCH RESULT & WINNER'
                    : 'FINISH MATCH & SET WINNER'}
                </Text>
              </View>
              <View style={s.winnerChipsRow}>
                {[
                  { id: match.homeTeamId, label: homeName },
                  { id: match.awayTeamId, label: awayName },
                  { id: '', label: 'Draw / N/R' },
                ].map((opt) => {
                  const selected = winnerTeamId === opt.id;
                  return (
                    <Pressable
                      key={opt.id || 'draw'}
                      style={[s.winnerChip, selected && s.winnerChipActive]}
                      onPress={() => setWinnerTeamId(opt.id)}
                    >
                      <Text
                        style={[
                          s.winnerChipText,
                          selected && s.winnerChipTextActive,
                        ]}
                        numberOfLines={1}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Pressable
                style={[s.completeBtn, saving && s.disabledBtn]}
                disabled={saving}
                onPress={handleCompleteMatch}
              >
                <Text style={s.completeBtnText}>
                  {match.matchStatus === 'COMPLETED'
                    ? 'Update Match Result'
                    : 'Complete Match'}
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = themedStyles((c) => ({
  backdrop: {
    flex: 1,
    backgroundColor: c.scrim,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: c.card,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    maxHeight: '88%',
    paddingTop: 18,
    paddingHorizontal: 18,
    paddingBottom: 24,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
    marginBottom: 14,
  },
  headerBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 3,
  },
  headerEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    color: c.accent,
    letterSpacing: 0.8,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: c.text,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: c.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    paddingBottom: 12,
  },
  errorBox: {
    backgroundColor: c.dangerSoft,
    borderWidth: 1,
    borderColor: c.dangerLine,
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: c.danger,
  },
  startMatchBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: c.strong,
    borderRadius: 12,
    paddingVertical: 12,
    marginBottom: 14,
  },
  startMatchText: {
    color: c.onStrong,
    fontSize: 13,
    fontWeight: '800',
  },
  scoreGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  scoreField: {
    flex: 1,
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: c.textSoft,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  scoreInput: {
    backgroundColor: c.background,
    borderWidth: 1,
    borderColor: c.lineStrong,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 20,
    fontWeight: '800',
    color: c.text,
    textAlign: 'center',
  },
  textInput: {
    backgroundColor: c.background,
    borderWidth: 1,
    borderColor: c.lineStrong,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    fontWeight: '600',
    color: c.text,
  },
  quickBox: {
    backgroundColor: c.background,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  quickHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: c.textSoft,
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  toggleRow: {
    flexDirection: 'row',
    gap: 6,
  },
  toggleChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: c.line,
  },
  toggleChipActive: {
    backgroundColor: c.strong,
  },
  toggleChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: c.textSoft,
  },
  toggleChipTextActive: {
    color: c.onStrong,
  },
  twoColQuick: {
    flexDirection: 'row',
    gap: 10,
  },
  quickTeamTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: c.text,
    marginBottom: 6,
  },
  quickBtnRow: {
    flexDirection: 'row',
    gap: 6,
  },
  quickBtn: {
    flex: 1,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.lineStrong,
    borderRadius: 8,
    paddingVertical: 9,
    alignItems: 'center',
  },
  quickBtnGreen: {
    backgroundColor: c.primaryStrong,
    borderColor: c.primaryStrong,
  },
  quickBtnDark: {
    backgroundColor: c.strong,
    borderColor: c.text,
  },
  quickBtnRed: {
    backgroundColor: c.dangerSolid,
    borderColor: c.dangerSolid,
  },
  quickBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: c.text,
  },
  quickBtnLightText: {
    fontSize: 12,
    fontWeight: '800',
    color: c.onStrong,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: c.primary,
    borderRadius: 12,
    paddingVertical: 13,
    marginBottom: 14,
  },
  saveBtnText: {
    color: c.onStrong,
    fontSize: 14,
    fontWeight: '800',
  },
  completeSection: {
    borderTopWidth: 1,
    borderTopColor: c.line,
    paddingTop: 14,
  },
  completeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  completeTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: c.text,
    letterSpacing: 0.5,
  },
  winnerChipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  winnerChip: {
    flex: 1,
    backgroundColor: c.subtle,
    borderRadius: 8,
    paddingVertical: 9,
    paddingHorizontal: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: c.line,
  },
  winnerChipActive: {
    backgroundColor: c.strong,
    borderColor: c.text,
  },
  winnerChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: c.textSoft,
  },
  winnerChipTextActive: {
    color: c.onStrong,
  },
  completeBtn: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: c.text,
    paddingVertical: 11,
    alignItems: 'center',
    backgroundColor: c.card,
  },
  completeBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: c.text,
  },
  disabledBtn: {
    opacity: 0.6,
  },
}));
