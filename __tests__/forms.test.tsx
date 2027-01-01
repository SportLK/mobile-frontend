import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ImageManipulator } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { TournamentFormView } from '../src/screens/organizer/OrganizerSubScreens';
import { TeamEditorModal } from '../src/screens/team_manager/TeamManagerSubScreens';
import { MAX_IMAGE_LENGTH, shrinkImage } from '../src/utils/images';
import { fakeApi } from './support/fake-api';

jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg', PNG: 'png' },
  ImageManipulator: { manipulate: jest.fn() },
}));

/** Pretends that a picture takes `size` characters for each pixel of width at full quality. */
const pictureOf = (size: number) => {
  const tried: string[] = [];
  (ImageManipulator.manipulate as jest.Mock).mockImplementation(() => ({
    resize: ({ width }: { width: number }) => ({
      renderAsync: async () => ({
        saveAsync: async ({ format, compress }: { format: string; compress: number }) => {
          tried.push(`${format} ${width} ${compress}`);
          return { base64: 'A'.repeat(Math.round(width * size * compress)) };
        },
      }),
    }),
  }));
  return tried;
};

describe('pictures are made small enough for the server', () => {
  test('a small one is sent at full size', async () => {
    const tried = pictureOf(10);
    expect(await shrinkImage({ uri: 'file://a.jpg', width: 500, mimeType: 'image/jpeg' }, 'banner')).toMatch(/^data:image\/jpeg;base64,A+$/);
    expect(tried).toEqual(['jpeg 500 0.8']);
  });
  test('a large one is made plainer, then smaller', async () => {
    const tried = pictureOf(190);
    const result = await shrinkImage({ uri: 'file://a.jpg', width: 4000 }, 'banner');
    expect(result.length).toBeLessThanOrEqual(MAX_IMAGE_LENGTH);
    expect(tried.slice(0, 4)).toEqual(['jpeg 960 0.8', 'jpeg 960 0.6', 'jpeg 960 0.4', 'jpeg 800 0.8']);
  });
  test('a logo keeps its transparency when it fits', async () => {
    pictureOf(10);
    expect(await shrinkImage({ uri: 'file://a.png', mimeType: 'image/png' }, 'logo')).toMatch(/^data:image\/png/);
  });
  test('one that never fits is refused', async () => {
    pictureOf(5000);
    await expect(shrinkImage({ uri: 'file://a.jpg' }, 'logo')).rejects.toThrow('too large');
  });
});

const existing = {
  id: 't1', tournamentName: 'Galle Cup', sportType: 'CRICKET', tournamentFormat: 'KNOCKOUT_SINGLE', startDate: '2027-03-01',
  endDate: '2027-03-02', startTime: '09:30', registrationDeadline: '2027-02-20', minParticipatingTeams: 4, maxParticipatingTeams: 8,
  registrationFee: '2500.00', prizePool: 'Trophy', description: 'Old text', rules: 'T20', city: 'Galle', venueId: null, bannerImageUrl: null,
} as any;

test('an organizer creates a tournament with a start time, and blank fields are left out', async () => {
  const api = fakeApi({ 'GET /venues': () => ({ body: [] }), 'POST /tournaments': ({ body }) => ({ body: { id: 't9', ...(body as object) } }) });
  const onSaved = jest.fn();
  await render(<TournamentFormView accessToken="a" defaultCity="Kandy" onBack={jest.fn()} onSaved={onSaved} />);
  await fireEvent.changeText(screen.getByPlaceholderText('e.g. Colombo Futsal Cup'), 'Kandy Cup');
  await fireEvent.changeText(screen.getByPlaceholderText('HH:MM'), '25:00');
  await fireEvent.press(screen.getAllByText('Create tournament').at(-1)!);
  await screen.findByText(/start time as HH:MM/);
  expect(api.to('POST /tournaments')).toHaveLength(0);

  await fireEvent.changeText(screen.getByPlaceholderText('HH:MM'), '18:30');
  await fireEvent.press(screen.getAllByText('Create tournament').at(-1)!);
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  const sent = api.to('POST /tournaments')[0].body as Record<string, unknown>;
  expect(sent).toMatchObject({ tournamentName: 'Kandy Cup', startTime: '18:30', city: 'Kandy' });
  expect(sent).not.toHaveProperty('bannerImageUrl');
  expect(sent).not.toHaveProperty('registrationDeadline');
});

test('an organizer edits a tournament and can clear a field', async () => {
  const api = fakeApi({ 'GET /venues': () => ({ body: [{ id: 'v1', venueName: 'Ground', city: 'Matara' }] }), 'PATCH /tournaments/t1': () => ({ body: existing }) });
  const onSaved = jest.fn();
  await render(<TournamentFormView tournament={existing} accessToken="a" onBack={jest.fn()} onSaved={onSaved} />);
  await fireEvent.changeText(screen.getByDisplayValue('Galle Cup'), 'Galle Trophy');
  await fireEvent.changeText(screen.getByDisplayValue('09:30'), '');
  await fireEvent.changeText(screen.getByDisplayValue('T20'), '');
  await fireEvent.press(screen.getByText('Save changes'));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(api.to('PATCH /tournaments/t1')[0].body).toMatchObject({
    tournamentName: 'Galle Trophy', startTime: null, rules: '', registrationDeadline: '2027-02-20', registrationFee: 2500, city: 'Galle', venueId: null,
  });
});

test('editing a tournament that has no city does not invent one', async () => {
  const api = fakeApi({ 'GET /venues': () => ({ body: [] }), 'PATCH /tournaments/t1': () => ({ body: existing }) });
  const onSaved = jest.fn();
  await render(<TournamentFormView tournament={{ ...existing, city: null }} accessToken="a" defaultCity="Kandy" onBack={jest.fn()} onSaved={onSaved} />);
  await fireEvent.press(screen.getByText('Save changes'));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect((api.to('PATCH /tournaments/t1')[0].body as any).city).toBe('');
});

test('a team manager creates a team with a logo', async () => {
  pictureOf(10);
  jest.spyOn(ImagePicker, 'requestMediaLibraryPermissionsAsync').mockResolvedValue({ granted: true } as any);
  jest.spyOn(ImagePicker, 'launchImageLibraryAsync').mockResolvedValue({ canceled: false, assets: [{ uri: 'file://l.jpg', width: 300, mimeType: 'image/jpeg' }] } as any);
  const api = fakeApi({ 'POST /teams': ({ body }) => ({ body: { id: 'x', ...(body as object) } }) });
  const onSaved = jest.fn();
  await render(<TeamEditorModal visible mode="create" userId="u1" accessToken="a" onClose={jest.fn()} onSaved={onSaved} />);
  await fireEvent.changeText(screen.getByPlaceholderText('e.g. Colombo Strikers'), 'Strikers');
  await fireEvent.press(screen.getByText('Choose logo'));
  await screen.findByLabelText('Chosen logo');
  await fireEvent.press(screen.getAllByText('Create team').at(-1)!);
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect((api.to('POST /teams')[0].body as any).logoUrl).toMatch(/^data:image\/jpeg;base64,A+$/);
});

test('a refused photo permission is explained', async () => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  jest.spyOn(ImagePicker, 'requestMediaLibraryPermissionsAsync').mockResolvedValue({ granted: false } as any);
  fakeApi({});
  await render(<TeamEditorModal visible mode="create" userId="u1" accessToken="a" onClose={jest.fn()} onSaved={jest.fn()} />);
  await fireEvent.press(screen.getByText('Choose logo'));
  await screen.findByText(/Allow access to your photos/);
});
