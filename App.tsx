// Both apps draw with Uniwind classes from the Studio style (src/ui), so the stylesheet loads here, before either.
import './global.css';

import type { ComponentType } from 'react';

import { useAppMode } from './src/mode/appMode';

/**
 * Two apps share this APK and never import each other: Manganova (src/app) and the extension reader
 * (src/reader). Each one is required only when chosen, so the other's modules and boot work never run.
 */
export default function App() {
  const mode = useAppMode();
  const Root: ComponentType =
    mode === 'reader' ? require('./src/reader/app/AppRoot').AppRoot : require('./src/app/AppRoot').AppRoot;
  return <Root key={mode} />;
}
