import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Alert } from '../../utils/alert';
import { pickReceiptDocument } from '../../utils/receipts';
import * as ImagePicker from 'expo-image-picker';
import { matchService } from '../../services/matchService';
import { teamService } from '../../services/teamService';
import { tournamentService } from '../../services/tournamentService';
import { Match } from '../../types/match.types';
import {
  SportType,
  Team,
  TeamInvitation,
  TeamMember,
  TeamMemberRole,
} from '../../types/team.types';
import { Tournament, TournamentRegistration } from '../../types/tournament.types';
import {
  BackIcon,
  CalendarIcon,
  CheckIcon,
  ChevronDownIcon,
  CloseIcon,
  LocationPinIcon,
  TrophyIcon,
  UsersIcon,
} from '../../components/AppIcons';
import { useOrgStyles } from '../organizer/organizerStyles';
import { useColors } from '../../theme/theme';
import { ImageField } from '../../components/ImageField';

function getInitials(name?: string | null, fallback = 'PL'): string {
  const clean = (name || '').trim();
  if (!clean) return fallback;
  return clean
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
}

function formatRoleLabel(role?: TeamMemberRole): string {
  if (role === 'CAPTAIN') return 'Captain';
  if (role === 'VICE_CAPTAIN') return 'Vice Captain';
  return 'Squad Player';
}

