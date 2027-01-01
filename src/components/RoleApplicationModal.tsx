import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Alert } from '../utils/alert';
import { RoleApplication, Workspace } from '../types';
import {
  CheckIcon,
  CloseIcon,
  InfoIcon,
  RefreshIcon,
  SportIcon,
  TrophyIcon,
  UsersIcon,
} from './AppIcons';
import { themedStyles, useColors } from '../theme/theme';

export interface AvailableOrganizer {
  id: string;
  organization: string;
  name: string;
}

export interface RoleApplicationSubmitPayload {
  requestedRole: 'team_manager' | 'organizer';
  organizerId?: string;
  organization?: string;
  experience: string;
}

interface RoleApplicationModalProps {
  visible: boolean;
  role: Exclude<Workspace, 'player'>;
  setRole: (r: Exclude<Workspace, 'player'>) => void;
  defaultCity?: string;
  roles: Workspace[];
  applications: RoleApplication[];
  availableOrganizers: AvailableOrganizer[];
  loadingOrganizers: boolean;
  organizerLoadError: string;
  onRetryLoadOrganizers: () => void;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (payload: RoleApplicationSubmitPayload) => Promise<boolean>;
}

const SPORT_OPTIONS = [
  'Cricket',
  'Football',
  'Futsal',
  'Badminton',
  'Basketball',
  'Volleyball',
  'Rugby',
];

const SQUAD_SIZES = ['5–11 Players', '12–18 Players', '19+ Players'];
const TM_TENURES = ['< 1 Year', '1–3 Years', '3–5 Years', '5+ Years'];
const ORG_TENURES = ['< 1 Year', '1–2 Years', '3–5 Years', '5+ Years'];
const ORG_SCALES = ['Local / Club', 'District / Provincial', 'National / Open'];

