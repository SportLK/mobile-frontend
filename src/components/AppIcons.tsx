import React from 'react';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Award,
  Banknote,
  Bell,
  Calendar,
  Car,
  ChartColumn,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleDot,
  CircleX,
  Clock,
  Compass,
  Crown,
  Ellipsis,
  Eye,
  EyeOff,
  Flag,
  Flame,
  GitBranch,
  Heart,
  Info,
  LayoutGrid,
  Lightbulb,
  Lock,
  Mail,
  Map,
  MapPin,
  Medal,
  MessageCircle,
  MessageSquare,
  Minus,
  Pencil,
  Phone,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Rocket,
  Search,
  Send,
  Settings,
  Share2,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Sun,
  Swords,
  Target,
  Ticket,
  TrendingUp,
  Trophy,
  User,
  UserPlus,
  Users,
  Volleyball,
  X,
  Zap,
  Image as ImageGlyph,
} from 'lucide-react-native';
import { useColors } from '../theme/theme';

export interface AppIconProps {
  color?: string;
  size?: number;
  strokeWidth?: number;
  filled?: boolean;
}

const DEFAULT_STROKE = 1.9;

/** Icons use the text colour unless told otherwise. */
function useTint(color?: string) {
  const colors = useColors();
  return color ?? colors.text;
}

function makeIcon(
  IconComponent: React.ComponentType<{
    color?: string;
    size?: number;
    strokeWidth?: number;
    fill?: string;
  }>,
  defaultSize = 18,
) {
  return function MonochromeIcon({
    color,
    size = defaultSize,
    strokeWidth = DEFAULT_STROKE,
    filled = false,
  }: AppIconProps) {
    const tint = useTint(color);
    return (
      <IconComponent
        color={tint}
        size={size}
        strokeWidth={strokeWidth}
        fill={filled ? tint : 'none'}
      />
    );
  };
}

// ── General UI & Action Icons ────────────────────────────────────────────────
export const BellIcon = makeIcon(Bell, 19);
export const SearchIcon = makeIcon(Search, 17);
export const PlusIcon = makeIcon(Plus, 16);
export const MinusIcon = makeIcon(Minus, 16);
export const CloseIcon = makeIcon(X, 17);
export const BackIcon = makeIcon(ArrowLeft, 18);
export const ForwardIcon = makeIcon(ArrowRight, 16);
export const ExternalArrowIcon = makeIcon(ArrowUpRight, 15);
export const ChevronLeftIcon = makeIcon(ChevronLeft, 18);
export const ChevronRightIcon = makeIcon(ChevronRight, 16);
export const ChevronDownIcon = makeIcon(ChevronDown, 14);
export const RefreshIcon = makeIcon(RefreshCw, 15);
export const MoreDotsIcon = makeIcon(Ellipsis, 18);
export const SettingsIcon = makeIcon(Settings, 16);
export const GridIcon = makeIcon(LayoutGrid, 17);
export const FilterIcon = makeIcon(SlidersHorizontal, 16);
export const ImageIcon = makeIcon(ImageGlyph, 18);
export const EditIcon = makeIcon(Pencil, 15);
export const PlayIcon = makeIcon(Play, 15);

// ── Social, Community & Feedback Icons ───────────────────────────────────────
export const HeartIcon = makeIcon(Heart, 16);
export const CommentIcon = makeIcon(MessageCircle, 16);
export const ChatIcon = makeIcon(MessageSquare, 18);
export const ShareIcon = makeIcon(Share2, 16);
export const FlagIcon = makeIcon(Flag, 16);
export const InfoIcon = makeIcon(Info, 16);
export const SparkleIcon = makeIcon(Sparkles, 16);
export const FlameIcon = makeIcon(Flame, 16);
export const SunIcon = makeIcon(Sun, 16);
export const MailIcon = makeIcon(Mail, 16);
export const SendIcon = makeIcon(Send, 16);

// ── Status & Verification Icons ──────────────────────────────────────────────
export const CheckIcon = makeIcon(Check, 15);
export const CheckCircleIcon = makeIcon(CircleCheck, 16);
export const CrossCircleIcon = makeIcon(CircleX, 16);
export const ClockIcon = makeIcon(Clock, 16);
export const EyeIcon = makeIcon(Eye, 20);
export const EyeOffIcon = makeIcon(EyeOff, 20);
export const LockIcon = makeIcon(Lock, 15);
export const CircleDotIcon = makeIcon(CircleDot, 13);
export const ShieldIcon = makeIcon(Shield, 16);
export const ShieldCheckIcon = makeIcon(ShieldCheck, 16);
export const ZapIcon = makeIcon(Zap, 16);
export const LivePulseIcon = makeIcon(Radio, 15);
export const ActivityIcon = makeIcon(Activity, 18);

