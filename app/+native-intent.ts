/** The share menu opens SN at sn://expo-sharing, which isn't a screen: show Chat, where the file is attached. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  return path.includes('expo-sharing') ? '/' : path;
}
