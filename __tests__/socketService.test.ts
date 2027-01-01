import { io } from 'socket.io-client';
import { socketService } from '../src/services/socketService';

/** A socket whose events the test fires itself. */
function fakeSocket() {
  const listeners = new Map<string, Set<(payload?: any) => void>>();
  return {
    connected: false,
    active: true,
    connect: jest.fn(() => { socket.active = true; }),
    disconnect: jest.fn(() => { socket.active = false; }),
    emit: jest.fn(),
    on(event: string, listener: (payload?: any) => void) {
      listeners.set(event, (listeners.get(event) ?? new Set()).add(listener));
    },
    off(event: string, listener: (payload?: any) => void) {
      listeners.get(event)?.delete(listener);
    },
    fire(event: string, payload?: unknown) {
      if (event === 'connect') this.connected = true;
      if (event === 'disconnect') this.connected = false;
      [...(listeners.get(event) ?? [])].forEach((listener) => listener(payload));
    },
  };
}

const socket = fakeSocket();
(io as jest.Mock).mockReturnValue(socket);
beforeEach(() => {
  socket.emit.mockClear();
  socket.connected = false;
});

test('uses the server origin and never gives up reconnecting', () => {
  socketService.onScoreUpdated(jest.fn())();
  const [url, options] = (io as jest.Mock).mock.calls[0];
  expect(url).toBe('https://api.test');
  expect(options.reconnectionAttempts).toBeUndefined();
});

test('closing one screen leaves the listeners of the others', () => {
  const home = jest.fn();
  const detail = jest.fn();
  const stopHome = socketService.onScoreUpdated(home);
  const stopDetail = socketService.onScoreUpdated(detail);
  stopDetail();
  socket.fire('scoreUpdated', { matchId: '1' });
  expect(home).toHaveBeenCalledTimes(1);
  expect(detail).not.toHaveBeenCalled();
  stopHome();
});

test('joins a match once per connection, again after reconnecting, and leaves it once', () => {
  const onData = jest.fn();
  const stopFirst = socketService.followMatch('m1', onData);
  const stopSecond = socketService.followMatch('m1', jest.fn());
  expect(socket.emit).not.toHaveBeenCalled();

  socket.fire('connect');
  expect(socket.emit.mock.calls).toEqual([['joinMatch', { matchId: 'm1' }]]);
  socket.fire('disconnect');
  socket.fire('connect');
  expect(socket.emit).toHaveBeenCalledTimes(2);

  socket.fire('matchData', { id: 'other' });
  socket.fire('matchData', { id: 'm1' });
  expect(onData.mock.calls).toEqual([[{ id: 'm1' }]]);

  stopFirst();
  expect(socket.emit).toHaveBeenCalledTimes(2);
  stopSecond();
  expect(socket.emit).toHaveBeenLastCalledWith('leaveMatch', { matchId: 'm1' });
});

describe('the connection', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  test('closes when no screen listens any more, and opens again for the next one', () => {
    const stop = socketService.onScoreUpdated(jest.fn());
    socket.disconnect.mockClear();
    stop();
    const stopNext = socketService.onScoreUpdated(jest.fn());
    jest.advanceTimersByTime(5000);
    expect(socket.disconnect).not.toHaveBeenCalled();

    stopNext();
    jest.advanceTimersByTime(5000);
    expect(socket.disconnect).toHaveBeenCalledTimes(1);

    socket.connect.mockClear();
    socketService.onScoreUpdated(jest.fn())();
    expect(socket.connect).toHaveBeenCalledTimes(1);
  });

  test('asks for the match again every 20 seconds while it is open', () => {
    const stop = socketService.followMatch('m2', jest.fn());
    socket.fire('connect');
    jest.advanceTimersByTime(40000);
    expect(socket.emit.mock.calls.filter(([event]) => event === 'joinMatch')).toHaveLength(3);
    socket.fire('disconnect');
    jest.advanceTimersByTime(40000);
    expect(socket.emit.mock.calls.filter(([event]) => event === 'joinMatch')).toHaveLength(3);
    stop();
  });
});