// ── People, Teams & Scheduling Icons ─────────────────────────────────────────
export const UserIcon = makeIcon(User, 17);
export const UsersIcon = makeIcon(Users, 17);
export const UserPlusIcon = makeIcon(UserPlus, 16);
export const CalendarIcon = makeIcon(Calendar, 16);
export const TicketIcon = makeIcon(Ticket, 16);
export const BanknoteIcon = makeIcon(Banknote, 16);

// ── Competition, Tournaments & Analytics Icons ───────────────────────────────
export const TrophyIcon = makeIcon(Trophy, 18);
export const AwardIcon = makeIcon(Award, 18);
export const MedalIcon = makeIcon(Medal, 18);
export const StarIcon = makeIcon(Star, 17);
export const CrownIcon = makeIcon(Crown, 16);
export const SwordsIcon = makeIcon(Swords, 16);
export const BracketIcon = makeIcon(GitBranch, 16);
export const ChartIcon = makeIcon(ChartColumn, 17);
export const TrendingIcon = makeIcon(TrendingUp, 16);
export const TargetIcon = makeIcon(Target, 16);
export const RocketIcon = makeIcon(Rocket, 16);

// ── Venue, Ground & Location Icons ───────────────────────────────────────────
export const LocationPinIcon = makeIcon(MapPin, 16);
export const MapViewIcon = makeIcon(Map, 16);
export const CompassIcon = makeIcon(Compass, 15);
export const PhoneIcon = makeIcon(Phone, 16);
export const ParkingIcon = makeIcon(Car, 15);
export const FloodlightIcon = makeIcon(Lightbulb, 15);

/**
 * Custom crisp monochrome Alert Triangle outline icon matching 2px Lucide stroke.
 */
export function AlertIcon({
  color,
  size = 17,
  strokeWidth = DEFAULT_STROKE,
}: AppIconProps) {
  const tint = useTint(color);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"
        stroke={tint}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Line
        x1="12"
        y1="9"
        x2="12"
        y2="13"
        stroke={tint}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
      <Line
        x1="12"
        y1="17"
        x2="12.01"
        y2="17"
        stroke={tint}
        strokeWidth={strokeWidth + 0.3}
        strokeLinecap="round"
      />
    </Svg>
  );
}

/**
 * Custom crisp monochrome Stadium / Match Ground outline icon.
 */
export function StadiumIcon({
  color,
  size = 18,
  strokeWidth = DEFAULT_STROKE,
}: AppIconProps) {
  const tint = useTint(color);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 10c0-2.76 4.03-5 9-5s9 2.24 9 5v6c0 2.76-4.03 5-9 5s-9-2.24-9-5v-6Z"
        stroke={tint}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M21 10c0 2.21-4.03 4-9 4s-9-1.79-9-4"
        stroke={tint}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Line x1="8" y1="5" x2="8" y2="2" stroke={tint} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Line x1="16" y1="5" x2="16" y2="2" stroke={tint} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Line x1="12" y1="14" x2="12" y2="21" stroke={tint} strokeWidth={strokeWidth} strokeLinecap="round" />
    </Svg>
  );
}

/**
 * Custom crisp monochrome Scoreboard outline icon (used in Bottom Nav & Match sections).
 */
export function ScoreboardIcon({
  color,
  size = 20,
  strokeWidth = DEFAULT_STROKE,
}: AppIconProps) {
  const tint = useTint(color);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect
        x="3"
        y="6"
        width="18"
        height="13"
        rx="2.5"
        stroke={tint}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Line x1="8" y1="3.5" x2="16" y2="3.5" stroke={tint} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Line x1="12" y1="9" x2="12" y2="16" stroke={tint} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Circle cx="7.5" cy="12.5" r="1.4" fill={tint} />
      <Circle cx="16.5" cy="12.5" r="1.4" fill={tint} />
    </Svg>
  );
}

/**
 * Custom crisp monochrome Cricket Bat & Ball / Wickets outline icon.
 */
export function CricketIcon({
  color,
  size = 18,
  strokeWidth = DEFAULT_STROKE,
}: AppIconProps) {
  const tint = useTint(color);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M15.5 3.5 20.5 8.5l-9.2 9.2a2.2 2.2 0 0 1-3.1 0l-1.9-1.9a2.2 2.2 0 0 1 0-3.1l9.2-9.2Z"
        stroke={tint}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Line x1="6.3" y1="17.7" x2="3" y2="21" stroke={tint} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Circle cx="18.5" cy="18.5" r="2.5" stroke={tint} strokeWidth={strokeWidth} />
    </Svg>
  );
}

