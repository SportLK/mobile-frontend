import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

/** What the server accepts for a logo or banner, which it keeps inside the record as a data URL. */
export const MAX_IMAGE_LENGTH = 65_000;

const KINDS = {
  logo: { aspect: [1, 1] as [number, number], widths: [320, 256, 192, 128] },
  banner: { aspect: [16, 9] as [number, number], widths: [960, 800, 640, 480, 320] },
};
export type ImageKind = keyof typeof KINDS;

interface Source {
  uri: string;
  width?: number;
  mimeType?: string;
}

/** Makes a picture smaller, then plainer, until the server will take it. */
export async function shrinkImage({ uri, width: originalWidth, mimeType }: Source, kind: ImageKind): Promise<string> {
  // JPEG has no transparency, so a cut-out logo would end up on a black square.
  const formats: Array<[SaveFormat, number]> = [
    ...(kind === 'logo' && mimeType !== 'image/jpeg' ? [[SaveFormat.PNG, 1] as [SaveFormat, number]] : []),
    [SaveFormat.JPEG, 0.8],
    [SaveFormat.JPEG, 0.6],
    [SaveFormat.JPEG, 0.4],
  ];
  for (const width of KINDS[kind].widths) {
    const image = await ImageManipulator.manipulate(uri)
      .resize({ width: Math.min(width, originalWidth || width) })
      .renderAsync();
    for (const [format, compress] of formats) {
      const { base64 } = await image.saveAsync({ format, compress, base64: true });
      if (!base64) throw new Error('This picture could not be read. Choose another one.');
      const dataUrl = `data:image/${format};base64,${base64.replace(/^data:[^,]*,/, '')}`;
      if (dataUrl.length <= MAX_IMAGE_LENGTH) return dataUrl;
    }
  }
  throw new Error('This picture is too large. Choose another one.');
}

/** Lets the user choose a picture. Returns a data URL ready to send, or null if they cancel. */
export async function pickImage(kind: ImageKind): Promise<string | null> {
  const { granted } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!granted) throw new Error('Allow access to your photos to choose a picture.');
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: KINDS[kind].aspect,
  });
  const asset = result.canceled ? undefined : result.assets?.[0];
  return asset ? shrinkImage(asset, kind) : null;
}
