/**
 * @deprecated The Home stack was replaced by RootStack + MainTabs (M-1).
 * These re-exports keep older screen imports compiling; new code should import
 * from `@/navigation/types`.
 */
export type {
  RootStackParamList as HomeStackParamList,
  CategoriesParams,
  PracticeHistoryParams,
  MockTestScreenParams,
  MockTestResultsParams,
} from "./types";