// ── 03 / Squad & Join Requests ────────────────────────────────────────────────
export function SquadManagementView({
  team,
  joinRequests,
  invitations,
  managerUserId,
  accessToken,
  onBack,
  onChanged,
}: {
  team: Team;
  joinRequests: TeamInvitation[];
  invitations: TeamInvitation[];
  managerUserId: string;
  accessToken?: string;
  onBack: () => void;
  onChanged: () => void;
}) {
  const s = useOrgStyles();
  const colors = useColors();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [matchingPlayers, setMatchingPlayers] = useState<
    Array<{ id: string; fullName: string; email: string }>
  >([]);
  const [sendingInvite, setSendingInvite] = useState(false);
  const [roleModalMember, setRoleModalMember] = useState<TeamMember | null>(null);
  const [memberRole, setMemberRole] = useState<TeamMemberRole>('SQUAD_PLAYER');
  const [jerseyDraft, setJerseyDraft] = useState('');
  const [savingMember, setSavingMember] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  useEffect(() => {
    if (!inviteOpen || inviteEmail.trim().length < 2 || !accessToken) {
      setMatchingPlayers([]);
      return;
    }
    const timer = setTimeout(() => {
      teamService
        .searchRegisteredPlayers(inviteEmail.trim(), accessToken)
        .then(setMatchingPlayers)
        .catch(() => setMatchingPlayers([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [inviteEmail, inviteOpen, accessToken]);

  const handleRespondJoin = async (reqId: string, accept: boolean) => {
    if (!accessToken) return;
    setBusyId(reqId);
    setFeedback(null);
    try {
      if (accept) {
        await teamService.acceptJoinRequest(team.id, reqId, accessToken);
        setFeedback({ text: 'Player added to squad.' });
      } else {
        await teamService.rejectJoinRequest(team.id, reqId, accessToken);
        setFeedback({ text: 'Join request declined.' });
      }
      onChanged();
    } catch (err: any) {
      setFeedback({ text: err?.message || 'Action failed.', isError: true });
    } finally {
      setBusyId(null);
    }
  };

  const handleSendInvite = async () => {
    if (!accessToken || !inviteEmail.trim()) return;
    setSendingInvite(true);
    setFeedback(null);
    try {
      await teamService.createInvitation(team.id, inviteEmail.trim(), accessToken);
      setInviteEmail('');
      setInviteOpen(false);
      onChanged();
      setFeedback({ text: 'Invitation sent to player.' });
    } catch (err: any) {
      Alert.alert('Invite Error', err?.message || 'Could not send invitation.');
    } finally {
      setSendingInvite(false);
    }
  };

  const handleCancelInvite = async (inviteId: string) => {
    if (!accessToken) return;
    setBusyId(inviteId);
    try {
      await teamService.cancelInvitation(team.id, inviteId, accessToken);
      onChanged();
    } catch (err: any) {
      setFeedback({ text: err?.message || 'Could not cancel invite.', isError: true });
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveMember = async (member: TeamMember) => {
    if (!accessToken) return;
    setBusyId(member.id);
    setFeedback(null);
    try {
      await teamService.removeTeamMember(team.id, member.id, accessToken);
      onChanged();
      setFeedback({
        text: `${member.user?.displayName || 'Player'} removed from squad.`,
      });
    } catch (err: any) {
      setFeedback({ text: err?.message || 'Could not remove member.', isError: true });
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveRole = async () => {
    if (!accessToken || !roleModalMember) return;
    const jersey = jerseyDraft.trim() ? parseInt(jerseyDraft.trim(), 10) : undefined;
    setSavingMember(true);
    try {
      await teamService.updateMemberRole(
        team.id,
        roleModalMember.id,
        { memberRole, jerseyNumber: jersey },
        accessToken,
      );
      setRoleModalMember(null);
      onChanged();
      setFeedback({ text: 'Player role updated.' });
    } catch (err: any) {
      Alert.alert('Update Error', err?.message || 'Could not update role.');
    } finally {
      setSavingMember(false);
    }
  };

  const members = team.members || [];
  const pendingInvites = invitations.filter((i) => i.status === 'PENDING');

  return (
    <ScrollView
      style={s.scroll}
      contentContainerStyle={s.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <Pressable style={s.backLinkRow} onPress={onBack}>
        <BackIcon size={15} color={colors.muted} />
        <Text style={s.backLinkText}>Back to My team</Text>
      </Pressable>

      <Text style={s.pageTitle}>Squad management</Text>
      <Text style={s.pageSubtitle}>
        {team.teamName} · {members.length} players
      </Text>

      {feedback && (
        <View style={[s.feedbackBox, feedback.isError && s.feedbackBoxErr]}>
          <Text style={[s.feedbackText, feedback.isError && s.feedbackTextErr]}>
            {feedback.text}
          </Text>
        </View>
      )}

      <Pressable style={s.navyPrimaryBtnSelf} onPress={() => setInviteOpen(true)}>
        <Text style={s.navyPrimaryText}>Invite player</Text>
      </Pressable>

      {/* Join Requests */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 10,
        }}
      >
        <Text style={[s.sectionHeading, { marginBottom: 0 }]}>Join requests</Text>
        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.olive }}>
          {joinRequests.length} pending
        </Text>
      </View>

      {joinRequests.length === 0 ? (
        <View style={[s.listCard, { marginBottom: 18 }]}>
          <Text style={s.listCardSub}>No pending player join requests right now.</Text>
        </View>
      ) : (
        joinRequests.map((req) => (
          <View key={req.id} style={s.listCard}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
              <View style={s.softIconCircleSlate}>
                <Text style={{ fontSize: 12, fontWeight: '800', color: colors.text }}>
                  {getInitials(req.invitedUser?.displayName, 'PL')}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.listCardTitle}>
                  {req.invitedUser?.displayName || 'SportLK Player'}
                </Text>
                <Text style={s.listCardSub}>
                  {req.invitedUser?.email || formatRoleLabel('SQUAD_PLAYER')}
                </Text>
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable
                style={[
                  s.heroLimeBtn,
                  { paddingVertical: 8, paddingHorizontal: 18 },
                  busyId === req.id && { opacity: 0.6 },
                ]}
                disabled={busyId === req.id}
                onPress={() => void handleRespondJoin(req.id, true)}
              >
                <Text style={s.heroLimeBtnText}>Accept</Text>
              </Pressable>
              <Pressable
                style={[s.outlineBtnSelf, { paddingVertical: 8, paddingHorizontal: 18 }]}
                disabled={busyId === req.id}
                onPress={() => void handleRespondJoin(req.id, false)}
              >
                <Text style={s.outlineBtnText}>Reject</Text>
              </Pressable>
            </View>
          </View>
        ))
      )}

      {/* Pending Invitations */}
      {pendingInvites.length > 0 && (
        <View style={{ marginBottom: 16 }}>
          <Text style={s.sectionHeading}>Sent invitations</Text>
          {pendingInvites.map((inv) => (
            <View key={inv.id} style={s.listCard}>
              <View style={s.listCardTop}>
                <Text style={s.listCardTitle} numberOfLines={1}>
                  {inv.invitedUser?.displayName || inv.invitedUser?.email || 'Invited player'}
                </Text>
                <Pressable
                  disabled={busyId === inv.id}
                  onPress={() => void handleCancelInvite(inv.id)}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.danger }}>
                    Cancel
                  </Text>
                </Pressable>
              </View>
              <Text style={s.listCardSub}>{inv.invitedUser?.email || 'Awaiting response'}</Text>
            </View>
          ))}
        </View>
      )}

      {/* Current Squad */}
      <Text style={[s.sectionHeading, { marginTop: 6 }]}>Current squad</Text>
      {members.length === 0 ? (
        <View style={s.listCard}>
          <Text style={s.listCardSub}>No squad players listed yet.</Text>
        </View>
      ) : (
        members.map((m) => {
          const isManagerSelf = String(m.userId) === String(managerUserId);
          return (
            <View key={m.id} style={s.quickActionRow}>
              <View style={s.softIconCircleSlate}>
                <Text style={{ fontSize: 12, fontWeight: '800', color: colors.text }}>
                  {getInitials(m.user?.displayName, 'PL')}
                </Text>
              </View>
              <Pressable
                style={s.quickActionCopy}
                onPress={() => {
                  setRoleModalMember(m);
                  setMemberRole(m.memberRole || 'SQUAD_PLAYER');
                  setJerseyDraft(
                    m.jerseyNumber !== null && m.jerseyNumber !== undefined
                      ? String(m.jerseyNumber)
                      : '',
                  );
                }}
              >
                <Text style={s.quickActionTitle}>
                  {m.user?.displayName || 'Squad Member'}
                </Text>
                <Text style={s.quickActionSub}>
                  {isManagerSelf
                    ? 'Team Manager'
                    : `${formatRoleLabel(m.memberRole)}${
                        m.jerseyNumber !== null && m.jerseyNumber !== undefined
                          ? ` · #${m.jerseyNumber}`
                          : ''
                      }`}
                </Text>
              </Pressable>

              {isManagerSelf ? (
                <View style={s.activeBadgePill}>
                  <Text style={s.activeBadgeText}>Active</Text>
                </View>
              ) : (
                <Pressable
                  disabled={busyId === m.id}
                  onPress={() => void handleRemoveMember(m)}
                  style={{ paddingHorizontal: 8, paddingVertical: 6 }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.muted }}>
                    {busyId === m.id ? '...' : 'Remove'}
                  </Text>
                </Pressable>
              )}
            </View>
          );
        })
      )}

      {/* Modal: Invite Player */}
      <Modal
        visible={inviteOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setInviteOpen(false)}
      >
        <View style={s.modalBackdrop}>
          <Pressable style={{ flex: 1 }} onPress={() => setInviteOpen(false)} />
          <View style={s.modalCard}>
            <View style={[s.listCardTop, { marginBottom: 10 }]}>
              <Text style={s.listCardTitle}>Invite player to {team.teamName}</Text>
              <Pressable onPress={() => setInviteOpen(false)}>
                <CloseIcon size={18} color={colors.text} />
              </Pressable>
            </View>
            <Text style={s.fieldLabel}>Player email or name</Text>
            <TextInput
              style={s.inputBox}
              value={inviteEmail}
              onChangeText={setInviteEmail}
              placeholder="player@email.com"
              placeholderTextColor={colors.faint}
              autoCapitalize="none"
            />
            {matchingPlayers.length > 0 && (
              <ScrollView style={{ maxHeight: 160, marginTop: 8 }}>
                {matchingPlayers.map((p) => (
                  <Pressable
                    key={p.id}
                    style={{
                      paddingVertical: 9,
                      borderBottomWidth: 1,
                      borderBottomColor: colors.line,
                    }}
                    onPress={() => setInviteEmail(p.email)}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                      {p.fullName}
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.muted }}>{p.email}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}
            <Pressable
              style={[
                s.navyPrimaryBtn,
                { marginTop: 16 },
                sendingInvite && { opacity: 0.6 },
              ]}
              disabled={sendingInvite}
              onPress={handleSendInvite}
            >
              <Text style={s.navyPrimaryText}>
                {sendingInvite ? 'Sending...' : 'Send invitation'}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Modal: Edit Squad Member Role & Jersey */}
      <Modal
        visible={Boolean(roleModalMember)}
        transparent
        animationType="fade"
        onRequestClose={() => setRoleModalMember(null)}
      >
        <View style={s.modalBackdrop}>
          <Pressable style={{ flex: 1 }} onPress={() => setRoleModalMember(null)} />
          <View style={s.modalCard}>
            <View style={[s.listCardTop, { marginBottom: 10 }]}>
              <Text style={s.listCardTitle}>
                {roleModalMember?.user?.displayName || 'Squad Player'}
              </Text>
              <Pressable onPress={() => setRoleModalMember(null)}>
                <CloseIcon size={18} color={colors.text} />
              </Pressable>
            </View>
            <Text style={s.fieldLabel}>Role</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {(['CAPTAIN', 'VICE_CAPTAIN', 'SQUAD_PLAYER'] as TeamMemberRole[]).map((r) => (
                <Pressable
                  key={r}
                  style={[s.selectorChip, memberRole === r && s.selectorChipActive]}
                  onPress={() => setMemberRole(r)}
                >
                  <Text
                    style={[
                      s.selectorChipText,
                      memberRole === r && s.selectorChipTextActive,
                    ]}
                  >
                    {formatRoleLabel(r)}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Text style={s.fieldLabel}>Jersey number</Text>
            <TextInput
              style={s.inputBox}
              value={jerseyDraft}
              onChangeText={setJerseyDraft}
              keyboardType="numeric"
              placeholder="e.g. 10"
              placeholderTextColor={colors.faint}
            />
            <Pressable
              style={[s.navyPrimaryBtn, { marginTop: 16 }, savingMember && { opacity: 0.6 }]}
              disabled={savingMember}
              onPress={handleSaveRole}
            >
              <Text style={s.navyPrimaryText}>
                {savingMember ? 'Saving...' : 'Save role'}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

// ── 07 -> 08 -> 09 Registration, Payment Receipt & Confirmation ───────────────
export function TournamentRegistrationFlowView({
  tournament,
  teams,
  initialStep = 'REGISTER',
  initialTeamId,
  accessToken,
  onBack,
  onViewRegistrations,
  onCompleted,
}: {
  tournament: Tournament;
  teams: Team[];
  initialStep?: 'REGISTER' | 'PAYMENT';
  initialTeamId?: string;
  accessToken?: string;
  onBack: () => void;
  onViewRegistrations: () => void;
  onCompleted: () => void;
}) {
  const s = useOrgStyles();
  const colors = useColors();
  const eligibleTeams = teams.filter(
    (t) =>
      t.status === 'ACTIVE' &&
      (!t.sportType || !tournament.sportType || t.sportType === tournament.sportType),
  );
  const pool = eligibleTeams.length > 0 ? eligibleTeams : teams;

  const [step, setStep] = useState<'REGISTER' | 'PAYMENT' | 'RECEIPT'>(initialStep);
  const [selectedTeamId, setSelectedTeamId] = useState<string>(
    initialTeamId || pool[0]?.id || '',
  );
  const [showTeamPicker, setShowTeamPicker] = useState(false);
  const [agreed, setAgreed] = useState(true);
  const [receiptDataUrl, setReceiptDataUrl] = useState<string | null>(null);
  const [receiptLabel, setReceiptLabel] = useState<string | null>(null);
  const [paymentRef, setPaymentRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedReg, setSubmittedReg] = useState<TournamentRegistration | null>(null);

  const selectedTeam = pool.find((t) => t.id === selectedTeamId) || pool[0] || null;
  const fee = Number(tournament.registrationFee || 0);
  const activePlayersCount = selectedTeam?.members?.length ?? selectedTeam?.playersCount ?? 0;

  const applyPickedAsset = (asset: ImagePicker.ImagePickerAsset) => {
    const mime = asset.mimeType || 'image/jpeg';
    if (asset.base64) {
      setReceiptDataUrl(`data:${mime};base64,${asset.base64}`);
      setReceiptLabel(asset.fileName || 'receipt.jpg');
    } else if (asset.uri) {
      setReceiptDataUrl(asset.uri);
      setReceiptLabel(asset.fileName || 'receipt.jpg');
    }
    setError(null);
  };

  const handlePickReceiptImage = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setError('Allow photo library permission to attach a payment slip.');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.45,
        base64: true,
      });
      if (!res.canceled && res.assets?.[0]) applyPickedAsset(res.assets[0]);
    } catch (err: any) {
      setError(err?.message || 'Could not pick receipt image.');
    }
  };

  const handlePickReceiptPdf = async () => {
    try {
      const picked = await pickReceiptDocument('application/pdf');
      if (!picked) return;
      setReceiptDataUrl(picked.dataUrl);
      setReceiptLabel(picked.name);
      setError(null);
    } catch (err: any) {
      setError(err?.message || 'Could not pick PDF receipt.');
    }
  };

  const handleSubmitRegistration = async () => {
    if (!accessToken || !selectedTeam) {
      setError('Select an active team first.');
      return;
    }
    if (fee > 0 && !receiptDataUrl) {
      setError(
        `Entry fee is LKR ${fee.toLocaleString()}. Attach your bank slip or receipt image before submitting.`,
      );
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const reg = await tournamentService.registerTeam(
        accessToken,
        tournament.id,
        selectedTeam.id,
        {
          receiptImageUrl: receiptDataUrl || undefined,
          paymentReference: paymentRef.trim() || undefined,
        },
      );
      setSubmittedReg(reg);
      setStep('RECEIPT');
      onCompleted();
    } catch (err: any) {
      setError(err?.message || 'Could not submit team registration.');
    } finally {
      setSubmitting(false);
    }
  };

  if (step === 'RECEIPT') {
    const isConfirmed = submittedReg?.registrationStatus === 'CONFIRMED';
    return (
      <ScrollView
        style={s.scroll}
        contentContainerStyle={[s.scrollContent, { alignItems: 'center', paddingTop: 32 }]}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            s.softIconCircle,
            { width: 64, height: 64, borderRadius: 32, marginBottom: 16 },
          ]}
        >
          <CheckIcon size={28} color={colors.olive} />
        </View>
        <Text style={s.pageTitle}>
          {isConfirmed ? "You're in!" : 'Registration submitted!'}
        </Text>
        <Text style={[s.pageSubtitle, { textAlign: 'center', marginBottom: 14 }]}>
          {isConfirmed
            ? 'Your team registration is confirmed.'
            : 'Submitted with receipt for organizer verification.'}
        </Text>

        <Text style={{ fontSize: 28, fontWeight: '900', color: colors.text, marginBottom: 6 }}>
          {fee > 0 ? `LKR ${fee.toLocaleString()}` : 'Free Entry'}
        </Text>
        <Text
          style={{
            fontSize: 12,
            fontWeight: '700',
            color: isConfirmed ? colors.olive : colors.warning,
            marginBottom: 22,
          }}
        >
          {isConfirmed ? 'Confirmed entry' : 'Pending organizer approval'}
        </Text>

        <View style={[s.listCard, { width: '100%' }]}>
          <View style={s.listCardTop}>
            <Text style={s.listCardSub}>Tournament</Text>
            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
              {tournament.tournamentName}
            </Text>
          </View>
          <View style={[s.listCardTop, { marginTop: 10 }]}>
            <Text style={s.listCardSub}>Team</Text>
            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
              {selectedTeam?.teamName || 'Squad'}
            </Text>
          </View>
          <View style={[s.listCardTop, { marginTop: 10 }]}>
            <Text style={s.listCardSub}>Reference</Text>
            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
              {submittedReg?.paymentReference || paymentRef.trim() || receiptLabel || 'None'}
            </Text>
          </View>
        </View>

        <Pressable
          style={[s.navyPrimaryBtn, { alignSelf: 'flex-start', marginTop: 10 }]}
          onPress={onViewRegistrations}
        >
          <Text style={s.navyPrimaryText}>View registrations</Text>
        </Pressable>
      </ScrollView>
    );
  }

  if (step === 'PAYMENT') {
    return (
      <ScrollView
        style={s.scroll}
        contentContainerStyle={s.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Pressable style={s.backLinkRow} onPress={() => setStep('REGISTER')}>
          <BackIcon size={15} color={colors.muted} />
          <Text style={s.backLinkText}>Back to registration</Text>
        </Pressable>

        <Text style={s.pageTitle}>Complete registration</Text>
        <Text style={s.pageSubtitle}>Review your tournament entry.</Text>

        {error && (
          <View style={[s.feedbackBox, s.feedbackBoxErr]}>
            <Text style={[s.feedbackText, s.feedbackTextErr]}>{error}</Text>
          </View>
        )}

        <View style={s.listCard}>
          <Text style={s.listCardTitle}>{tournament.tournamentName}</Text>
          <Text style={[s.listCardSub, { marginTop: 2 }]}>
            {selectedTeam?.teamName || 'Selected team'} · Team entry
          </Text>
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginTop: 12,
              paddingTop: 10,
              borderTopWidth: 1,
              borderTopColor: colors.line,
            }}
          >
            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
              Total
            </Text>
            <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
              {fee > 0 ? `LKR ${fee.toLocaleString()}` : 'Free'}
            </Text>
          </View>
        </View>

        <Text style={s.fieldLabel}>Payment reference (optional)</Text>
        <TextInput
          style={s.inputBox}
          value={paymentRef}
          onChangeText={setPaymentRef}
          placeholder="e.g. Bank Transfer Ref / Slip #1042"
          placeholderTextColor={colors.faint}
        />

        <Text style={s.fieldLabel}>
          {fee > 0 ? 'Payment receipt (required)' : 'Receipt or supporting document (optional)'}
        </Text>
        <View style={s.listCard}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable style={s.outlineBtnSelf} onPress={handlePickReceiptImage}>
              <Text style={s.outlineBtnText}>Choose receipt photo</Text>
            </Pressable>
            <Pressable style={s.outlineBtnSelf} onPress={handlePickReceiptPdf}>
              <Text style={s.outlineBtnText}>Choose PDF</Text>
            </Pressable>
          </View>
          {receiptDataUrl && (
            <View style={{ marginTop: 10 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.olive }}>
                Attached: {receiptLabel || 'Payment slip'}
              </Text>
              {!receiptDataUrl.startsWith('data:application/pdf') && (
                <Image
                  source={{ uri: receiptDataUrl }}
                  style={{ width: '100%', height: 140, borderRadius: 10, marginTop: 8 }}
                  resizeMode="contain"
                />
              )}
            </View>
          )}
        </View>

        <Pressable
          style={[
            s.navyPrimaryBtn,
            { alignSelf: 'flex-start', marginTop: 6 },
            submitting && { opacity: 0.6 },
          ]}
          disabled={submitting}
          onPress={handleSubmitRegistration}
        >
          {submitting ? (
            <ActivityIndicator size="small" color={colors.onStrong} />
          ) : (
            <Text style={s.navyPrimaryText}>Submit registration</Text>
          )}
        </Pressable>
      </ScrollView>
    );
  }

  // Step 07: Register your team
  return (
    <ScrollView
      style={s.scroll}
      contentContainerStyle={s.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <Pressable style={s.backLinkRow} onPress={onBack}>
        <BackIcon size={15} color={colors.muted} />
        <Text style={s.backLinkText}>Back to tournament</Text>
      </Pressable>

      <Text style={s.pageTitle}>Register your team</Text>
      <Text style={s.pageSubtitle}>{tournament.tournamentName}</Text>

      {error && (
        <View style={[s.feedbackBox, s.feedbackBoxErr]}>
          <Text style={[s.feedbackText, s.feedbackTextErr]}>{error}</Text>
        </View>
      )}

      {pool.length === 0 ? (
        <View style={s.listCard}>
          <Text style={s.listCardTitle}>No eligible active teams</Text>
          <Text style={s.listCardSub}>
            Create an active {tournament.sportType.toLowerCase()} team first in the My team tab.
          </Text>
        </View>
      ) : (
        <>
          <Text style={s.fieldLabel}>Team</Text>
          <Pressable
            style={s.selectBox}
            onPress={() => setShowTeamPicker((v) => !v)}
          >
            <Text style={s.selectBoxText}>
              {selectedTeam?.teamName || 'Select team'}
            </Text>
            <ChevronDownIcon size={15} color={colors.muted} />
          </Pressable>
          {showTeamPicker && (
            <View style={[s.listCard, { marginTop: 6, padding: 8 }]}>
              {pool.map((t) => (
                <Pressable
                  key={t.id}
                  style={{
                    paddingVertical: 9,
                    paddingHorizontal: 10,
                    borderRadius: 8,
                    backgroundColor:
                      t.id === selectedTeam?.id ? colors.oliveSoft : 'transparent',
                  }}
                  onPress={() => {
                    setSelectedTeamId(t.id);
                    setShowTeamPicker(false);
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                    {t.teamName} ({t.sportType})
                  </Text>
                </Pressable>
              ))}
            </View>
          )}

          <View style={{ marginTop: 14, gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <UsersIcon size={18} color={colors.muted} />
              <View>
                <Text style={s.quickActionTitle}>Squad eligibility</Text>
                <Text style={s.quickActionSub}>
                  {activePlayersCount} active players · Eligible
                </Text>
              </View>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <CalendarIcon size={18} color={colors.muted} />
              <View>
                <Text style={s.quickActionTitle}>Event date</Text>
                <Text style={s.quickActionSub}>
                  {new Date(tournament.startDate).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </Text>
              </View>
            </View>
          </View>

          <View
            style={[
              s.listCard,
              {
                marginTop: 18,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              },
            ]}
          >
            <Text style={s.listCardSub}>Team registration fee</Text>
            <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
              {fee > 0 ? `LKR ${fee.toLocaleString()}` : 'Free'}
            </Text>
          </View>

          <Pressable
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              marginBottom: 18,
            }}
            onPress={() => setAgreed((v) => !v)}
          >
            <View style={[s.checkboxBox, agreed && s.checkboxBoxChecked]}>
              {agreed && <CheckIcon size={12} color={colors.text} />}
            </View>
            <Text style={[s.listCardSub, { flex: 1 }]}>
              I confirm my team meets the tournament rules and agrees to participate.
            </Text>
          </Pressable>

          <Pressable
            style={[
              s.navyPrimaryBtn,
              { alignSelf: 'flex-start' },
              !agreed && { opacity: 0.5 },
            ]}
            disabled={!agreed}
            onPress={() => {
              if (fee === 0) {
                void handleSubmitRegistration();
              } else {
                setStep('PAYMENT');
              }
            }}
          >
            <Text style={s.navyPrimaryText}>
              {fee > 0 ? 'Continue to payment' : 'Register my team'}
            </Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}

// ── 10 / My Registrations ─────────────────────────────────────────────────────
export function MyRegistrationsView({
  registrations,
  loading,
  onBack,
  onCompletePayment,
  onOpenTournament,
}: {
  registrations: TournamentRegistration[];
  loading: boolean;
  onBack: () => void;
  onCompletePayment: (reg: TournamentRegistration) => void;
  onOpenTournament: (tournament: Tournament) => void;
}) {
  const s = useOrgStyles();
  const colors = useColors();
  return (
    <ScrollView
      style={s.scroll}
      contentContainerStyle={s.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <Pressable style={s.backLinkRow} onPress={onBack}>
        <BackIcon size={15} color={colors.muted} />
        <Text style={s.backLinkText}>Back</Text>
      </Pressable>

      <Text style={s.pageTitle}>Your tournament entries</Text>
      <Text style={s.pageSubtitle}>Registrations and payment status.</Text>

      {loading ? (
        <ActivityIndicator size="small" color={colors.strong} style={{ marginVertical: 20 }} />
      ) : registrations.length === 0 ? (
        <View style={s.listCard}>
          <Text style={s.listCardTitle}>No tournament entries yet</Text>
          <Text style={s.listCardSub}>
            Browse open tournaments in the Tournaments tab to enter your team.
          </Text>
        </View>
      ) : (
        registrations.map((reg) => {
          const isConfirmed = reg.registrationStatus === 'CONFIRMED';
          const isPending = reg.registrationStatus === 'PAYMENT_PENDING';
          const fee = Number(reg.tournament?.registrationFee || 0);
          const startDate = reg.tournament?.startDate
            ? new Date(reg.tournament.startDate).toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })
            : '';

          return (
            <View key={reg.id} style={s.listCard}>
              <View style={s.listCardTop}>
                <Text style={s.listCardTitle} numberOfLines={1}>
                  {reg.tournament?.tournamentName || 'Tournament Entry'}
                </Text>
                <View
                  style={[
                    s.statusMiniPill,
                    {
                      backgroundColor: isConfirmed
                        ? colors.oliveSoft
                        : isPending
                        ? colors.warningSoft
                        : colors.dangerSoft,
                    },
                  ]}
                >
                  <Text
                    style={[
                      s.statusMiniText,
                      {
                        color: isConfirmed
                          ? colors.olive
                          : isPending
                          ? colors.warning
                          : colors.danger,
                      },
                    ]}
                  >
                    {isConfirmed ? 'Confirmed' : isPending ? 'Pending' : 'Disqualified'}
                  </Text>
                </View>
              </View>

              <Text style={s.listCardSub}>
                {reg.team?.teamName || 'Squad'}
                {startDate ? ` · ${startDate}` : ''}
              </Text>

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginTop: 12,
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                  {fee > 0 ? `LKR ${fee.toLocaleString()}` : 'Free'}
                </Text>
                {isPending ? (
                  <Pressable
                    style={s.outlineBtnSelf}
                    onPress={() => onCompletePayment(reg)}
                  >
                    <Text style={s.outlineBtnText}>
                      {reg.receiptImageUrl ? 'Update receipt' : 'Complete payment'}
                    </Text>
                  </Pressable>
                ) : (
                  reg.tournament && (
                    <Pressable
                      style={s.outlineBtnSelf}
                      onPress={() => onOpenTournament(reg.tournament!)}
                    >
                      <Text style={s.outlineBtnText}>View tournament</Text>
                    </Pressable>
                  )
                )}
              </View>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

// ── 11 / Match Result Verification ────────────────────────────────────────────
export function MatchVerificationView({
  match,
  accessToken,
  onBack,
  onVerified,
}: {
  match: Match;
  accessToken?: string;
  onBack: () => void;
  onVerified: (updated: Match) => void;
}) {
  const s = useOrgStyles();
  const colors = useColors();
  const [submitting, setSubmitting] = useState(false);
  const [showDisputeNote, setShowDisputeNote] = useState(false);
  const [notes, setNotes] = useState('');
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  const verificationStatus = match.score?.detailedScorecardJson?.teamVerificationStatus;
  const homeShort =
    match.homeTeam?.shortName ||
    getInitials(match.homeTeam?.teamName, 'HM');
  const awayShort =
    match.awayTeam?.shortName ||
    getInitials(match.awayTeam?.teamName, 'AW');

  const submitAction = async (action: 'CONFIRMED' | 'DISPUTED') => {
    if (!accessToken) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const updated = await matchService.verifyMatchResult(
        accessToken,
        match.id,
        action,
        notes,
      );
      onVerified(updated);
      setShowDisputeNote(false);
      setFeedback({
        text:
          action === 'CONFIRMED'
            ? 'Match result confirmed.'
            : 'Match result flagged for organizer review.',
      });
    } catch (err: any) {
      setFeedback({ text: err?.message || 'Verification failed.', isError: true });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      style={s.scroll}
      contentContainerStyle={s.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <Pressable style={s.backLinkRow} onPress={onBack}>
        <BackIcon size={15} color={colors.muted} />
        <Text style={s.backLinkText}>Back</Text>
      </Pressable>

      <Text style={s.pageTitle}>Confirm match result</Text>
      <Text style={s.pageSubtitle}>Check the result before it becomes final.</Text>

      {feedback && (
        <View style={[s.feedbackBox, feedback.isError && s.feedbackBoxErr]}>
          <Text style={[s.feedbackText, feedback.isError && s.feedbackTextErr]}>
            {feedback.text}
          </Text>
        </View>
      )}

      <View style={s.listCard}>
        <View style={s.listCardTop}>
          <Text style={s.listCardSub}>
            {match.tournament?.tournamentName || 'Tournament Match'}
          </Text>
          <View style={s.liveTagPill}>
            <Text style={s.liveTagText}>
              {match.matchStatus === 'COMPLETED' ? 'FINAL' : match.matchStatus}
            </Text>
          </View>
        </View>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-around',
            paddingVertical: 16,
          }}
        >
          <View style={{ alignItems: 'center', flex: 1 }}>
            <View style={s.monogramPill}>
              <Text style={s.monogramText}>{homeShort}</Text>
            </View>
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text, textAlign: 'center' }}>
              {match.homeTeam?.teamName || 'Home Team'}
            </Text>
          </View>

          <View style={{ alignItems: 'center', paddingHorizontal: 10 }}>
            <Text style={{ fontSize: 24, fontWeight: '900', color: colors.text }}>
              {match.score?.homeTeamScoreDisplay || '0'} : {match.score?.awayTeamScoreDisplay || '0'}
            </Text>
            <Text style={s.listCardSub}>
              {match.score?.detailedScorecardJson?.currentInningsOrHalf || 'Full time'}
            </Text>
          </View>

          <View style={{ alignItems: 'center', flex: 1 }}>
            <View style={[s.monogramPill, s.monogramPillAlt]}>
              <Text style={s.monogramText}>{awayShort}</Text>
            </View>
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text, textAlign: 'center' }}>
              {match.awayTeam?.teamName || 'Away Team'}
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <LocationPinIcon size={13} color={colors.muted} />
          <Text style={s.listCardSub}>
            {match.sportType} · {match.venue?.venueName || 'Verified Ground'}
          </Text>
        </View>
      </View>

      <View style={s.listCard}>
        <Text
          style={{
            fontSize: 12,
            fontWeight: '800',
            color:
              verificationStatus === 'CONFIRMED'
                ? colors.olive
                : verificationStatus === 'DISPUTED'
                ? colors.danger
                : colors.warning,
            marginBottom: 6,
          }}
        >
          {verificationStatus === 'CONFIRMED'
            ? 'Result confirmed'
            : verificationStatus === 'DISPUTED'
            ? 'Result disputed'
            : 'Awaiting verification'}
        </Text>
        <Text style={s.listCardSub}>
          Submitted by the tournament organizer. Confirm the score or flag an issue.
        </Text>
      </View>

      {showDisputeNote && (
        <View style={{ marginBottom: 12 }}>
          <Text style={s.fieldLabel}>Reason for dispute</Text>
          <TextInput
            style={s.inputBox}
            value={notes}
            onChangeText={setNotes}
            placeholder="Describe the score discrepancy..."
            placeholderTextColor={colors.faint}
          />
        </View>
      )}

      <View style={{ alignSelf: 'flex-start', gap: 10 }}>
        <Pressable
          style={[s.navyPrimaryBtn, submitting && { opacity: 0.6 }]}
          disabled={submitting}
          onPress={() => void submitAction('CONFIRMED')}
        >
          <Text style={s.navyPrimaryText}>Confirm result</Text>
        </Pressable>

        <Pressable
          style={s.outlineBtnSelf}
          disabled={submitting}
          onPress={() => {
            if (!showDisputeNote) {
              setShowDisputeNote(true);
            } else {
              void submitAction('DISPUTED');
            }
          }}
        >
          <Text style={s.outlineBtnText}>
            {showDisputeNote ? 'Submit dispute note' : 'Dispute result'}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

// ── Modal: Create or Edit Team ────────────────────────────────────────────────
const TEAM_SPORTS: SportType[] = [
  'FUTSAL',
  'CRICKET',
  'FOOTBALL',
  'BADMINTON',
  'BASKETBALL',
  'VOLLEYBALL',
];

export function TeamEditorModal({
  visible,
  mode,
  team,
  userId,
  defaultCity,
  accessToken,
  onClose,
  onSaved,
}: {
  visible: boolean;
  mode: 'create' | 'edit';
  team?: Team | null;
  userId: string;
  defaultCity?: string;
  accessToken?: string;
  onClose: () => void;
  onSaved: (saved: Team) => void;
}) {
  const s = useOrgStyles();
  const colors = useColors();
  const [name, setName] = useState('');
  const [sportType, setSportType] = useState<SportType>('FUTSAL');
  const [city, setCity] = useState(defaultCity || 'Colombo');
  const [bio, setBio] = useState('');
  const [logo, setLogo] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    if (mode === 'edit' && team) {
      setName(team.teamName);
      setSportType(team.sportType);
      setCity(team.primaryLocationCity || defaultCity || 'Colombo');
      setBio(team.teamBio || '');
      setLogo(team.logoUrl || '');
    } else {
      setName('');
      setSportType('FUTSAL');
      setCity(defaultCity || 'Colombo');
      setBio('');
      setLogo('');
    }
    setError(null);
  }, [visible, mode, team, defaultCity]);

  const handleSave = async () => {
    if (!accessToken || name.trim().length < 2) {
      setError('Enter a valid team name.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const saved =
        mode === 'edit' && team
          ? await teamService.updateTeam(
              team.id,
              {
                teamName: name.trim(),
                primaryLocationCity: city.trim() || undefined,
                teamBio: bio.trim(),
                logoUrl: logo,
              },
              accessToken,
            )
          : await teamService.createTeam(
              {
                managerId: userId,
                teamName: name.trim(),
                sportType,
                primaryLocationCity: city.trim() || undefined,
                teamBio: bio.trim() || undefined,
                logoUrl: logo || undefined,
              },
              accessToken,
            );
      onSaved(saved);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Could not save team.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.modalBackdrop}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <View style={s.modalCard}>
          <View style={[s.listCardTop, { marginBottom: 10 }]}>
            <Text style={s.listCardTitle}>
              {mode === 'edit' ? 'Edit team' : 'Create team'}
            </Text>
            <Pressable onPress={onClose}>
              <CloseIcon size={18} color={colors.text} />
            </Pressable>
          </View>
          {error && (
            <View style={[s.feedbackBox, s.feedbackBoxErr]}>
              <Text style={[s.feedbackText, s.feedbackTextErr]}>{error}</Text>
            </View>
          )}
          <Text style={s.fieldLabel}>Logo</Text>
          <ImageField kind="logo" value={logo} onChange={setLogo} />

          <Text style={s.fieldLabel}>Team name</Text>
          <TextInput
            style={s.inputBox}
            value={name}
            onChangeText={setName}
            placeholder="e.g. Colombo Strikers"
            placeholderTextColor={colors.faint}
          />

          {mode === 'create' && (
            <>
              <Text style={s.fieldLabel}>Sport</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.selectorScroll}>
                {TEAM_SPORTS.map((sp) => (
                  <Pressable
                    key={sp}
                    style={[
                      s.selectorChip,
                      { marginRight: 8 },
                      sportType === sp && s.selectorChipActive,
                    ]}
                    onPress={() => setSportType(sp)}
                  >
                    <Text
                      style={[
                        s.selectorChipText,
                        sportType === sp && s.selectorChipTextActive,
                      ]}
                    >
                      {sp.charAt(0) + sp.slice(1).toLowerCase()}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </>
          )}

          <Text style={s.fieldLabel}>Home city</Text>
          <TextInput
            style={s.inputBox}
            value={city}
            onChangeText={setCity}
            placeholder="e.g. Colombo"
            placeholderTextColor={colors.faint}
          />

          <Text style={s.fieldLabel}>Team bio</Text>
          <TextInput
            style={s.inputBox}
            value={bio}
            onChangeText={setBio}
            placeholder="Tell players about your squad"
            placeholderTextColor={colors.faint}
          />

          <Pressable
            style={[s.navyPrimaryBtn, { marginTop: 18 }, saving && { opacity: 0.6 }]}
            disabled={saving}
            onPress={handleSave}
          >
            <Text style={s.navyPrimaryText}>
              {saving ? 'Saving...' : mode === 'edit' ? 'Save changes' : 'Create team'}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
