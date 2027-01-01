import React from 'react';
import {
  View,
  Text,  ScrollView,
  TouchableOpacity,
  Linking,
} from 'react-native';
import { Alert } from '../utils/alert';
import { Venue } from '../types/venue.types';
import {
  BackIcon,
  CheckCircleIcon,
  CrossCircleIcon,
  LocationPinIcon,
  MapViewIcon,
  ParkingIcon,
  PhoneIcon,
  TrophyIcon,
} from '../components/AppIcons';
import { VenueImage } from '../components/VenueImage';
import { themedStyles, useColors } from '../theme/theme';

interface VenueDetailsScreenProps {
  venue: Venue;
  onBack: () => void;
}

export const VenueDetailsScreen: React.FC<VenueDetailsScreenProps> = ({ venue, onBack }) => {
  const styles = useStyles();
  const colors = useColors();
  const handleCall = () => {
    if (venue.contactPhone) {
      Linking.openURL(`tel:${venue.contactPhone}`).catch(() => {
        Alert.alert('Unable to place call', `Phone number: ${venue.contactPhone}`);
      });
    } else {
      Alert.alert('Contact Phone', 'No phone number listed for this venue.');
    }
  };

  const handleDirections = () => {
    const mapUrl = `https://www.google.com/maps/search/?api=1&query=${venue.latitude},${venue.longitude}`;
    Linking.openURL(mapUrl).catch(() => {
      Alert.alert('Directions', `Coordinates: ${venue.latitude}, ${venue.longitude}`);
    });
  };

  return (
    <View style={styles.container}>
      {/* Top Floating Back Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.backButton} onPress={onBack} activeOpacity={0.8}>
          <BackIcon size={18} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.topBarTitle} numberOfLines={1}>
          {venue.venueName}
        </Text>
        <TouchableOpacity style={styles.shareButton} onPress={handleDirections}>
          <MapViewIcon size={18} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Hero Image */}
        <VenueImage uri={venue.imageUrl} height={220} />

        <View style={styles.body}>
          {/* Title & Rate Header */}
          <View style={styles.titleSection}>
            <View style={styles.titleCol}>
              <Text style={styles.venueName}>{venue.venueName}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
                <LocationPinIcon size={13} color={colors.text} />
                <Text style={styles.locationSubtitle}>
                  {venue.addressLine}, {venue.city}
                </Text>
              </View>
            </View>

            {venue.hourlyBaseRate > 0 && (
              <View style={styles.rateBox}>
                <Text style={styles.rateAmount}>
                  LKR {venue.hourlyBaseRate.toLocaleString()}
                </Text>
                <Text style={styles.rateUnit}>hourly base</Text>
              </View>
            )}
          </View>

          {/* Distance Indicator Pill */}
          {venue.distanceKm !== undefined && (
            <View style={styles.distanceBadge}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <ParkingIcon size={14} color={colors.text} />
                <Text style={styles.distanceText}>
                  Approx. {venue.distanceKm} km from your current location
                </Text>
              </View>
            </View>
          )}

          {/* Action Buttons: Call & Directions */}
          <View style={styles.actionRow}>
            {venue.contactPhone && (
              <TouchableOpacity
                style={[styles.actionBtn, styles.callBtn]}
                onPress={handleCall}
                activeOpacity={0.85}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <PhoneIcon size={15} color={colors.text} />
                  <Text style={styles.callBtnText}>Call Venue</Text>
                </View>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.actionBtn, styles.dirBtn]}
              onPress={handleDirections}
              activeOpacity={0.85}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <MapViewIcon size={15} color={colors.onStrong} />
                <Text style={styles.dirBtnText}>Get Directions</Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* Facilities & Amenities Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Facilities & Features</Text>

            <View style={styles.amenitiesGrid}>
              {venue.facilities && venue.facilities.length > 0 ? (
                venue.facilities.map((fac, idx) => (
                  <View key={idx} style={styles.facilityCard}>
                    <Text style={styles.facilitySport}>{fac.sportType}</Text>
                    <Text style={styles.facilityCourts}>
                      {fac.courtOrPitchCount} {fac.courtOrPitchCount === 1 ? 'Pitch/Court' : 'Pitches/Courts'}
                    </Text>

                    <View style={styles.amenityPills}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        {fac.hasFloodlights ? <CheckCircleIcon size={13} color={colors.text} /> : <CrossCircleIcon size={13} color={colors.muted} />}
                        <Text style={styles.amenityPill}>
                          {fac.hasFloodlights ? 'Floodlights' : 'No lights'}
                        </Text>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        {fac.hasParking ? <CheckCircleIcon size={13} color={colors.text} /> : <CrossCircleIcon size={13} color={colors.muted} />}
                        <Text style={styles.amenityPill}>
                          {fac.hasParking ? 'Parking' : 'No parking'}
                        </Text>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        {fac.hasChangingRooms ? <CheckCircleIcon size={13} color={colors.text} /> : <CrossCircleIcon size={13} color={colors.muted} />}
                        <Text style={styles.amenityPill}>
                          {fac.hasChangingRooms ? 'Changing rooms' : 'No changing rooms'}
                        </Text>
                      </View>
                    </View>
                  </View>
                ))
              ) : (
                <Text style={styles.noFacilitiesText}>
                  Standard multi-purpose sports ground.
                </Text>
              )}
            </View>
          </View>

          {/* Tournament Organizer Notice (From Figma & SRS) */}
          <View style={styles.organizerNotice}>
            <View style={{ marginRight: 10 }}>
              <TrophyIcon size={22} color={colors.text} />
            </View>
            <View style={styles.noticeBody}>
              <Text style={styles.noticeTitle}>Tournament Selection</Text>
              <Text style={styles.noticeDescription}>
                This venue is cataloged for selection by verified Tournament Organizers when hosting official SportLK amateur competitions.
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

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
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: c.card,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: c.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backIcon: {
    fontSize: 20,
    fontWeight: '700',
    color: c.text,
  },
  topBarTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: c.text,
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 10,
  },
  shareButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: c.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareIcon: {
    fontSize: 16,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  body: {
    padding: 20,
  },
  titleSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  titleCol: {
    flex: 1,
    marginRight: 12,
  },
  venueName: {
    fontSize: 22,
    fontWeight: '800',
    color: c.text,
    marginBottom: 4,
  },
  locationSubtitle: {
    fontSize: 14,
    color: c.textSoft,
    lineHeight: 20,
  },
  rateBox: {
    backgroundColor: c.successTint,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    alignItems: 'flex-end',
  },
  rateAmount: {
    fontSize: 15,
    fontWeight: '800',
    color: c.accent,
  },
  rateUnit: {
    fontSize: 10,
    color: c.textSoft,
    fontWeight: '500',
  },
  distanceBadge: {
    backgroundColor: c.infoSoft,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    marginBottom: 16,
  },
  distanceText: {
    fontSize: 12,
    fontWeight: '600',
    color: c.info,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  actionBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  callBtn: {
    backgroundColor: c.primary,
  },
  callBtnText: {
    color: c.onStrong,
    fontSize: 14,
    fontWeight: '700',
  },
  dirBtn: {
    backgroundColor: c.text,
  },
  dirBtnText: {
    color: c.onStrong,
    fontSize: 14,
    fontWeight: '700',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: c.text,
    marginBottom: 12,
  },
  amenitiesGrid: {
    gap: 12,
  },
  facilityCard: {
    backgroundColor: c.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: c.line,
  },
  facilitySport: {
    fontSize: 15,
    fontWeight: '700',
    color: c.accent,
    marginBottom: 2,
  },
  facilityCourts: {
    fontSize: 13,
    color: c.textSoft,
    marginBottom: 10,
  },
  amenityPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  amenityPill: {
    fontSize: 11,
    fontWeight: '500',
    color: c.textSoft,
    backgroundColor: c.subtle,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  noFacilitiesText: {
    fontSize: 13,
    color: c.faint,
  },
  organizerNotice: {
    flexDirection: 'row',
    backgroundColor: c.warningSoft,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: c.warningLine,
  },
  noticeIcon: {
    fontSize: 24,
    marginRight: 10,
  },
  noticeBody: {
    flex: 1,
  },
  noticeTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: c.warning,
    marginBottom: 2,
  },
  noticeDescription: {
    fontSize: 12,
    color: c.warning,
    lineHeight: 18,
  },
}));
