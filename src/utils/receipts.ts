import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';

const MAX_RECEIPT_BYTES = 3.5 * 1024 * 1024;

/**
 * Lets the user choose a receipt and returns its content as a data URL, which
 * is what the server stores. A file path would only exist on this phone.
 */
export async function pickReceiptDocument(
  type: string | string[],
): Promise<{ dataUrl: string; name: string } | null> {
  const result = await DocumentPicker.getDocumentAsync({ type, copyToCacheDirectory: true, multiple: false });
  const asset = result.canceled ? undefined : result.assets?.[0];
  if (!asset) return null;
  if (asset.size && asset.size > MAX_RECEIPT_BYTES) {
    throw new Error('Please choose a PDF or image file smaller than 3.5 MB.');
  }

  const isPdf = asset.mimeType === 'application/pdf' || Boolean(asset.name?.toLowerCase().endsWith('.pdf'));
  const mime = asset.mimeType || (isPdf ? 'application/pdf' : 'image/jpeg');
  const name = asset.name || (isPdf ? 'bank-slip.pdf' : 'bank-slip.jpg');
  if (asset.uri.startsWith('data:')) return { dataUrl: asset.uri, name };
  const content = asset.base64 ?? (await new File(asset.uri).base64());
  return { dataUrl: content.startsWith('data:') ? content : `data:${mime};base64,${content}`, name };
}
