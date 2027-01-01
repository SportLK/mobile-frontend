import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  ScrollView,
  TextInput,
  Modal,
  RefreshControl,
} from 'react-native';
import { errorMessage } from '../../api';
import LoadErrorBar from '../../components/LoadErrorBar';
import { Alert } from '../../utils/alert';
import { useAuth } from '../../context/AuthContext';
import { teamService } from '../../services/teamService';
import SwipeBackScreen from '../../components/SwipeBackScreen';
import {
  Team,
  TeamMember,
  TeamInvitation,
  SportType,
  TeamMemberRole,
} from '../../types/team.types';
import {
  BackIcon,
  CheckIcon,
  CloseIcon,
  LocationPinIcon,
  MailIcon,
  PlusIcon,
} from '../../components/AppIcons';
import { themedStyles, useColors } from '../../theme/theme';
import { ImageField } from '../../components/ImageField';
import { TeamLogo } from '../../components/TeamLogo';

interface TeamsScreenProps {
  onBack?: () => void;
}

export default function TeamsScreen({ onBack }: TeamsScreenProps) {
  const s = useStyles();
  const colors = useColors();
  const { accessToken, userId, userName, userEmail, userCity, roles } = useAuth();

  // Navigation & Sub-views
  const [mainTab, setMainTab] = useState<'my_teams' | 'browse' | 'invites'>('my_teams');
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null);
  const [teamProfileTab, setTeamProfileTab] = useState<'roster' | 'join_requests' | 'invitations'>('roster');

  // Data states
  const [teams, setTeams] = useState<Team[]>([]);
  const [invitations, setInvitations] = useState<TeamInvitation[]>([]);
  const [joinRequests, setJoinRequests] = useState<TeamInvitation[]>([]);
  const [myInvitations, setMyInvitations] = useState<TeamInvitation[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  // Modals
  const [createTeamModal, setCreateTeamModal] = useState(false);
  const [editTeamModal, setEditTeamModal] = useState(false);
  const [editMemberModal, setEditMemberModal] = useState(false);
  const [selectedMember, setSelectedMember] = useState<TeamMember | null>(null);
  const [inviteModal, setInviteModal] = useState(false);

  // Form fields: Team
  const [formTeamName, setFormTeamName] = useState('');
  const [formSportType, setFormSportType] = useState<SportType>('CRICKET');
  const [formCity, setFormCity] = useState(userCity || 'Colombo');
  const [formBio, setFormBio] = useState('');
  const [formLogo, setFormLogo] = useState('');

  // Form fields: Squad Role & Jersey assignment among joined players
  const [formMemberRole, setFormMemberRole] = useState<TeamMemberRole>('SQUAD_PLAYER');
  const [formJersey, setFormJersey] = useState('');
  const [savingRole, setSavingRole] = useState(false);

  // Form fields: Email Invitation
  const [formInviteEmail, setFormInviteEmail] = useState('');
  const [matchingPlayers, setMatchingPlayers] = useState<Array<{ id: string; fullName: string; email: string }>>([]);
  const [sendingInvite, setSendingInvite] = useState(false);

  // Search matching registered SportLK players as email is typed
  useEffect(() => {
    if (!inviteModal || formInviteEmail.trim().length < 2 || !accessToken) {
      setMatchingPlayers([]);
      return;
    }
    const timer = setTimeout(() => {
      teamService
        .searchRegisteredPlayers(formInviteEmail.trim(), accessToken)
        .then(setMatchingPlayers)
        .catch(() => setMatchingPlayers([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [accessToken, inviteModal, formInviteEmail]);

  // Load teams & incoming player invitations
  const loadData = useCallback(async () => {
    try {
      const [data, receivedInvites] = await Promise.all([
        teamService.getTeams({
          search: search.trim() || undefined,
        }),
        accessToken ? teamService.getMyInvitations(accessToken) : Promise.resolve([]),
      ]);
      setTeams(Array.isArray(data) ? data : []);
      setMyInvitations(Array.isArray(receivedInvites) ? receivedInvites : []);
      setLoadError(null);
    } catch (error) {
      setLoadError(errorMessage(error, 'Could not load teams.'));
    }
  }, [accessToken, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  // Helper: check if logged-in user manages or is a joined member of this team
  const isManagerOfTeam = (team: Team) =>
    Boolean(userId) && (String(team.managerId) === String(userId) || String(team.manager?.id) === String(userId));

  const isMemberOfTeam = (team: Team) =>
    Boolean(userId) &&
    (team.members || []).some(
      (m) => String(m.userId) === String(userId) || String(m.user?.id) === String(userId),
    );

  const getMemberName = (member: TeamMember): string =>
    member.user?.displayName || (member.user as { fullName?: string } | undefined)?.fullName || member.user?.email || 'Joined Player';

  const getInvitePlayerName = (inv: TeamInvitation): string =>
    inv.invitedUser?.displayName || (inv.invitedUser as { fullName?: string } | undefined)?.fullName || inv.invitedUser?.email || 'Invited Player';

  const refreshSelectedTeam = async (teamId: string, managerCheck?: boolean) => {
    const fullTeam = await teamService.getTeamById(teamId, accessToken);
    if (fullTeam) {
      setSelectedTeam(fullTeam);
      setTeams((prev) => prev.map((t) => (t.id === fullTeam.id ? fullTeam : t)));
    }
    const isMgr = managerCheck ?? (fullTeam ? isManagerOfTeam(fullTeam) : false);
    if (accessToken && isMgr) {
      const [invs, reqs] = await Promise.all([
        teamService.getTeamInvitations(teamId, accessToken).catch(() => []),
        teamService.getJoinRequests(teamId, accessToken).catch(() => []),
      ]);
      setInvitations(invs || []);
      setJoinRequests(reqs || []);
    }
  };

  const openTeamProfile = async (team: Team) => {
    setSelectedTeam(team);
    setTeamProfileTab('roster');
    setInvitations([]);
    setJoinRequests([]);
    if (!team.id.startsWith('team-local-')) {
      try {
        await refreshSelectedTeam(team.id, isManagerOfTeam(team));
      } catch {
        // Keep initial snapshot
      }
    }
  };

  // ── 1. Create Team ─────────────────────────────────────────────────────────
  const openCreateTeam = () => {
    setFormTeamName('');
    setFormBio('');
    setFormLogo('');
    setCreateTeamModal(true);
  };

  const handleCreateTeam = async () => {
    if (!roles.includes('team_manager')) {
      Alert.alert('Team Manager approval required', 'Apply for the Team Manager role and wait for approval before creating a team.');
      return;
    }
    if (!accessToken || !userId) {
      Alert.alert('Sign in required', 'Sign in again before creating a team.');
      return;
    }
    if (!formTeamName.trim()) {
      Alert.alert('Required', 'Please enter a valid team name');
      return;
    }

    try {
      const created = await teamService.createTeam(
        {
          managerId: userId,
          teamName: formTeamName.trim(),
          sportType: formSportType,
          primaryLocationCity: formCity.trim() || userCity || 'Colombo',
          teamBio: formBio.trim() || undefined,
          logoUrl: formLogo || undefined,
        },
        accessToken,
      );
      await loadData();
      setCreateTeamModal(false);
      setFormTeamName('');
      setFormBio('');
      setFormLogo('');
      Alert.alert('Team Created', `"${created.teamName || formTeamName.trim()}" has been established! You are registered as Captain.`);
    } catch (error) {
      Alert.alert('Team not created', error instanceof Error ? error.message : 'The backend could not create this team.');
    }
  };

  // ── 1b. Update Team Profile ────────────────────────────────────────────────
  const handleUpdateTeamProfile = async () => {
    if (!selectedTeam) return;

    const updated: Team = {
      ...selectedTeam,
      teamName: formTeamName.trim() || selectedTeam.teamName,
      primaryLocationCity: formCity.trim() || selectedTeam.primaryLocationCity,
      teamBio: formBio.trim(),
      logoUrl: formLogo,
    };

    try {
      if (accessToken && !selectedTeam.id.startsWith('team-local-')) {
        const saved = await teamService.updateTeam(
          selectedTeam.id,
          {
            teamName: updated.teamName,
            primaryLocationCity: updated.primaryLocationCity || undefined,
            teamBio: updated.teamBio ?? undefined,
            logoUrl: updated.logoUrl ?? undefined,
          },
          accessToken,
        );
        setSelectedTeam(saved);
        setTeams((prev) => prev.map((t) => (t.id === saved.id ? saved : t)));
      }
      setEditTeamModal(false);
      Alert.alert('Profile Updated', 'Team details have been updated.');
    } catch (error) {
      Alert.alert('Update failed', error instanceof Error ? error.message : 'Could not update team profile.');
    }
  };

  // ── 2. Assign Squad Role & Jersey among Joined Players ─────────────────────
  const openAssignRoleModal = (memberToSelect?: TeamMember) => {
    const joined = selectedTeam?.members || [];
    const target = memberToSelect || joined[0] || null;
    if (!target) {
      Alert.alert('No Joined Players', 'Invite a player by email first. Once they join, you can select their squad role and jersey number.');
      return;
    }
    setSelectedMember(target);
    setFormMemberRole(target.memberRole || 'SQUAD_PLAYER');
    setFormJersey(target.jerseyNumber !== null && target.jerseyNumber !== undefined ? String(target.jerseyNumber) : '');
    setEditMemberModal(true);
  };

  const handleSelectJoinedPlayerForRole = (member: TeamMember) => {
    setSelectedMember(member);
    setFormMemberRole(member.memberRole || 'SQUAD_PLAYER');
    setFormJersey(member.jerseyNumber !== null && member.jerseyNumber !== undefined ? String(member.jerseyNumber) : '');
  };

  const handleUpdateMemberRole = async () => {
    if (!selectedTeam || !selectedMember || !accessToken) return;

    const parsedJersey = formJersey.trim() ? parseInt(formJersey.trim(), 10) : undefined;
    if (formJersey.trim() && (Number.isNaN(parsedJersey) || (parsedJersey ?? 0) < 0 || (parsedJersey ?? 0) > 999)) {
      Alert.alert('Invalid Jersey Number', 'Please enter a valid jersey number between 0 and 999.');
      return;
    }

    setSavingRole(true);
    try {
      await teamService.updateMemberRole(
        selectedTeam.id,
        selectedMember.id,
        {
          memberRole: formMemberRole,
          ...(parsedJersey !== undefined ? { jerseyNumber: parsedJersey } : {}),
        },
        accessToken,
      );
      await refreshSelectedTeam(selectedTeam.id, true);
      setEditMemberModal(false);
      setSelectedMember(null);
      Alert.alert('Squad Updated', 'Squad role and jersey number have been updated.');
    } catch (error) {
      Alert.alert('Update Failed', error instanceof Error ? error.message : 'Could not update squad role and jersey.');
    } finally {
      setSavingRole(false);
    }
  };

  // ── 2b. Remove Joined Member ───────────────────────────────────────────────
  const handleRemoveMember = (member: TeamMember) => {
    if (!selectedTeam || !accessToken) return;

    Alert.alert('Remove Player', `Remove ${getMemberName(member)} from the squad?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await teamService.removeTeamMember(selectedTeam.id, member.id, accessToken);
            await refreshSelectedTeam(selectedTeam.id, true);
          } catch (error) {
            Alert.alert('Remove Failed', error instanceof Error ? error.message : 'Could not remove player.');
          }
        },
      },
    ]);
  };

  // ── 3. Invite Player using Email (Manager -> Player) ──────────────────────
  const handleSendInvitation = async () => {
    if (!selectedTeam || !accessToken) return;
    const email = formInviteEmail.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      Alert.alert('Valid Email Required', 'Please enter a valid registered player email address.');
      return;
    }

    setSendingInvite(true);
    try {
      const savedInvite = await teamService.createInvitation(selectedTeam.id, { email }, accessToken);
      setInvitations((prev) => [savedInvite, ...prev.filter((i) => i.id !== savedInvite.id)]);
      setInviteModal(false);
      setFormInviteEmail('');
      setMatchingPlayers([]);
      setTeamProfileTab('invitations');
      Alert.alert(
        'Invitation Sent',
        `Invitation sent to ${email}. Once they accept from Teams & Squads → Invites, they will appear in Joined Players where you can assign their squad role and jersey number.`,
      );
    } catch (error) {
      Alert.alert('Invitation Failed', error instanceof Error ? error.message : 'Could not send email invitation.');
    } finally {
      setSendingInvite(false);
    }
  };

  const handleCancelInvitation = async (invitationId: string) => {
    if (!selectedTeam || !accessToken) return;

    try {
      await teamService.cancelInvitation(selectedTeam.id, invitationId, accessToken);
      setInvitations((prev) => prev.filter((i) => i.id !== invitationId));
      Alert.alert('Cancelled', 'Player invitation cancelled.');
    } catch (error) {
      Alert.alert('Cancel Failed', error instanceof Error ? error.message : 'Could not cancel invitation.');
    }
  };

  // ── 4. Player Response to Received Invitations ────────────────────────────
  const handleRespondToMyInvitation = async (invitation: TeamInvitation, accept: boolean) => {
    if (!accessToken) return;
    try {
      if (accept) {
        await teamService.acceptMyInvitation(invitation.id, accessToken);
        await loadData();
        setMainTab('my_teams');
        Alert.alert(
          'Joined Squad!',
          `You have joined ${invitation.team?.teamName || 'the team'}. Your manager can now select your squad role and jersey number.`,
        );
      } else {
        await teamService.declineMyInvitation(invitation.id, accessToken);
        await loadData();
        Alert.alert('Invitation Declined', 'You declined the team invitation.');
      }
    } catch (error) {
      Alert.alert('Action Failed', error instanceof Error ? error.message : 'Could not process invitation.');
    }
  };

  // ── 5. Join Requests (Player -> Team) ──────────────────────────────────────
  const handleSendJoinRequest = async (team: Team) => {
    if (!accessToken || !userId) {
      Alert.alert('Sign in required', 'Sign in before requesting to join a team.');
      return;
    }

    Alert.alert('Request to Join', `Send a join request to ${team.teamName}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Send Request',
        onPress: async () => {
          try {
            await teamService.createJoinRequest(team.id, userId, accessToken);
            Alert.alert('Request Sent', `Your request to join ${team.teamName} has been submitted to the manager.`);
          } catch (error) {
            Alert.alert('Request Failed', error instanceof Error ? error.message : 'Could not submit join request.');
          }
        },
      },
    ]);
  };

  const handleAcceptJoinRequest = async (request: TeamInvitation) => {
    if (!selectedTeam || !accessToken) return;

    try {
      await teamService.acceptJoinRequest(selectedTeam.id, request.id, accessToken);
      await refreshSelectedTeam(selectedTeam.id, true);
      setTeamProfileTab('roster');
      Alert.alert('Request Accepted', `${getInvitePlayerName(request)} has joined the squad! You can now select their squad role and jersey number.`);
    } catch (error) {
      Alert.alert('Accept Failed', error instanceof Error ? error.message : 'Could not accept join request.');
    }
  };

  const handleRejectJoinRequest = async (requestId: string) => {
    if (!selectedTeam || !accessToken) return;

    try {
      await teamService.rejectJoinRequest(selectedTeam.id, requestId, accessToken);
      setJoinRequests((prev) => prev.filter((r) => r.id !== requestId));
      Alert.alert('Declined', 'Join request was declined.');
    } catch (error) {
      Alert.alert('Decline Failed', error instanceof Error ? error.message : 'Could not decline join request.');
    }
  };

  // Filtered views
  const myTeams = teams.filter((t) => isManagerOfTeam(t) || isMemberOfTeam(t));
  const otherTeams = teams.filter((t) => !isManagerOfTeam(t) && !isMemberOfTeam(t));
  const joinedMembers = selectedTeam?.members || [];
  const usedJerseyHint = joinedMembers
    .filter((m) => m.id !== selectedMember?.id && m.jerseyNumber !== null && m.jerseyNumber !== undefined)
    .map((m) => `#${m.jerseyNumber} (${getMemberName(m).split(' ')[0]})`)
    .join(', ');

  return (
    <View style={s.container}>
      {/* ── Top Header Bar ─────────────────────────────────────────────────── */}
      <View style={s.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {Boolean(onBack) && (
            <TouchableOpacity onPress={onBack} style={s.headerBackBtn} hitSlop={8} accessibilityLabel="Go back">
              <BackIcon size={18} color={colors.text} />
            </TouchableOpacity>
          )}
          <Text style={s.headerTitle}>Teams & Squads</Text>
        </View>
        {roles.includes('team_manager') && (
          <TouchableOpacity style={s.createBtn} onPress={openCreateTeam}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <PlusIcon size={14} color={colors.onStrong} />
              <Text style={s.createBtnText}>Create Team</Text>
            </View>
          </TouchableOpacity>
        )}
      </View>

      <LoadErrorBar message={loadError} onRetry={onRefresh} />

      {/* ── Navigation Tabs ─────────────────────────────────────────────────── */}
      <View style={s.navTabs}>
        <TouchableOpacity
          style={[s.navTab, mainTab === 'my_teams' && s.navTabActive]}
          onPress={() => setMainTab('my_teams')}
        >
          <Text style={[s.navTabText, mainTab === 'my_teams' && s.navTabTextActive]}>
            My Squads ({myTeams.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.navTab, mainTab === 'browse' && s.navTabActive]}
          onPress={() => setMainTab('browse')}
        >
          <Text style={[s.navTabText, mainTab === 'browse' && s.navTabTextActive]}>
            Explore ({otherTeams.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.navTab, mainTab === 'invites' && s.navTabActive]}
          onPress={() => setMainTab('invites')}
        >
          <Text style={[s.navTabText, mainTab === 'invites' && s.navTabTextActive]}>
            Invites ({myInvitations.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* ── Main Tab Content ────────────────────────────────────────────────── */}
      <ScrollView
        style={s.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* TAB 1: MY SQUADS */}
        {mainTab === 'my_teams' && (
          <View style={s.section}>
            {myTeams.length === 0 ? (
              <View style={s.emptyBox}>
                <Text style={s.emptyTitle}>No squads yet</Text>
                <Text style={s.emptySub}>
                  {roles.includes('team_manager')
                    ? 'Create a sports team, invite players by email, and assign squad roles & jersey numbers once they join.'
                    : 'Check your Invites tab for email invitations or explore existing teams to request to join.'}
                </Text>
                {roles.includes('team_manager') && (
                  <TouchableOpacity style={s.primaryBtn} onPress={openCreateTeam}>
                    <Text style={s.primaryBtnText}>Create Your First Team</Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              myTeams.map((team) => {
                const managerView = isManagerOfTeam(team);
                return (
                  <View key={team.id} style={s.teamCard}>
                    <View style={s.teamCardHeader}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <View style={s.sportTag}>
                          <Text style={s.sportTagText}>{team.sportType}</Text>
                        </View>
                        <View style={[s.roleOwnerBadge, !managerView && s.roleJoinedBadge]}>
                          <Text style={[s.roleOwnerBadgeText, !managerView && s.roleJoinedBadgeText]}>
                            {managerView ? 'MANAGER' : 'JOINED'}
                          </Text>
                        </View>
                      </View>
                      <View style={[s.cityTag, { flexDirection: 'row', alignItems: 'center', gap: 3 }]}>
                        <LocationPinIcon size={11} color={colors.text} />
                        <Text style={s.cityTagText}>{team.primaryLocationCity || 'Sri Lanka'}</Text>
                      </View>
                    </View>
                    <View style={s.teamTitleRow}>
                      <TeamLogo team={team} size={36} />
                      <Text style={[s.teamName, { flex: 1, marginBottom: 0 }]}>{team.teamName}</Text>
                    </View>
                    {Boolean(team.teamBio) && <Text style={s.teamBio} numberOfLines={2}>{team.teamBio}</Text>}
                    <View style={s.teamMeta}>
                      <Text style={s.metaText}>
                        Manager: <Text style={s.metaBold}>{team.manager?.displayName || (team.manager as any)?.fullName || userName}</Text>
                      </Text>
                      <Text style={s.metaDot}>·</Text>
                      <Text style={s.metaText}>{team.members?.length || team.playersCount || 1} Joined Players</Text>
                    </View>
                    <View style={s.teamCardActions}>
                      <TouchableOpacity
                        style={s.outlineActionBtn}
                        onPress={() => openTeamProfile(team)}
                      >
                        <Text style={s.outlineActionText}>
                          {managerView ? 'Manage Joined Players & Invites →' : 'View Squad Profile & Roster →'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}

        {/* TAB 2: EXPLORE TEAMS */}
        {mainTab === 'browse' && (
          <View style={s.section}>
            <View style={s.searchWrap}>
              <TextInput
                style={s.searchInput}
                placeholder="Search teams by name, sport, or city..."
                value={search}
                onChangeText={setSearch}
                placeholderTextColor={colors.faint}
              />
            </View>

            {otherTeams.length === 0 ? (
              <View style={s.emptyBox}>
                <Text style={s.emptyTitle}>No other teams found</Text>
                <Text style={s.emptySub}>Try clearing your search filter or check back later.</Text>
              </View>
            ) : (
              otherTeams.map((team) => (
                <View key={team.id} style={s.teamCard}>
                  <View style={s.teamCardHeader}>
                    <View style={s.sportTag}>
                      <Text style={s.sportTagText}>{team.sportType}</Text>
                    </View>
                    <View style={[s.cityTag, { flexDirection: 'row', alignItems: 'center', gap: 3 }]}>
                      <LocationPinIcon size={11} color={colors.text} />
                      <Text style={s.cityTagText}>{team.primaryLocationCity || 'Sri Lanka'}</Text>
                    </View>
                  </View>
                  <View style={s.teamTitleRow}>
                    <TeamLogo team={team} size={36} />
                    <Text style={[s.teamName, { flex: 1, marginBottom: 0 }]}>{team.teamName}</Text>
                  </View>
                  {Boolean(team.teamBio) && <Text style={s.teamBio} numberOfLines={2}>{team.teamBio}</Text>}
                  <View style={s.teamMeta}>
                    <Text style={s.metaText}>
                      Manager: <Text style={s.metaBold}>{team.manager?.displayName || (team.manager as any)?.fullName || 'Sports Club'}</Text>
                    </Text>
                    <Text style={s.metaDot}>·</Text>
                    <Text style={s.metaText}>{team.playersCount || team.members?.length || 1} Players</Text>
                  </View>
                  <View style={s.teamCardActions}>
                    <TouchableOpacity
                      style={s.outlineActionBtn}
                      onPress={() => openTeamProfile(team)}
                    >
                      <Text style={s.outlineActionText}>View Team Profile</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={s.primaryActionBtn}
                      onPress={() => handleSendJoinRequest(team)}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                        <Text style={s.primaryActionText}>Request to Join</Text>
                        <PlusIcon size={13} color={colors.onStrong} />
                      </View>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        {/* TAB 3: MY RECEIVED INVITATIONS */}
        {mainTab === 'invites' && (
          <View style={s.section}>
            <View style={s.infoBanner}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <MailIcon size={15} color={colors.success} />
                <Text style={s.infoBannerTitle}>Team Invitations</Text>
              </View>
              <Text style={s.infoBannerSub}>
                Invitations sent to {userEmail || 'your account'} appear here. Accept an invitation to join the squad.
              </Text>
            </View>

            {myInvitations.length === 0 ? (
              <View style={s.emptyBox}>
                <Text style={s.emptyTitle}>No pending invitations</Text>
                <Text style={s.emptySub}>When a team manager invites you by email, their invitation will appear here for you to accept.</Text>
              </View>
            ) : (
              myInvitations.map((inv) => (
                <View key={inv.id} style={s.teamCard}>
                  <View style={s.teamCardHeader}>
                    <View style={s.sportTag}>
                      <Text style={s.sportTagText}>{inv.team?.sportType || 'SQUAD'}</Text>
                    </View>
                    <View style={s.statusChip}>
                      <Text style={s.statusChipText}>INVITED</Text>
                    </View>
                  </View>
                  <View style={s.teamTitleRow}>
                    <TeamLogo team={inv.team} size={36} />
                    <Text style={[s.teamName, { flex: 1, marginBottom: 0 }]}>{inv.team?.teamName || 'SportLK Squad'}</Text>
                  </View>
                  <Text style={s.metaText}>
                    Manager:{' '}
                    <Text style={s.metaBold}>
                      {inv.team?.manager?.displayName || (inv.team?.manager as any)?.fullName || 'Team Manager'}
                    </Text>
                    {inv.team?.primaryLocationCity ? ` · ${inv.team.primaryLocationCity}` : ''}
                  </Text>
                  <View style={s.inviteActionsRow}>
                    <TouchableOpacity
                      style={s.acceptBtn}
                      onPress={() => handleRespondToMyInvitation(inv, true)}
                    >
                      <Text style={s.acceptBtnText}>Accept & Join Squad</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={s.declineBtn}
                      onPress={() => handleRespondToMyInvitation(inv, false)}
                    >
                      <Text style={s.declineBtnText}>Decline</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </View>
        )}
      </ScrollView>

      {/* ── PUSH VIEW: Full Team Profile & Joined Players ────────────────────── */}
      {Boolean(selectedTeam) && (
        <SwipeBackScreen
          onBack={() => setSelectedTeam(null)}
          enabled={!createTeamModal && !editTeamModal && !editMemberModal && !inviteModal}
        >
          {selectedTeam && (
            <View style={s.fullModalContainer}>
              {/* Header */}
              <View style={s.profileHeaderBar}>
                <TouchableOpacity onPress={() => setSelectedTeam(null)} style={s.backBtn} hitSlop={8} accessibilityLabel="Go back">
                  <BackIcon size={18} color={colors.text} />
                </TouchableOpacity>
                <Text style={s.profileHeaderBarTitle}>Team Profile</Text>
                {isManagerOfTeam(selectedTeam) ? (
                  <TouchableOpacity
                    onPress={() => {
                      setFormTeamName(selectedTeam.teamName);
                      setFormCity(selectedTeam.primaryLocationCity || 'Colombo');
                      setFormBio(selectedTeam.teamBio || '');
                      setFormLogo(selectedTeam.logoUrl || '');
                      setEditTeamModal(true);
                    }}
                    style={s.editBtn}
                  >
                    <Text style={s.editBtnText}>Edit</Text>
                  </TouchableOpacity>
                ) : (
                  <View style={{ width: 36 }} />
                )}
              </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Profile Hero */}
              <View style={s.profileHero}>
                <View style={{ marginBottom: 10 }}>
                  <TeamLogo team={selectedTeam} size={64} />
                </View>
                <Text style={s.profileTitle}>{selectedTeam.teamName}</Text>
                <View style={s.profileMetaRow}>
                  <View style={s.sportTag}><Text style={s.sportTagText}>{selectedTeam.sportType}</Text></View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                    <LocationPinIcon size={12} color={colors.text} />
                    <Text style={s.profileLocation}>{selectedTeam.primaryLocationCity || 'Sri Lanka'}</Text>
                  </View>
                  <View style={s.statusTag}><Text style={s.statusTagText}>{selectedTeam.status}</Text></View>
                </View>
                <Text style={s.profileBio}>{selectedTeam.teamBio || 'No team bio provided.'}</Text>
                <Text style={s.profileManager}>
                  Manager: <Text style={{ fontWeight: '700' }}>{selectedTeam.manager?.displayName || (selectedTeam.manager as any)?.fullName || userName}</Text>
                </Text>

                {/* Manager Quick Actions: Invite Player by Email only */}
                {isManagerOfTeam(selectedTeam) ? (
                  <View style={s.profileActionsRow}>
                    <TouchableOpacity
                      style={s.profileActionBtn}
                      onPress={() => {
                        setFormInviteEmail('');
                        setMatchingPlayers([]);
                        setInviteModal(true);
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <MailIcon size={14} color={colors.onStrong} />
                        <Text style={s.profileActionText}>Invite Player by Email</Text>
                      </View>
                    </TouchableOpacity>
                  </View>
                ) : !isMemberOfTeam(selectedTeam) ? (
                  <TouchableOpacity
                    style={[s.profileActionBtn, { backgroundColor: colors.primaryStrong, alignSelf: 'stretch', marginTop: 12, alignItems: 'center' }]}
                    onPress={() => handleSendJoinRequest(selectedTeam)}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
                      <Text style={s.profileActionText}>Request to Join Squad</Text>
                      <PlusIcon size={13} color={colors.onStrong} />
                    </View>
                  </TouchableOpacity>
                ) : (
                  <View style={s.joinedMemberBanner}>
                    <CheckIcon size={13} color={colors.success} />
                    <Text style={s.joinedMemberBannerText}>You are a joined member of this squad</Text>
                  </View>
                )}
              </View>

              {/* Sub Navigation Bar within Profile */}
              <View style={s.profileSubTabs}>
                <TouchableOpacity
                  style={[s.profileSubTab, teamProfileTab === 'roster' && s.profileSubTabActive]}
                  onPress={() => setTeamProfileTab('roster')}
                >
                  <Text style={[s.profileSubTabText, teamProfileTab === 'roster' && s.profileSubTabTextActive]}>
                    Joined Players ({joinedMembers.length})
                  </Text>
                </TouchableOpacity>

                {isManagerOfTeam(selectedTeam) && (
                  <TouchableOpacity
                    style={[s.profileSubTab, teamProfileTab === 'join_requests' && s.profileSubTabActive]}
                    onPress={() => setTeamProfileTab('join_requests')}
                  >
                    <Text style={[s.profileSubTabText, teamProfileTab === 'join_requests' && s.profileSubTabTextActive]}>
                      Join Requests ({joinRequests.length})
                    </Text>
                  </TouchableOpacity>
                )}

                {isManagerOfTeam(selectedTeam) && (
                  <TouchableOpacity
                    style={[s.profileSubTab, teamProfileTab === 'invitations' && s.profileSubTabActive]}
                    onPress={() => setTeamProfileTab('invitations')}
                  >
                    <Text style={[s.profileSubTabText, teamProfileTab === 'invitations' && s.profileSubTabTextActive]}>
                      Invitations ({invitations.length})
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* TAB CONTENT: JOINED PLAYERS / ROSTER */}
              {teamProfileTab === 'roster' && (
                <View style={s.profileTabContent}>
                  {joinedMembers.length === 0 ? (
                    <View style={s.emptySmall}>
                      <Text style={s.emptySmallText}>No players have joined yet. Invite players using their email.</Text>
                    </View>
                  ) : (
                    joinedMembers.map((m) => (
                      <View key={m.id} style={s.memberCard}>
                        <View style={s.memberAvatar}>
                          <Text style={s.memberAvatarText}>
                            {getMemberName(m).split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()}
                          </Text>
                        </View>
                        <View style={s.memberInfo}>
                          <Text style={s.memberName}>{getMemberName(m)}</Text>
                          {Boolean(m.user?.email) && (
                            <Text style={s.memberEmail}>{m.user?.email}</Text>
                          )}
                          <View style={s.memberRoleRow}>
                            <View
                              style={[
                                s.roleChip,
                                m.memberRole === 'CAPTAIN' && s.roleChipCaptain,
                                m.memberRole === 'VICE_CAPTAIN' && s.roleChipVice,
                              ]}
                            >
                              <Text
                                style={[
                                  s.roleChipText,
                                  m.memberRole === 'CAPTAIN' && s.roleChipTextCaptain,
                                  m.memberRole === 'VICE_CAPTAIN' && s.roleChipTextVice,
                                ]}
                              >
                                {m.memberRole.replace('_', ' ')}
                              </Text>
                            </View>
                            <Text style={s.jerseyText}>
                              {m.jerseyNumber !== null && m.jerseyNumber !== undefined ? `#${m.jerseyNumber}` : 'No jersey'}
                            </Text>
                          </View>
                        </View>

                        {isManagerOfTeam(selectedTeam) && (
                          <View style={s.memberActions}>
                            <TouchableOpacity
                              style={s.editMemberBtn}
                              onPress={() => openAssignRoleModal(m)}
                            >
                              <Text style={s.editMemberText}>Role & Jersey</Text>
                            </TouchableOpacity>
                            {String(m.userId) !== String(userId) && (
                              <TouchableOpacity
                                style={s.removeMemberBtn}
                                onPress={() => handleRemoveMember(m)}
                              >
                                <CloseIcon size={13} color={colors.text} />
                              </TouchableOpacity>
                            )}
                          </View>
                        )}
                      </View>
                    ))
                  )}
                </View>
              )}

              {/* TAB CONTENT: JOIN REQUESTS */}
              {teamProfileTab === 'join_requests' && (
                <View style={s.profileTabContent}>
                  {joinRequests.length === 0 ? (
                    <View style={s.emptySmall}>
                      <Text style={s.emptySmallText}>No pending player join requests</Text>
                    </View>
                  ) : (
                    joinRequests.map((req) => (
                      <View key={req.id} style={s.requestCard}>
                        <View style={s.requestInfo}>
                          <Text style={s.requestName}>{getInvitePlayerName(req)}</Text>
                          {Boolean(req.invitedUser?.email) && (
                            <Text style={s.requestEmail}>{req.invitedUser?.email}</Text>
                          )}
                          <Text style={s.requestDate}>Requested on {String(req.createdAt).split('T')[0]}</Text>
                        </View>
                        <View style={s.requestActions}>
                          <TouchableOpacity
                            style={s.acceptRequestBtn}
                            onPress={() => handleAcceptJoinRequest(req)}
                          >
                            <Text style={s.acceptRequestText}>Accept to Squad</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={s.rejectRequestBtn}
                            onPress={() => handleRejectJoinRequest(req.id)}
                          >
                            <Text style={s.rejectRequestText}>Decline</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ))
                  )}
                </View>
              )}

              {/* TAB CONTENT: SENT EMAIL INVITATIONS */}
              {teamProfileTab === 'invitations' && (
                <View style={s.profileTabContent}>
                  <TouchableOpacity
                    style={s.inviteBannerBtn}
                    onPress={() => {
                      setFormInviteEmail('');
                      setMatchingPlayers([]);
                      setInviteModal(true);
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                      <MailIcon size={14} color={colors.success} />
                      <Text style={s.inviteBannerBtnText}>Invite Player by Email</Text>
                    </View>
                  </TouchableOpacity>

                  {invitations.length === 0 ? (
                    <View style={s.emptySmall}>
                      <Text style={s.emptySmallText}>No email invitations sent yet</Text>
                    </View>
                  ) : (
                    invitations.map((inv) => {
                      const isAccepted = inv.status === 'ACCEPTED';
                      const isRejected = inv.status === 'REJECTED';
                      return (
                        <View key={inv.id} style={s.requestCard}>
                          <View style={s.requestInfo}>
                            <Text style={s.requestName}>{getInvitePlayerName(inv)}</Text>
                            {Boolean(inv.invitedUser?.email) && (
                              <Text style={s.requestEmail}>{inv.invitedUser?.email}</Text>
                            )}
                            <Text style={s.requestDate}>
                              Sent {String(inv.createdAt).split('T')[0]}
                            </Text>
                          </View>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <View
                              style={[
                                s.statusChip,
                                isAccepted && s.statusChipAccepted,
                                isRejected && s.statusChipDeclined,
                              ]}
                            >
                              <Text
                                style={[
                                  s.statusChipText,
                                  isAccepted && s.statusChipTextAccepted,
                                  isRejected && s.statusChipTextDeclined,
                                ]}
                              >
                                {isAccepted ? 'JOINED' : inv.status}
                              </Text>
                            </View>
                            {inv.status === 'PENDING' && (
                              <TouchableOpacity
                                style={s.cancelInviteBtn}
                                onPress={() => handleCancelInvitation(inv.id)}
                              >
                                <Text style={s.cancelInviteText}>Cancel</Text>
                              </TouchableOpacity>
                            )}
                          </View>
                        </View>
                      );
                    })
                  )}
                </View>
              )}
            </ScrollView>
          </View>
          )}
        </SwipeBackScreen>
      )}

      {/* ── MODAL: Create Team Form ────────────────────────────────────────── */}
      <Modal visible={createTeamModal} animationType="slide" transparent onRequestClose={() => setCreateTeamModal(false)}>
        <View style={s.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setCreateTeamModal(false)} />
          <View style={s.modalBox}>
            <Text style={s.modalTitle}>Establish Sports Team</Text>
            <Text style={s.modalSub}>Create your squad, invite players by email, and assign roles once they join.</Text>

            <Text style={s.inputLabel}>LOGO</Text>
            <ImageField kind="logo" value={formLogo} onChange={setFormLogo} />

            <Text style={s.inputLabel}>TEAM NAME *</Text>
            <TextInput
              style={s.input}
              placeholder="e.g. Colombo Falcons CC"
              value={formTeamName}
              onChangeText={setFormTeamName}
              placeholderTextColor={colors.faint}
            />

            <Text style={s.inputLabel}>SPORT TYPE *</Text>
            <View style={s.chipGroup}>
              {(['CRICKET', 'FOOTBALL', 'FUTSAL', 'BADMINTON', 'BASKETBALL', 'VOLLEYBALL'] as SportType[]).map((sp) => (
                <TouchableOpacity
                  key={sp}
                  style={[s.chip, formSportType === sp && s.chipActive]}
                  onPress={() => setFormSportType(sp)}
                >
                  <Text style={[s.chipText, formSportType === sp && s.chipTextActive]}>{sp}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={s.inputLabel}>HOME CITY</Text>
            <TextInput
              style={s.input}
              placeholder="e.g. Colombo"
              value={formCity}
              onChangeText={setFormCity}
              placeholderTextColor={colors.faint}
            />

            <Text style={s.inputLabel}>TEAM BIO / DESCRIPTION</Text>
            <TextInput
              style={[s.input, s.inputMulti]}
              placeholder="Share details about training sessions, home ground, and team goals..."
              multiline
              numberOfLines={3}
              value={formBio}
              onChangeText={setFormBio}
              placeholderTextColor={colors.faint}
            />

            <View style={s.modalActions}>
              <TouchableOpacity style={s.modalCancel} onPress={() => setCreateTeamModal(false)}>
                <Text style={s.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.modalSubmit} onPress={handleCreateTeam}>
                <Text style={s.modalSubmitText}>Create Team</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── MODAL: Edit Team Profile ───────────────────────────────────────── */}
      <Modal visible={editTeamModal} animationType="slide" transparent onRequestClose={() => setEditTeamModal(false)}>
        <View style={s.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setEditTeamModal(false)} />
          <View style={s.modalBox}>
            <Text style={s.modalTitle}>Edit Team Profile</Text>

            <Text style={s.inputLabel}>LOGO</Text>
            <ImageField kind="logo" value={formLogo} onChange={setFormLogo} />

            <Text style={s.inputLabel}>TEAM NAME</Text>
            <TextInput
              style={s.input}
              value={formTeamName}
              onChangeText={setFormTeamName}
            />

            <Text style={s.inputLabel}>HOME CITY</Text>
            <TextInput
              style={s.input}
              value={formCity}
              onChangeText={setFormCity}
            />

            <Text style={s.inputLabel}>BIO / DESCRIPTION</Text>
            <TextInput
              style={[s.input, s.inputMulti]}
              multiline
              value={formBio}
              onChangeText={setFormBio}
            />

            <View style={s.modalActions}>
              <TouchableOpacity style={s.modalCancel} onPress={() => setEditTeamModal(false)}>
                <Text style={s.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.modalSubmit} onPress={handleUpdateTeamProfile}>
                <Text style={s.modalSubmitText}>Save Changes</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── MODAL: Select Squad Role & Jersey among Joined Players ─────────── */}
      <Modal visible={editMemberModal} animationType="fade" transparent onRequestClose={() => setEditMemberModal(false)}>
        <View style={s.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setEditMemberModal(false)} />
          <View style={s.modalBox}>
            <Text style={s.modalTitle}>Assign Squad Role & Jersey</Text>
            <Text style={s.modalSub}>
              Select a joined player from the squad and assign their role and jersey number.
            </Text>

            <Text style={s.inputLabel}>SELECT JOINED PLAYER *</Text>
            <ScrollView style={s.joinedPickerList} nestedScrollEnabled showsVerticalScrollIndicator={false}>
              {joinedMembers.map((member) => {
                const active = selectedMember?.id === member.id;
                return (
                  <TouchableOpacity
                    key={member.id}
                    style={[s.joinedPickerRow, active && s.joinedPickerRowActive]}
                    onPress={() => handleSelectJoinedPlayerForRole(member)}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[s.joinedPickerName, active && s.joinedPickerNameActive]}>
                        {getMemberName(member)}
                      </Text>
                      <Text style={s.joinedPickerMeta}>
                        {member.memberRole.replace('_', ' ')}
                        {member.jerseyNumber !== null && member.jerseyNumber !== undefined ? ` · #${member.jerseyNumber}` : ''}
                        {member.user?.email ? ` · ${member.user.email}` : ''}
                      </Text>
                    </View>
                    {active && <CheckIcon size={15} color={colors.accent} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={s.inputLabel}>SQUAD ROLE *</Text>
            <View style={s.chipGroup}>
              {(['CAPTAIN', 'VICE_CAPTAIN', 'SQUAD_PLAYER'] as TeamMemberRole[]).map((r) => (
                <TouchableOpacity
                  key={r}
                  style={[s.chip, formMemberRole === r && s.chipActive]}
                  onPress={() => setFormMemberRole(r)}
                >
                  <Text style={[s.chipText, formMemberRole === r && s.chipTextActive]}>
                    {r.replace('_', ' ')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={s.inputLabel}>JERSEY NUMBER</Text>
            <TextInput
              style={s.input}
              placeholder="e.g. 10"
              keyboardType="number-pad"
              value={formJersey}
              onChangeText={setFormJersey}
              placeholderTextColor={colors.faint}
              maxLength={3}
            />
            {Boolean(usedJerseyHint) && (
              <Text style={s.jerseyHint}>In use: {usedJerseyHint}</Text>
            )}

            <View style={s.modalActions}>
              <TouchableOpacity style={s.modalCancel} onPress={() => setEditMemberModal(false)}>
                <Text style={s.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.modalSubmit, (savingRole || !selectedMember) && { backgroundColor: colors.faint }]}
                disabled={savingRole || !selectedMember}
                onPress={handleUpdateMemberRole}
              >
                <Text style={s.modalSubmitText}>{savingRole ? 'Saving…' : 'Save Role & Jersey'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── MODAL: Invite Player by Email ──────────────────────────────────── */}
      <Modal visible={inviteModal} animationType="slide" transparent onRequestClose={() => setInviteModal(false)}>
        <View style={s.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setInviteModal(false)} />
          <View style={s.modalBox}>
            <Text style={s.modalTitle}>Invite Player by Email</Text>
            <Text style={s.modalSub}>
              Enter the registered email address of a SportLK player. Once they accept, they will appear under Joined Players.
            </Text>

            <Text style={s.inputLabel}>PLAYER EMAIL ADDRESS *</Text>
            <TextInput
              style={s.input}
              placeholder="e.g. player@example.com"
              value={formInviteEmail}
              onChangeText={setFormInviteEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              placeholderTextColor={colors.faint}
            />

            {matchingPlayers.length > 0 && (
              <ScrollView style={s.suggestionList} nestedScrollEnabled>
                {matchingPlayers.map((player) => (
                  <TouchableOpacity
                    key={player.id}
                    style={s.suggestionRow}
                    onPress={() => setFormInviteEmail(player.email)}
                  >
                    <Text style={s.suggestionName}>{player.fullName}</Text>
                    <Text style={s.suggestionEmail}>{player.email}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            <View style={s.modalActions}>
              <TouchableOpacity style={s.modalCancel} onPress={() => setInviteModal(false)}>
                <Text style={s.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.modalSubmit, sendingInvite && { backgroundColor: colors.faint }]}
                disabled={sendingInvite}
                onPress={handleSendInvitation}
              >
                <Text style={s.modalSubmitText}>{sendingInvite ? 'Sending…' : 'Send Email Invite'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const useStyles = themedStyles((c) => ({
  container: { flex: 1, backgroundColor: c.background },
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
  headerTitle: { fontSize: 19, fontWeight: '800', color: c.text },
  headerBackBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: c.subtle, alignItems: 'center', justifyContent: 'center' },
  createBtn: { backgroundColor: c.strong, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  createBtnText: { color: c.onStrong, fontSize: 11, fontWeight: '700' },
  navTabs: { flexDirection: 'row', backgroundColor: c.card, borderBottomWidth: 1, borderBottomColor: c.line, paddingHorizontal: 12 },
  navTab: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  navTabActive: { borderBottomWidth: 2, borderBottomColor: c.primaryStrong },
  navTabText: { fontSize: 12, fontWeight: '600', color: c.muted },
  navTabTextActive: { color: c.accent, fontWeight: '800' },
  content: { flex: 1, padding: 16 },
  section: { paddingBottom: 40 },
  searchWrap: { marginBottom: 12 },
  searchInput: { backgroundColor: c.card, borderWidth: 1, borderColor: c.line, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, fontSize: 13, color: c.text },
  emptyBox: { backgroundColor: c.card, padding: 24, borderRadius: 14, alignItems: 'center', borderWidth: 1, borderColor: c.line, marginTop: 14 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: c.text, marginBottom: 4 },
  emptySub: { fontSize: 12, color: c.muted, textAlign: 'center', lineHeight: 17, marginBottom: 16 },
  primaryBtn: { backgroundColor: c.primaryStrong, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 },
  primaryBtnText: { color: c.onStrong, fontSize: 12, fontWeight: '700' },
  teamCard: { backgroundColor: c.card, borderRadius: 14, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: c.line, elevation: 1 },
  teamCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  sportTag: { backgroundColor: c.successSoft, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 },
  sportTagText: { color: c.accent, fontSize: 10, fontWeight: '800' },
  roleOwnerBadge: { backgroundColor: c.infoSoft, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 4 },
  roleJoinedBadge: { backgroundColor: c.subtle },
  roleOwnerBadgeText: { color: c.info, fontSize: 9, fontWeight: '800' },
  roleJoinedBadgeText: { color: c.textSoft },
  cityTag: { paddingHorizontal: 4, paddingVertical: 3 },
  cityTagText: { color: c.muted, fontSize: 11, fontWeight: '500' },
  teamTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  teamName: { fontSize: 16, fontWeight: '800', color: c.text, marginBottom: 4 },
  teamBio: { fontSize: 12, color: c.textSoft, lineHeight: 17, marginBottom: 10 },
  teamMeta: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  metaText: { fontSize: 11, color: c.muted },
  metaBold: { fontWeight: '700', color: c.textSoft },
  metaDot: { marginHorizontal: 6, color: c.faint },
  teamCardActions: { flexDirection: 'row', gap: 8 },
  outlineActionBtn: { flex: 1.4, borderWidth: 1, borderColor: c.lineStrong, paddingVertical: 9, borderRadius: 8, alignItems: 'center' },
  outlineActionText: { fontSize: 11, fontWeight: '700', color: c.text },
  primaryActionBtn: { flex: 1, backgroundColor: c.primaryStrong, paddingVertical: 9, borderRadius: 8, alignItems: 'center' },
  primaryActionText: { fontSize: 11, fontWeight: '700', color: c.onStrong },

  // Invites tab
  infoBanner: { backgroundColor: c.successSoft, borderRadius: 10, padding: 12, marginBottom: 14, borderWidth: 1, borderColor: c.successLine },
  infoBannerTitle: { fontSize: 13, fontWeight: '800', color: c.success, marginBottom: 2 },
  infoBannerSub: { fontSize: 11, color: c.accent, lineHeight: 15 },
  inviteActionsRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  acceptBtn: { flex: 1, backgroundColor: c.primaryStrong, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  acceptBtnText: { color: c.onStrong, fontSize: 11, fontWeight: '700' },
  declineBtn: { borderWidth: 1, borderColor: c.dangerSolid, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  declineBtnText: { color: c.danger, fontSize: 11, fontWeight: '600' },

  // Status chips
  statusChip: { backgroundColor: c.warningSoft, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  statusChipAccepted: { backgroundColor: c.successTint },
  statusChipDeclined: { backgroundColor: c.dangerSoft },
  statusChipText: { fontSize: 9, fontWeight: '800', color: c.warning },
  statusChipTextAccepted: { color: c.success },
  statusChipTextDeclined: { color: c.danger },

  // Full Screen Team Profile View
  fullModalContainer: { flex: 1, backgroundColor: c.card },
  profileHeaderBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: c.line },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: c.subtle, alignItems: 'center', justifyContent: 'center' },
  profileHeaderBarTitle: { fontSize: 16, fontWeight: '800', color: c.text },
  editBtn: { padding: 4 },
  editBtnText: { fontSize: 13, fontWeight: '700', color: c.text },
  profileHero: { padding: 16, backgroundColor: c.background, borderBottomWidth: 1, borderBottomColor: c.line, alignItems: 'center' },
  profileTitle: { fontSize: 19, fontWeight: '800', color: c.text, marginBottom: 4, textAlign: 'center' },
  profileMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  profileLocation: { fontSize: 12, color: c.muted },
  statusTag: { backgroundColor: c.infoSoft, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  statusTagText: { fontSize: 9, fontWeight: '700', color: c.info },
  profileBio: { fontSize: 12, color: c.textSoft, textAlign: 'center', lineHeight: 17, marginBottom: 8, paddingHorizontal: 10 },
  profileManager: { fontSize: 11, color: c.muted },
  profileActionsRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  profileActionBtn: { backgroundColor: c.primaryStrong, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 8 },
  profileActionText: { color: c.onStrong, fontSize: 12, fontWeight: '700' },
  joinedMemberBanner: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, backgroundColor: c.successSoft, borderWidth: 1, borderColor: c.successLine },
  joinedMemberBannerText: { color: c.success, fontSize: 11, fontWeight: '700' },

  profileSubTabs: { flexDirection: 'row', backgroundColor: c.card, borderBottomWidth: 1, borderBottomColor: c.line, paddingHorizontal: 8 },
  profileSubTab: { flex: 1, paddingVertical: 10, alignItems: 'center' },
  profileSubTabActive: { borderBottomWidth: 2, borderBottomColor: c.primaryStrong },
  profileSubTabText: { fontSize: 11, fontWeight: '600', color: c.muted },
  profileSubTabTextActive: { color: c.accent, fontWeight: '800' },
  profileTabContent: { padding: 16 },

  // Joined Players / Roster View
  memberCard: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.line },
  memberAvatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: c.line, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  memberAvatarText: { fontSize: 11, fontWeight: '800', color: c.textSoft },
  memberInfo: { flex: 1 },
  memberName: { fontSize: 13, fontWeight: '700', color: c.text },
  memberEmail: { fontSize: 10, color: c.muted, marginTop: 1 },
  memberRoleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  roleChip: { backgroundColor: c.subtle, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  roleChipCaptain: { backgroundColor: c.warningSoft },
  roleChipVice: { backgroundColor: c.successTint },
  roleChipText: { fontSize: 9, fontWeight: '700', color: c.muted },
  roleChipTextCaptain: { color: c.warning },
  roleChipTextVice: { color: c.success },
  jerseyText: { fontSize: 10, fontWeight: '700', color: c.textSoft },
  memberActions: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  editMemberBtn: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 6, backgroundColor: c.successSoft, borderWidth: 1, borderColor: c.successLine },
  editMemberText: { fontSize: 10, fontWeight: '700', color: c.accent },
  removeMemberBtn: { paddingHorizontal: 6, paddingVertical: 4 },

  // Join Requests & Invitations
  emptySmall: { padding: 20, alignItems: 'center' },
  emptySmallText: { fontSize: 12, color: c.faint, textAlign: 'center' },
  requestCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12, backgroundColor: c.background, borderRadius: 10, marginBottom: 10, borderWidth: 1, borderColor: c.line, gap: 8 },
  requestInfo: { flex: 1 },
  requestName: { fontSize: 13, fontWeight: '700', color: c.text },
  requestEmail: { fontSize: 11, color: c.textSoft, marginTop: 1 },
  requestDate: { fontSize: 10, color: c.muted, marginTop: 2 },
  requestActions: { flexDirection: 'row', gap: 6 },
  acceptRequestBtn: { backgroundColor: c.primaryStrong, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  acceptRequestText: { color: c.onStrong, fontSize: 10, fontWeight: '700' },
  rejectRequestBtn: { borderWidth: 1, borderColor: c.dangerSolid, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 6 },
  rejectRequestText: { color: c.danger, fontSize: 10, fontWeight: '600' },
  inviteBannerBtn: { backgroundColor: c.successSoft, borderWidth: 1, borderColor: c.successLine, paddingVertical: 10, borderRadius: 8, alignItems: 'center', marginBottom: 12 },
  inviteBannerBtnText: { color: c.success, fontSize: 12, fontWeight: '700' },
  cancelInviteBtn: { borderWidth: 1, borderColor: c.lineStrong, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 },
  cancelInviteText: { color: c.muted, fontSize: 10, fontWeight: '600' },

  // Forms & Dialog Modals
  modalOverlay: { flex: 1, backgroundColor: c.scrim, justifyContent: 'center', alignItems: 'center', padding: 18 },
  modalBox: { backgroundColor: c.card, borderRadius: 16, padding: 18, width: '100%', maxWidth: 520, maxHeight: '90%', shadowColor: c.shadow, shadowOpacity: 0.1, shadowRadius: 8, elevation: 4 },
  modalTitle: { fontSize: 17, fontWeight: '800', color: c.text, marginBottom: 4 },
  modalSub: { fontSize: 11, color: c.muted, lineHeight: 15, marginBottom: 12 },
  inputLabel: { fontSize: 10, fontWeight: '800', color: c.textSoft, marginBottom: 5, marginTop: 8, letterSpacing: 0.5 },
  input: { borderWidth: 1, borderColor: c.lineStrong, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 13, color: c.text, backgroundColor: c.background },
  inputMulti: { height: 60, textAlignVertical: 'top' },
  chipGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 4 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, backgroundColor: c.subtle },
  chipActive: { backgroundColor: c.primaryStrong },
  chipText: { fontSize: 11, color: c.textSoft, fontWeight: '600' },
  chipTextActive: { color: c.onStrong },
  joinedPickerList: { maxHeight: 150, borderWidth: 1, borderColor: c.line, borderRadius: 8, marginBottom: 6, backgroundColor: c.background },
  joinedPickerRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: c.line },
  joinedPickerRowActive: { backgroundColor: c.successSoft },
  joinedPickerName: { fontSize: 12, fontWeight: '700', color: c.text },
  joinedPickerNameActive: { color: c.accent },
  joinedPickerMeta: { fontSize: 10, color: c.muted, marginTop: 2 },
  jerseyHint: { fontSize: 10, color: c.muted, marginTop: 4 },
  suggestionList: { maxHeight: 120, marginTop: 6, borderWidth: 1, borderColor: c.line, borderRadius: 8 },
  suggestionRow: { paddingHorizontal: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: c.line },
  suggestionName: { fontSize: 12, fontWeight: '700', color: c.text },
  suggestionEmail: { fontSize: 10, color: c.accent, marginTop: 1 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 16 },
  modalCancel: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 6 },
  modalCancelText: { color: c.muted, fontWeight: '600', fontSize: 12 },
  modalSubmit: { backgroundColor: c.primaryStrong, paddingVertical: 8, paddingHorizontal: 16, borderRadius: 6 },
  modalSubmitText: { color: c.onStrong, fontWeight: '700', fontSize: 12 },
}));
