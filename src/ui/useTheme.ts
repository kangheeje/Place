import { useAppState } from '../state/AppState';

export function useTheme() {
  return useAppState().theme;
}
