import { useBuildStore } from '../state/buildStore';

/**
 * The one place a build starts. The toolbar button, the Execute menu and the
 * Ctrl+B shortcut all call this so they can never disagree.
 */
export function startCompile(): void {
  const build = useBuildStore.getState();
  build.setDrawerOpen(true);
  void build.compile();
}
