/** Generic stand-in for native modules in node-environment unit tests. */
const store = new Map<string, string>();
export const init = () => {};
export const wrap = <T,>(c: T) => c;
export const captureException = () => {};
export const getItemAsync = async (k: string) => store.get(k) ?? null;
export const setItemAsync = async (k: string, v: string) => void store.set(k, v);
export const deleteItemAsync = async (k: string) => void store.delete(k);
export const getItem = getItemAsync;
export const setItem = setItemAsync;
export const removeItem = deleteItemAsync;
export const randomUUID = () => "00000000-0000-4000-8000-000000000000";
export const getRandomValues = <T,>(a: T) => a;
export const hashes: Record<string, unknown> = {};
export const sha512 = () => new Uint8Array(64);
export const verify = () => false;
export const addEventListener = () => () => {};
export const fetch = async () => ({ isConnected: true, isInternetReachable: true, type: "wifi" });
export const expoConfig = { version: "0.0.0" };
export const documentDirectory = "file:///test/";
export const cacheDirectory = "file:///test/cache/";
export const defaultDatabaseDirectory = "/test/SQLite";
export class File {}
const defaultExport = { addEventListener, fetch, expoConfig, init, wrap, captureException, getItem, setItem, removeItem, getItemAsync, setItemAsync, deleteItemAsync };
export default defaultExport;