export default function RoleApplicationModal({
  visible,
  role,
  setRole,
  defaultCity = '',
  roles,
  applications,
  availableOrganizers,
  loadingOrganizers,
  organizerLoadError,
  onRetryLoadOrganizers,
  submitting,
  onClose,
  onSubmit,
}: RoleApplicationModalProps) {
  const styles = useStyles();
  const colors = useColors();
  // ── Team Manager separate form state ───────────────────────────────────────
  const [selectedOrganizerId, setSelectedOrganizerId] = useState('');
  const [tmTeamName, setTmTeamName] = useState('');
  const [tmSport, setTmSport] = useState('Cricket');
  const [tmCity, setTmCity] = useState(defaultCity);
  const [tmSquadSize, setTmSquadSize] = useState('12–18 Players');
  const [tmTenure, setTmTenure] = useState('1–3 Years');
  const [tmPhone, setTmPhone] = useState('');
  const [tmExperience, setTmExperience] = useState('');
  const [tmAgreed, setTmAgreed] = useState(false);

  // ── Organizer separate form state ──────────────────────────────────────────
  const [orgName, setOrgName] = useState('');
  const [orgCity, setOrgCity] = useState(defaultCity);
  const [orgPhone, setOrgPhone] = useState('');
  const [orgSports, setOrgSports] = useState<string[]>(['Cricket']);
  const [orgScale, setOrgScale] = useState('Local / Club');
  const [orgTenure, setOrgTenure] = useState('1–2 Years');
  const [orgVenues, setOrgVenues] = useState('');
  const [orgExperience, setOrgExperience] = useState('');
  const [orgAgreed, setOrgAgreed] = useState(false);

  useEffect(() => {
    if (!selectedOrganizerId && availableOrganizers.length > 0) {
      setSelectedOrganizerId(availableOrganizers[0].id);
    } else if (selectedOrganizerId && !availableOrganizers.some((o) => o.id === selectedOrganizerId)) {
      setSelectedOrganizerId(availableOrganizers[0]?.id || '');
    }
  }, [availableOrganizers, selectedOrganizerId]);

  useEffect(() => {
    if (defaultCity) {
      if (!tmCity) setTmCity(defaultCity);
      if (!orgCity) setOrgCity(defaultCity);
    }
  }, [defaultCity]);

  const alreadyHasRole = roles.includes(role);
  const pendingApp = applications.find((a) => a.role === role && a.status === 'Pending');

  const toggleOrgSport = (sport: string) => {
    setOrgSports((prev) => {
      if (prev.includes(sport)) {
        return prev.length > 1 ? prev.filter((item) => item !== sport) : prev;
      }
      return [...prev, sport];
    });
  };

  const resetTeamManagerForm = () => {
    setTmTeamName('');
    setTmSport('Cricket');
    setTmCity(defaultCity);
    setTmSquadSize('12–18 Players');
    setTmTenure('1–3 Years');
    setTmPhone('');
    setTmExperience('');
    setTmAgreed(false);
  };

  const resetOrganizerForm = () => {
    setOrgName('');
    setOrgCity(defaultCity);
    setOrgPhone('');
    setOrgSports(['Cricket']);
    setOrgScale('Local / Club');
    setOrgTenure('1–2 Years');
    setOrgVenues('');
    setOrgExperience('');
    setOrgAgreed(false);
  };

  const handleSubmitTeamManager = async () => {
    if (!selectedOrganizerId) {
      Alert.alert('Select Organizer', 'Choose the tournament organizer you want to apply under.');
      return;
    }
    if (tmTeamName.trim().length < 2) {
      Alert.alert('Team Name Required', 'Enter your team or club name (at least 2 characters).');
      return;
    }
    if (tmCity.trim().length < 2) {
      Alert.alert('City Required', 'Enter your team home city or district.');
      return;
    }
    if (tmPhone.trim().length < 7) {
      Alert.alert('Contact Number Required', 'Enter a valid contact or WhatsApp number.');
      return;
    }
    if (tmExperience.trim().length < 20) {
      Alert.alert('Experience Needed', 'Describe your team management or coaching experience (at least 20 characters).');
      return;
    }
    if (!tmAgreed) {
      Alert.alert('Confirmation Required', 'Please confirm your team details and organizer guidelines.');
      return;
    }

    const compiledExperience = [
      `Team: ${tmTeamName.trim()}`,
      `Sport: ${tmSport}`,
      `City: ${tmCity.trim()}`,
      `Squad: ${tmSquadSize}`,
      `Tenure: ${tmTenure}`,
      `Contact: ${tmPhone.trim()}`,
    ].join(' | ') + ` — ${tmExperience.trim()}`;

    const ok = await onSubmit({
      requestedRole: 'team_manager',
      organizerId: selectedOrganizerId,
      experience: compiledExperience.slice(0, 2000),
    });
    if (ok) resetTeamManagerForm();
  };

  const handleSubmitOrganizer = async () => {
    if (orgName.trim().length < 2) {
      Alert.alert('Organization Required', 'Enter your organization or association name (at least 2 characters).');
      return;
    }
    if (orgCity.trim().length < 2) {
      Alert.alert('City Required', 'Enter your primary operating city or district.');
      return;
    }
    if (orgPhone.trim().length < 7) {
      Alert.alert('Contact Number Required', 'Enter an official contact or WhatsApp number.');
      return;
    }
    if (orgExperience.trim().length < 20) {
      Alert.alert('Credentials Needed', 'Share your tournament or event hosting experience (at least 20 characters).');
      return;
    }
    if (!orgAgreed) {
      Alert.alert('Terms Required', 'Please agree to the SportLK Tournament Hosting Guidelines.');
      return;
    }

    const details = [
      `City: ${orgCity.trim()}`,
      `Contact: ${orgPhone.trim()}`,
      `Sports: ${orgSports.join(', ')}`,
      `Scale: ${orgScale}`,
      `Tenure: ${orgTenure}`,
    ];
    if (orgVenues.trim()) {
      details.push(`Venues: ${orgVenues.trim()}`);
    }
    const compiledExperience = `${details.join(' | ')} — ${orgExperience.trim()}`;

    const ok = await onSubmit({
      requestedRole: 'organizer',
      organization: orgName.trim().replace(/\s*\|\s*/g, ' ').slice(0, 140),
      experience: compiledExperience.slice(0, 2000),
    });
    if (ok) resetOrganizerForm();
  };

  const isTeamManagerSubmitDisabled =
    submitting ||
    alreadyHasRole ||
    Boolean(pendingApp) ||
    !selectedOrganizerId ||
    loadingOrganizers;

  const isOrganizerSubmitDisabled =
    submitting ||
    alreadyHasRole ||
    Boolean(pendingApp);

  const sheetTranslateY = useRef(new Animated.Value(0)).current;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (visible) sheetTranslateY.setValue(0);
  }, [visible, sheetTranslateY]);

  const dragDownResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 8 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => {
        if (g.dy > 0) sheetTranslateY.setValue(g.dy);
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 90 || g.vy > 0.5) {
          Animated.timing(sheetTranslateY, {
            toValue: 480,
            duration: 150,
            useNativeDriver: true,
          }).start(() => onCloseRef.current());
        } else {
          Animated.spring(sheetTranslateY, { toValue: 0, useNativeDriver: true }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(sheetTranslateY, { toValue: 0, useNativeDriver: true }).start();
      },
    }),
  ).current;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <Animated.View style={[styles.sheet, { transform: [{ translateY: sheetTranslateY }] }]}>
          <View {...dragDownResponder.panHandlers}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={styles.sheetEyebrow}>TAKE THE NEXT STEP</Text>
                <Text style={styles.sheetTitle}>Apply for a role</Text>
              </View>
              <Pressable onPress={onClose} style={styles.closeButton}>
                <CloseIcon size={15} color={colors.text} />
              </Pressable>
            </View>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
          >
            {/* Role Switcher */}
            <Text style={styles.inputLabel}>CHOOSE ROLE TO APPLY</Text>
            <View style={styles.roleChoiceRow}>
              <Pressable
                onPress={() => setRole('team_manager')}
                style={[styles.roleChoice, role === 'team_manager' && styles.roleChoiceActive]}
              >
                <View style={styles.roleChoiceHeader}>
                  <UsersIcon size={15} color={role === 'team_manager' ? colors.accent : colors.text} />
                  <Text style={[styles.roleChoiceText, role === 'team_manager' && styles.roleChoiceTextActive]}>
                    Team manager
                  </Text>
                </View>
                <Text style={styles.roleChoiceSub}>Lead a squad & join leagues</Text>
              </Pressable>

              <Pressable
                onPress={() => setRole('organizer')}
                style={[styles.roleChoice, role === 'organizer' && styles.roleChoiceActive]}
              >
                <View style={styles.roleChoiceHeader}>
                  <TrophyIcon size={15} color={role === 'organizer' ? colors.accent : colors.text} />
                  <Text style={[styles.roleChoiceText, role === 'organizer' && styles.roleChoiceTextActive]}>
                    Organizer
                  </Text>
                </View>
                <Text style={styles.roleChoiceSub}>Host & manage tournaments</Text>
              </Pressable>
            </View>

            {/* Role status guard */}
            {alreadyHasRole ? (
              <View style={styles.statusBannerSuccess}>
                <CheckIcon size={16} color={colors.success} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.statusBannerTitle}>Role Already Active</Text>
                  <Text style={styles.statusBannerSub}>
                    You already hold the {role === 'team_manager' ? 'Team Manager' : 'Organizer'} workspace on this account. Switch to it directly from Workspaces.
                  </Text>
                </View>
              </View>
            ) : pendingApp ? (
              <View style={styles.statusBannerPending}>
                <InfoIcon size={16} color={colors.warning} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.statusBannerTitle, { color: colors.warning }]}>Application Under Review</Text>
                  <Text style={[styles.statusBannerSub, { color: colors.warning }]}>
                    Your {role === 'team_manager' ? 'Team Manager' : 'Organizer'} application is currently pending approval. You will be notified once reviewed.
                  </Text>
                </View>
              </View>
            ) : role === 'team_manager' ? (
              /* ============================================================== */
              /* FORM A: TEAM MANAGER APPLICATION FORM                          */
              /* ============================================================== */
              <View>
                <View style={styles.formHeaderCard}>
                  <Text style={styles.formHeaderTag}>TEAM MANAGER FORM</Text>
                  <Text style={styles.formHeaderTitle}>Register to manage a squad</Text>
                  <Text style={styles.formHeaderDesc}>
                    Apply under an approved tournament organizer to unlock team creation, squad roster management, and tournament entry.
                  </Text>
                </View>

                <Text style={styles.sectionDividerTitle}>1. Target Organizer</Text>
                <View style={styles.labelRow}>
                  <Text style={[styles.inputLabel, { marginTop: 0 }]}>SELECT TOURNAMENT ORGANIZER *</Text>
                  <Pressable style={styles.retryInline} onPress={onRetryLoadOrganizers}>
                    <RefreshIcon size={11} color={colors.accent} />
                    <Text style={styles.retryInlineText}>Refresh</Text>
                  </Pressable>
                </View>
                {loadingOrganizers ? (
                  <Text style={styles.noOrganizers}>Loading approved organizers…</Text>
                ) : availableOrganizers.length ? (
                  <ScrollView style={styles.organizerChoices} nestedScrollEnabled keyboardShouldPersistTaps="handled">
                    {availableOrganizers.map((item) => {
                      const active = selectedOrganizerId === item.id;
                      return (
                        <Pressable
                          key={item.id}
                          style={[styles.organizerChoice, active && styles.organizerChoiceSelected]}
                          onPress={() => setSelectedOrganizerId(item.id)}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.organizerChoiceName, active && styles.organizerChoiceNameSelected]}>
                              {item.organization || item.name}
                            </Text>
                            {!!item.organization && (
                              <Text style={styles.organizerChoiceSub}>Organizer: {item.name}</Text>
                            )}
                          </View>
                          {active && <CheckIcon size={14} color={colors.accent} />}
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                ) : (
                  <View style={styles.noOrganizersWrap}>
                    <Text style={styles.noOrganizers}>
                      {organizerLoadError || 'No approved tournament organizers are available yet.'}
                    </Text>
                  </View>
                )}

                <Text style={styles.sectionDividerTitle}>2. Team & Squad Profile</Text>
                <Text style={styles.inputLabel}>TEAM / CLUB NAME *</Text>
                <TextInput
                  style={styles.textInput}
                  value={tmTeamName}
                  onChangeText={setTmTeamName}
                  placeholder="e.g. Kandy Falcons CC"
                  placeholderTextColor={colors.faint}
                  maxLength={100}
                />

                <Text style={styles.inputLabel}>PRIMARY SPORT *</Text>
                <View style={styles.chipRow}>
                  {SPORT_OPTIONS.map((sport) => {
                    const active = tmSport === sport;
                    return (
                      <Pressable
                        key={sport}
                        style={[styles.chip, active && styles.chipActive]}
                        onPress={() => setTmSport(sport)}
                      >
                        <SportIcon sport={sport} size={13} color={active ? colors.accent : colors.textSoft} />
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>{sport}</Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={styles.twoColRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.inputLabel}>HOME CITY / DISTRICT *</Text>
                    <TextInput
                      style={styles.textInput}
                      value={tmCity}
                      onChangeText={setTmCity}
                      placeholder="e.g. Colombo"
                      placeholderTextColor={colors.faint}
                      maxLength={60}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.inputLabel}>CONTACT / WHATSAPP *</Text>
                    <TextInput
                      style={styles.textInput}
                      value={tmPhone}
                      onChangeText={setTmPhone}
                      placeholder="+94 77 123 4567"
                      placeholderTextColor={colors.faint}
                      keyboardType="phone-pad"
                      maxLength={25}
                    />
                  </View>
                </View>

                <Text style={styles.inputLabel}>EXPECTED SQUAD SIZE</Text>
                <View style={styles.chipRow}>
                  {SQUAD_SIZES.map((size) => {
                    const active = tmSquadSize === size;
                    return (
                      <Pressable
                        key={size}
                        style={[styles.chip, active && styles.chipActive]}
                        onPress={() => setTmSquadSize(size)}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>{size}</Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.sectionDividerTitle}>3. Management Background</Text>
                <Text style={styles.inputLabel}>TEAM MANAGEMENT / CAPTAINCY TENURE</Text>
                <View style={styles.chipRow}>
                  {TM_TENURES.map((tenure) => {
                    const active = tmTenure === tenure;
                    return (
                      <Pressable
                        key={tenure}
                        style={[styles.chip, active && styles.chipActive]}
                        onPress={() => setTmTenure(tenure)}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>{tenure}</Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={styles.labelRow}>
                  <Text style={styles.inputLabel}>TEAM BIO & MANAGEMENT EXPERIENCE *</Text>
                  <Text style={styles.charCount}>{tmExperience.trim().length} / min 20</Text>
                </View>
                <TextInput
                  style={[styles.textInput, styles.textArea]}
                  value={tmExperience}
                  onChangeText={setTmExperience}
                  placeholder="Share your coaching or captaincy background, leagues played, and goals for your squad..."
                  placeholderTextColor={colors.faint}
                  multiline
                  textAlignVertical="top"
                  maxLength={1500}
                />

                <Pressable style={styles.checkboxRow} onPress={() => setTmAgreed((v) => !v)}>
                  <View style={[styles.checkbox, tmAgreed && styles.checkboxChecked]}>
                    {tmAgreed && <CheckIcon size={12} color={colors.onStrong} strokeWidth={2.5} />}
                  </View>
                  <Text style={styles.checkboxText}>
                    I confirm these squad details are accurate and agree to follow organizer tournament rules.
                  </Text>
                </Pressable>

                <View style={styles.reviewNotice}>
                  <InfoIcon size={15} color={colors.text} />
                  <Text style={styles.reviewNoticeText}>
                    Sent directly to your selected tournament organizer for review.
                  </Text>
                </View>

                <Pressable
                  style={[styles.primaryButton, isTeamManagerSubmitDisabled && styles.disabledButton]}
                  disabled={isTeamManagerSubmitDisabled}
                  onPress={handleSubmitTeamManager}
                >
                  <Text style={styles.primaryButtonText}>
                    {submitting ? 'Submitting…' : 'Submit Team Manager Application →'}
                  </Text>
                </Pressable>
              </View>
            ) : (
              /* ============================================================== */
              /* FORM B: TOURNAMENT ORGANIZER APPLICATION FORM                  */
              /* ============================================================== */
              <View>
                <View style={[styles.formHeaderCard, { backgroundColor: colors.strong }]}>
                  <Text style={[styles.formHeaderTag, { color: colors.onStrongAccent }]}>ORGANIZER FORM</Text>
                  <Text style={[styles.formHeaderTitle, { color: colors.onStrong }]}>Apply to host tournaments</Text>
                  <Text style={[styles.formHeaderDesc, { color: colors.onStrongMuted }]}>
                    Unlock tournament creation, knockout & round-robin brackets, match scheduling, and team manager approvals.
                  </Text>
                </View>

                <Text style={styles.sectionDividerTitle}>1. Organization & Contact</Text>
                <Text style={styles.inputLabel}>ORGANIZATION / ASSOCIATION NAME *</Text>
                <TextInput
                  style={styles.textInput}
                  value={orgName}
                  onChangeText={setOrgName}
                  placeholder="e.g. Colombo Super Futsal Academy"
                  placeholderTextColor={colors.faint}
                  maxLength={140}
                />

                <View style={styles.twoColRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.inputLabel}>OPERATING CITY / DISTRICT *</Text>
                    <TextInput
                      style={styles.textInput}
                      value={orgCity}
                      onChangeText={setOrgCity}
                      placeholder="e.g. Colombo, Galle"
                      placeholderTextColor={colors.faint}
                      maxLength={60}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.inputLabel}>OFFICIAL WHATSAPP / PHONE *</Text>
                    <TextInput
                      style={styles.textInput}
                      value={orgPhone}
                      onChangeText={setOrgPhone}
                      placeholder="+94 77 123 4567"
                      placeholderTextColor={colors.faint}
                      keyboardType="phone-pad"
                      maxLength={25}
                    />
                  </View>
                </View>

                <Text style={styles.sectionDividerTitle}>2. Sports & Tournament Scale</Text>
                <Text style={styles.inputLabel}>SPORTS YOU PLAN TO HOST * (SELECT ONE OR MORE)</Text>
                <View style={styles.chipRow}>
                  {SPORT_OPTIONS.map((sport) => {
                    const active = orgSports.includes(sport);
                    return (
                      <Pressable
                        key={sport}
                        style={[styles.chip, active && styles.chipActive]}
                        onPress={() => toggleOrgSport(sport)}
                      >
                        <SportIcon sport={sport} size={13} color={active ? colors.accent : colors.textSoft} />
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>{sport}</Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.inputLabel}>TOURNAMENT SCALE / TIER</Text>
                <View style={styles.chipRow}>
                  {ORG_SCALES.map((scale) => {
                    const active = orgScale === scale;
                    return (
                      <Pressable
                        key={scale}
                        style={[styles.chip, active && styles.chipActive]}
                        onPress={() => setOrgScale(scale)}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>{scale}</Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.sectionDividerTitle}>3. Hosting Track Record & Venues</Text>
                <Text style={styles.inputLabel}>YEARS OF EVENT HOSTING</Text>
                <View style={styles.chipRow}>
                  {ORG_TENURES.map((tenure) => {
                    const active = orgTenure === tenure;
                    return (
                      <Pressable
                        key={tenure}
                        style={[styles.chip, active && styles.chipActive]}
                        onPress={() => setOrgTenure(tenure)}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>{tenure}</Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.inputLabel}>ACCESSIBLE VENUES / GROUNDS (OPTIONAL)</Text>
                <TextInput
                  style={styles.textInput}
                  value={orgVenues}
                  onChangeText={setOrgVenues}
                  placeholder="e.g. Sugathadasa Stadium, CR&FC Grounds"
                  placeholderTextColor={colors.faint}
                  maxLength={180}
                />

                <View style={styles.labelRow}>
                  <Text style={styles.inputLabel}>PAST EVENTS & HOSTING CREDENTIALS *</Text>
                  <Text style={styles.charCount}>{orgExperience.trim().length} / min 20</Text>
                </View>
                <TextInput
                  style={[styles.textInput, styles.textArea]}
                  value={orgExperience}
                  onChangeText={setOrgExperience}
                  placeholder="Describe tournaments, leagues, or sports meets your club or committee has successfully organized..."
                  placeholderTextColor={colors.faint}
                  multiline
                  textAlignVertical="top"
                  maxLength={1400}
                />

                <Pressable style={styles.checkboxRow} onPress={() => setOrgAgreed((v) => !v)}>
                  <View style={[styles.checkbox, orgAgreed && styles.checkboxChecked]}>
                    {orgAgreed && <CheckIcon size={12} color={colors.onStrong} strokeWidth={2.5} />}
                  </View>
                  <Text style={styles.checkboxText}>
                    I agree to the SportLK Tournament Hosting & Fair-Play Guidelines.
                  </Text>
                </Pressable>

                <View style={styles.reviewNotice}>
                  <InfoIcon size={15} color={colors.text} />
                  <Text style={styles.reviewNoticeText}>
                    Reviewed by the SportLK admin team before unlocking Organizer Workspace.
                  </Text>
                </View>

                <Pressable
                  style={[styles.primaryButton, isOrganizerSubmitDisabled && styles.disabledButton]}
                  disabled={isOrganizerSubmitDisabled}
                  onPress={handleSubmitOrganizer}
                >
                  <Text style={styles.primaryButtonText}>
                    {submitting ? 'Submitting…' : 'Submit Organizer Application →'}
                  </Text>
                </Pressable>
              </View>
            )}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const useStyles = themedStyles((c) => ({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    backgroundColor: c.scrim,
  },
  sheet: {
    width: '100%',
    maxWidth: 640,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 22,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    backgroundColor: c.card,
    maxHeight: '92%',
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 3,
    marginBottom: 12,
    backgroundColor: c.lineStrong,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  sheetEyebrow: {
    color: c.accent,
    fontSize: 9,
    letterSpacing: 1,
    fontWeight: '800',
  },
  sheetTitle: {
    marginTop: 3,
    color: c.text,
    fontSize: 18,
    fontWeight: '800',
  },
  closeButton: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: c.subtle,
  },
  scroll: {
    flexShrink: 1,
  },
  scrollContent: {
    paddingBottom: 16,
  },
  roleChoiceRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  roleChoice: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 10,
    backgroundColor: c.card,
  },
  roleChoiceActive: {
    borderColor: c.primaryStrong,
    backgroundColor: c.successSoft,
  },
  roleChoiceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  roleChoiceText: {
    color: c.text,
    fontSize: 12,
    fontWeight: '700',
  },
  roleChoiceTextActive: {
    color: c.accent,
    fontWeight: '800',
  },
  roleChoiceSub: {
    marginTop: 3,
    color: c.muted,
    fontSize: 9,
  },
  formHeaderCard: {
    backgroundColor: c.successSoft,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: c.successLine,
  },
  formHeaderTag: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.9,
    color: c.accent,
  },
  formHeaderTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: c.text,
    marginTop: 3,
  },
  formHeaderDesc: {
    fontSize: 11,
    color: c.textSoft,
    lineHeight: 15,
    marginTop: 3,
  },
  sectionDividerTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: c.text,
    marginTop: 12,
    marginBottom: 4,
  },
  inputLabel: {
    marginTop: 8,
    marginBottom: 5,
    color: c.textSoft,
    fontSize: 9,
    letterSpacing: 0.8,
    fontWeight: '800',
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 4,
  },
  charCount: {
    fontSize: 9,
    fontWeight: '600',
    color: c.faint,
  },
  retryInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  retryInlineText: {
    fontSize: 10,
    fontWeight: '700',
    color: c.accent,
  },
  textInput: {
    minHeight: 40,
    borderWidth: 1,
    borderColor: c.lineStrong,
    borderRadius: 8,
    backgroundColor: c.card,
    paddingHorizontal: 11,
    paddingVertical: 8,
    color: c.text,
    fontSize: 12,
  },
  textArea: {
    minHeight: 88,
    paddingTop: 10,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.background,
  },
  chipActive: {
    borderColor: c.primaryStrong,
    backgroundColor: c.successSoft,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '600',
    color: c.textSoft,
  },
  chipTextActive: {
    color: c.accent,
    fontWeight: '700',
  },
  organizerChoices: {
    maxHeight: 136,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    backgroundColor: c.card,
  },
  organizerChoice: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  organizerChoiceSelected: {
    backgroundColor: c.successSoft,
  },
  organizerChoiceName: {
    color: c.textSoft,
    fontSize: 11,
    fontWeight: '700',
  },
  organizerChoiceNameSelected: {
    color: c.accent,
  },
  organizerChoiceSub: {
    marginTop: 2,
    color: c.muted,
    fontSize: 9,
  },
  noOrganizersWrap: {
    gap: 6,
  },
  noOrganizers: {
    padding: 10,
    color: c.muted,
    fontSize: 10,
    backgroundColor: c.background,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: c.line,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
  checkbox: {
    width: 19,
    height: 19,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: c.faint,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.card,
  },
  checkboxChecked: {
    backgroundColor: c.primaryStrong,
    borderColor: c.primaryStrong,
  },
  checkboxText: {
    flex: 1,
    fontSize: 11,
    color: c.textSoft,
    lineHeight: 15,
  },
  reviewNotice: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    padding: 10,
    marginTop: 10,
    marginBottom: 12,
    borderRadius: 8,
    backgroundColor: c.subtle,
  },
  reviewNoticeText: {
    flex: 1,
    color: c.textSoft,
    fontSize: 10,
    lineHeight: 14,
  },
  primaryButton: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: c.strong,
  },
  primaryButtonText: {
    color: c.onStrong,
    fontSize: 12,
    fontWeight: '700',
  },
  disabledButton: {
    backgroundColor: c.faint,
  },
  statusBannerSuccess: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
    borderRadius: 12,
    backgroundColor: c.successSoft,
    borderWidth: 1,
    borderColor: c.successLine,
    marginTop: 4,
    marginBottom: 8,
  },
  statusBannerPending: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
    borderRadius: 12,
    backgroundColor: c.warningSoft,
    borderWidth: 1,
    borderColor: c.warningLine,
    marginTop: 4,
    marginBottom: 8,
  },
  statusBannerTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: c.success,
  },
  statusBannerSub: {
    fontSize: 11,
    color: c.accent,
    lineHeight: 16,
    marginTop: 3,
  },
}));
