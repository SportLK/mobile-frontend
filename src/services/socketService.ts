import { AppState } from 'react-native';
import { io, Socket } from 'socket.io-client';
import { getWsBaseUrl } from '../config';
import { Match, MatchScorecard } from '../types/match.types';

export interface ScoreUpdatedEvent {
  matchId: string;
  score: MatchScorecard;
  timestamp: string;
}

export interface StatusChangedEvent {
  matchId: string;
  match: Match;
  timestamp: string;
}

/** Moving between screens does not close the connection. */
const CLOSE_AFTER_MS = 3000;
/** The server may run as several instances, and an update only reaches the phones on its own one. */
const REFRESH_MS = 20000;

/**
 * One connection shared by every screen, open only while a screen listens and
 * the app is in front. Socket.IO reconnects on its own.
 * Each `on…` method returns a function that removes only its own listener, so
 * a screen that closes never silences the ones still open.
 */
class SocketService {
  private socket: Socket | null = null;
  private joined = new Map<string, number>();
  private listeners = 0;
  private inFront = true;
  private closing: ReturnType<typeof setTimeout> | undefined;

  private connect(): Socket {
    if (!this.socket) {
      const socket = io(getWsBaseUrl(), {
        transports: ['websocket'],
        reconnectionDelay: 1000,
        reconnectionDelayMax: 15000,
      });
      // Runs for the first connection and after every reconnection. The server
      // answers with `matchData`, which brings a screen up to date again.
      const refreshMatches = () => {
        for (const matchId of this.joined.keys()) socket.emit('joinMatch', { matchId });
      };
      let timer: ReturnType<typeof setInterval> | undefined;
      socket.on('connect', () => {
        refreshMatches();
        clearInterval(timer);
        timer = setInterval(refreshMatches, REFRESH_MS);
      });
      socket.on('disconnect', () => clearInterval(timer));
      AppState.addEventListener('change', (state) => {
        this.inFront = state !== 'background';
        this.openOrClose();
      });
      this.socket = socket;
    }
    return this.socket;
  }

  private openOrClose() {
    clearTimeout(this.closing);
    if (this.listeners > 0 && this.inFront) {
      if (!this.socket?.active) this.socket?.connect();
    } else {
      this.closing = setTimeout(() => this.socket?.disconnect(), this.inFront ? CLOSE_AFTER_MS : 0);
    }
  }

  /** Counts one screen as listening until the returned function is called. */
  private use(): () => void {
    this.listeners += 1;
    this.openOrClose();
    return () => {
      this.listeners -= 1;
      this.openOrClose();
    };
  }

  private listen<T>(event: string, callback: (payload: T) => void): () => void {
    const socket = this.connect();
    socket.on(event, callback as (payload: unknown) => void);
    const release = this.use();
    return () => {
      release();
      socket.off(event, callback as (payload: unknown) => void);
    };
  }

  /** Follows one match and receives its full state now and after each reconnection. */
  followMatch(matchId: string, onMatchData: (match: Match) => void): () => void {
    const stopListening = this.listen<Match>('matchData', (match) => {
      if (match && String(match.id) === String(matchId)) onMatchData(match);
    });
    const socket = this.connect();
    this.joined.set(matchId, (this.joined.get(matchId) ?? 0) + 1);
    if (socket.connected) socket.emit('joinMatch', { matchId });

    return () => {
      stopListening();
      const others = (this.joined.get(matchId) ?? 1) - 1;
      if (others > 0) {
        this.joined.set(matchId, others);
        return;
      }
      this.joined.delete(matchId);
      if (socket.connected) socket.emit('leaveMatch', { matchId });
    };
  }

  onScoreUpdated(callback: (payload: ScoreUpdatedEvent) => void) {
    return this.listen('scoreUpdated', callback);
  }

  onStatusChanged(callback: (payload: StatusChangedEvent) => void) {
    return this.listen('matchStatusChanged', callback);
  }

  /** Reports the connection state now and whenever it changes. */
  onConnectionChange(callback: (connected: boolean) => void): () => void {
    const socket = this.connect();
    const up = () => callback(true);
    const down = () => callback(false);
    socket.on('connect', up);
    socket.on('disconnect', down);
    callback(socket.connected);
    const release = this.use();
    return () => {
      release();
      socket.off('connect', up);
      socket.off('disconnect', down);
    };
  }
}

export const socketService = new SocketService();
