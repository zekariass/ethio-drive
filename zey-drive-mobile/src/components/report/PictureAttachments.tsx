import { useState } from "react";
import { Image, Pressable, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { ImagePlus, X } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Button, Icon, Text } from "@/components/ui";

export const MAX_PICTURES = 3;
const MAX_EDGE = 2000;

/** A smaller JPEG copy: quick to send on mobile data, and without the camera's notes (location among them). */
async function shrink(asset: ImagePicker.ImagePickerAsset): Promise<string> {
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > MAX_EDGE) {
    context.resize(asset.width >= asset.height ? { width: MAX_EDGE } : { height: MAX_EDGE });
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
  return saved.uri;
}

/**
 * Pictures to go with a problem report, chosen with the system's photo picker (no permission needed on
 * Android: the app sees only what the person picks).
 */
export function PictureAttachments({ uris, onChange }: { uris: string[]; onChange: (uris: string[]) => void }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [rejected, setRejected] = useState(false);
  const room = MAX_PICTURES - uris.length;

  const add = async () => {
    setRejected(false);
    setBusy(true);
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: room > 1,
        selectionLimit: room,
      });
      if (picked.canceled) return;
      const added: string[] = [];
      for (const asset of picked.assets.slice(0, room)) added.push(await shrink(asset));
      onChange([...uris, ...added]);
    } catch {
      setRejected(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <Text variant="label" className="mb-1.5">
        {t("report.picturesLabel")}
      </Text>
      {uris.length > 0 ? (
        <View className="mb-3 flex-row flex-wrap gap-3">
          {uris.map((uri, index) => (
            <View key={uri}>
              <Image source={{ uri }} className="h-20 w-20 rounded-xl" resizeMode="cover" />
              <Pressable
                onPress={() => onChange(uris.filter((_, at) => at !== index))}
                accessibilityRole="button"
                accessibilityLabel={t("report.removePicture")}
                hitSlop={10}
                className="absolute -right-2 -top-2 h-7 w-7 items-center justify-center rounded-full border border-line bg-surface dark:border-line-dark dark:bg-surface-dark"
              >
                <Icon icon={X} size={15} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
      {room > 0 ? (
        <Button title={t("report.addPicture")} icon={ImagePlus} variant="secondary" loading={busy} onPress={add} />
      ) : null}
      <Text variant="caption" tone={rejected ? "danger" : "subtle"} className="mt-1">
        {rejected ? t("report.pictureRejected") : t("report.picturesHint")}
      </Text>
    </View>
  );
}
