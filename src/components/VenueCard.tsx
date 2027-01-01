import React from 'react';
import {
  View,
  Text,  TouchableOpacity,
} from 'react-native';
import { Venue } from '../types/venue.types';
import { FloodlightIcon, LocationPinIcon, ParkingIcon } from './AppIcons';
import { VenueImage } from './VenueImage';
import { themedStyles, useColors } from '../theme/theme';

interface VenueCardProps {
  venue: Venue;
  onPress: (venue: Venue) => void;
}

export const VenueCard: React.FC<VenueCardProps> = ({ venue, onPress }) => {
  const styles = useStyles();
  const colors = useColors();
  const primaryFacility = venue.facilities?.[0];
  const distanceDisplay =
    venue.distanceKm !== undefined ? `${venue.distanceKm} km away` : venue.city;

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.88}
      onPress={() => onPress(venue)}
    >
      <VenueImage uri={venue.imageUrl} height={140} />

      <View style={styles.content}>
        <View style={styles.headerRow}>
          <Text style={styles.name} numberOfLines={1}>
            {venue.venueName}
          </Text>
          {venue.hourlyBaseRate > 0 && (
            <View style={styles.priceBadge}>
              <Text style={styles.priceText}>
                LKR {venue.hourlyBaseRate.toLocaleString()}
                <Text style={styles.priceSub}>/hr</Text>
              </Text>
            </View>
          )}
        </View>

        <View style={styles.locationRow}>
          <View style={styles.locationPin}>
            <LocationPinIcon size={13} color={colors.text} />
          </View>
          <Text style={styles.addressText} numberOfLines={1}>
            {venue.addressLine}, {venue.city} •{' '}
            <Text style={styles.distanceHighlight}>{distanceDisplay}</Text>
          </Text>
        </View>

        {/* Facilities Badges */}
        <View style={styles.facilitiesRow}>
          {primaryFacility && (
            <View style={[styles.badge, styles.sportBadge]}>
              <Text style={styles.sportBadgeText}>{primaryFacility.sportType}</Text>
            </View>
          )}

          {venue.facilities?.some((f) => f.hasFloodlights) && (
            <View style={styles.badge}>
              <View style={styles.badgeInner}>
                <FloodlightIcon size={12} color={colors.text} />
                <Text style={styles.badgeText}>Floodlights</Text>
              </View>
            </View>
          )}

          {venue.facilities?.some((f) => f.hasParking) && (
            <View style={styles.badge}>
              <View style={styles.badgeInner}>
                <ParkingIcon size={12} color={colors.text} />
                <Text style={styles.badgeText}>Parking</Text>
              </View>
            </View>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
};

const useStyles = themedStyles((c) => ({
  card: {
    backgroundColor: c.card,
    borderRadius: 16,
    marginBottom: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: c.line,
    shadowColor: c.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  content: {
    padding: 14,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  name: {
    fontSize: 17,
    fontWeight: '700',
    color: c.text,
    flex: 1,
    marginRight: 8,
  },
  priceBadge: {
    backgroundColor: c.successTint,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  priceText: {
    fontSize: 13,
    fontWeight: '700',
    color: c.accent,
  },
  priceSub: {
    fontSize: 10,
    fontWeight: '500',
    color: c.textSoft,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  locationPin: {
    marginRight: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addressText: {
    fontSize: 13,
    color: c.textSoft,
    flex: 1,
  },
  distanceHighlight: {
    fontWeight: '600',
    color: c.accent,
  },
  facilitiesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  badge: {
    backgroundColor: c.subtle,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  badgeText: {
    fontSize: 11,
    color: c.textSoft,
    fontWeight: '500',
  },
  sportBadge: {
    backgroundColor: c.infoSoft,
  },
  sportBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: c.info,
  },
}));
