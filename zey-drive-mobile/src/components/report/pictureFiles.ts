import * as FileSystem from "expo-file-system/legacy";

/** Those of the picture copies that are still on the phone. */
export async function existingPictures(uris: string[]): Promise<string[]> {
  const found = await Promise.all(uris.map((uri) => FileSystem.getInfoAsync(uri).then((info) => info.exists, () => false)));
  return uris.filter((_, i) => found[i]);
}
