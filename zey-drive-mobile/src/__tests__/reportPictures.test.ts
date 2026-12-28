/** Picture copies sit in the app cache, which a phone short of storage empties. */
import * as FileSystem from "expo-file-system/legacy";
import { existingPictures } from "@/components/report/pictureFiles";

jest.mock("expo-file-system/legacy", () => ({ getInfoAsync: jest.fn() }));

const info = FileSystem.getInfoAsync as jest.MockedFunction<typeof FileSystem.getInfoAsync>;

it("keeps only the pictures that are still there", async () => {
  info.mockImplementation(async (uri) => {
    if (uri.endsWith("broken.jpg")) throw new Error("unreadable");
    return { exists: uri.endsWith("here.jpg") } as Awaited<ReturnType<typeof FileSystem.getInfoAsync>>;
  });

  await expect(existingPictures(["a/here.jpg", "a/gone.jpg", "a/broken.jpg"])).resolves.toEqual(["a/here.jpg"]);
  await expect(existingPictures([])).resolves.toEqual([]);
});
