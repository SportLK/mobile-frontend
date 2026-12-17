import React, { useEffect, useState } from 'react';
import {
  BackHandler,
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { MatchesScreen } from './MatchesScreen';
import { LiveMatchScreen } from './LiveMatchScreen';
import { StatisticsScreen } from './StatisticsScreen';
import { Match } from '../types/match.types';
import { Colors } from '../theme/colors';
import { ChartIcon, LivePulseIcon, ScoreboardIcon } from '../components/AppIcons';

export type SportsHubTab = 'matches' | 'live' | 'stats';

interface SportsHubScreenProps {
  initialTab?: SportsHubTab;
  initialMatch?: Match | null;
  selectionVersion?: number;
}

export default function SportsHubScreen({
  initialTab = 'matches',
  initialMatch = null,
  selectionVersion = 0,
}: SportsHubScreenProps): React.JSX.Element {
  const [currentTab, setCurrentTab] = useState<SportsHubTab>(initialTab);
  const [selectedMatch, setSelectedMatch] = useState<Match | null>(initialMatch);

  useEffect(() => {
    setSelectedMatch(initialMatch);
    if (initialMatch) {
      setCurrentTab('live');
    } else {
      setCurrentTab(initialTab);
    }
  }, [initialTab, initialMatch, selectionVersion]);

  useEffect(() => {
    if (currentTab === 'matches') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setCurrentTab('matches');
      return true;
    });
    return () => sub.remove();
  }, [currentTab]);

  const handleSelectMatch = (match: Match) => {
    setSelectedMatch(match);
    setCurrentTab('live');
  };

  return (
    <View style={styles.container}>
      {/* Top Segmented Sub-navigation Bar (Matches, Live Score & Stats) */}
      <View style={styles.topSegmentBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.topSegmentScroll}
        >
          <TouchableOpacity
            style={[styles.segmentPill, currentTab === 'matches' && styles.segmentPillActive]}
            onPress={() => setCurrentTab('matches')}
          >
            <View style={styles.segmentIconWrap}>
              <ScoreboardIcon size={15} color="#111827" />
            </View>
            <Text style={[styles.segmentLabel, currentTab === 'matches' && styles.segmentLabelActive]}>
              Matches
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.segmentPill, currentTab === 'live' && styles.segmentPillActive]}
            onPress={() => setCurrentTab('live')}
          >
            <View style={styles.segmentIconWrap}>
              <LivePulseIcon size={15} color="#111827" />
            </View>
            <Text style={[styles.segmentLabel, currentTab === 'live' && styles.segmentLabelActive]}>
              Live Score
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.segmentPill, currentTab === 'stats' && styles.segmentPillActive]}
            onPress={() => setCurrentTab('stats')}
          >
            <View style={styles.segmentIconWrap}>
              <ChartIcon size={15} color="#111827" />
            </View>
            <Text style={[styles.segmentLabel, currentTab === 'stats' && styles.segmentLabelActive]}>
              Statistics
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* Screen Content */}
      <View style={styles.content}>
        {currentTab === 'live' ? (
          <LiveMatchScreen matchId={selectedMatch?.id} onBack={() => setCurrentTab('matches')} />
        ) : currentTab === 'stats' ? (
          <StatisticsScreen />
        ) : (
          <MatchesScreen onSelectMatch={handleSelectMatch} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  topSegmentBar: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    paddingVertical: 8,
  },
  topSegmentScroll: {
    paddingHorizontal: 12,
    gap: 8,
    flexDirection: 'row',
  },
  segmentPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  segmentPillActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#059669',
  },
  segmentIconWrap: {
    marginRight: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4B5563',
  },
  segmentLabelActive: {
    color: '#059669',
    fontWeight: '700',
  },
  content: {
    flex: 1,
  },
});