/**
 * Custom crisp monochrome Football / Futsal ball outline icon.
 */
export function FootballIcon({
  color,
  size = 18,
  strokeWidth = DEFAULT_STROKE,
}: AppIconProps) {
  const tint = useTint(color);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" stroke={tint} strokeWidth={strokeWidth} />
      <Path
        d="M12 7.5 15.6 10l-1.4 4.2H9.8L8.4 10 12 7.5Z"
        stroke={tint}
        strokeWidth={strokeWidth - 0.15}
        strokeLinejoin="round"
      />
      <Line x1="12" y1="3" x2="12" y2="7.5" stroke={tint} strokeWidth={strokeWidth - 0.2} />
      <Line x1="15.6" y1="10" x2="20.4" y2="9" stroke={tint} strokeWidth={strokeWidth - 0.2} />
      <Line x1="8.4" y1="10" x2="3.6" y2="9" stroke={tint} strokeWidth={strokeWidth - 0.2} />
      <Line x1="14.2" y1="14.2" x2="17" y2="19.2" stroke={tint} strokeWidth={strokeWidth - 0.2} />
      <Line x1="9.8" y1="14.2" x2="7" y2="19.2" stroke={tint} strokeWidth={strokeWidth - 0.2} />
    </Svg>
  );
}

/**
 * Custom crisp monochrome Badminton Shuttlecock outline icon.
 */
export function BadmintonIcon({
  color,
  size = 18,
  strokeWidth = DEFAULT_STROKE,
}: AppIconProps) {
  const tint = useTint(color);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6.5 17.5a2.5 2.5 0 0 1 0-3.5l1.5-1.5 3.5 3.5-1.5 1.5a2.5 2.5 0 0 1-3.5 0Z"
        stroke={tint}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      <Path
        d="M8 12.5 15 3.5l5.5 5.5-9 7"
        stroke={tint}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Line x1="12.5" y1="6.8" x2="17.2" y2="11.5" stroke={tint} strokeWidth={strokeWidth - 0.2} strokeLinecap="round" />
    </Svg>
  );
}

/**
 * Custom crisp monochrome Basketball outline icon.
 */
export function BasketballIcon({
  color,
  size = 18,
  strokeWidth = DEFAULT_STROKE,
}: AppIconProps) {
  const tint = useTint(color);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" stroke={tint} strokeWidth={strokeWidth} />
      <Line x1="3.2" y1="12" x2="20.8" y2="12" stroke={tint} strokeWidth={strokeWidth - 0.2} />
      <Line x1="12" y1="3.2" x2="12" y2="20.8" stroke={tint} strokeWidth={strokeWidth - 0.2} />
      <Path
        d="M5.7 5.7c3 2.8 3 9.8 0 12.6"
        stroke={tint}
        strokeWidth={strokeWidth - 0.2}
        strokeLinecap="round"
      />
      <Path
        d="M18.3 5.7c-3 2.8-3 9.8 0 12.6"
        stroke={tint}
        strokeWidth={strokeWidth - 0.2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

/**
 * Unified Sport Icon mapper so every sport across the app uses the exact same B&W icon structure.
 */
export function SportIcon({
  sport,
  size = 18,
  color,
  strokeWidth = DEFAULT_STROKE,
}: {
  sport?: string | null;
  size?: number;
  color?: string;
  strokeWidth?: number;
}) {
  const tint = useTint(color);
  const s = String(sport || '').toUpperCase();
  if (s.includes('CRICKET')) {
    return <CricketIcon size={size} color={tint} strokeWidth={strokeWidth} />;
  }
  if (s.includes('FOOTBALL') || s.includes('FUTSAL') || s.includes('SOCCER')) {
    return <FootballIcon size={size} color={tint} strokeWidth={strokeWidth} />;
  }
  if (s.includes('BADMINTON') || s.includes('TENNIS')) {
    return <BadmintonIcon size={size} color={tint} strokeWidth={strokeWidth} />;
  }
  if (s.includes('BASKETBALL')) {
    return <BasketballIcon size={size} color={tint} strokeWidth={strokeWidth} />;
  }
  if (s.includes('VOLLEYBALL')) {
    return <Volleyball size={size} color={tint} strokeWidth={strokeWidth} />;
  }
  return <Trophy size={size} color={tint} strokeWidth={strokeWidth} />;
}
