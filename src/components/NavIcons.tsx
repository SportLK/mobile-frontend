import React from 'react';
import { House, MapPin, MessageSquare, Trophy, User } from 'lucide-react-native';
import { ScoreboardIcon } from './AppIcons';

interface IconProps {
  color: string;
  size?: number;
}

const NAV_STROKE = 1.9;

export function HomeIcon({ color, size = 23 }: IconProps) {
  return <House color={color} size={size} strokeWidth={NAV_STROKE} />;
}

export function CommunityIcon({ color, size = 23 }: IconProps) {
  return <MessageSquare color={color} size={size} strokeWidth={NAV_STROKE} />;
}

export function TournamentsIcon({ color, size = 23 }: IconProps) {
  return <Trophy color={color} size={size} strokeWidth={NAV_STROKE} />;
}

export function MatchesIcon({ color, size = 23 }: IconProps) {
  return <ScoreboardIcon color={color} size={size} strokeWidth={NAV_STROKE} />;
}

export function VenuesIcon({ color, size = 23 }: IconProps) {
  return <MapPin color={color} size={size} strokeWidth={NAV_STROKE} />;
}

export function ProfileIcon({ color, size = 23 }: IconProps) {
  return <User color={color} size={size} strokeWidth={NAV_STROKE} />;
}
