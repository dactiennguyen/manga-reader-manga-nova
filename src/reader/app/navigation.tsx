import { createBottomTabNavigator, type BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useWindowDimensions } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { DOCK_RAIL_WIDTH } from '../../ui/tokens';
import { HistoryIcon, HomeIcon, LibraryIcon, SearchIcon, SettingsIcon } from '../../ui/icons';

import { useContextDock } from '../components/ContextDock';
import { AddonDetailScreen } from '../features/addons/AddonDetailScreen';
import { AddonsScreen } from '../features/addons/AddonsScreen';
import { AddSiteScreen } from '../features/addons/AddSiteScreen';
import { SourceSettingsScreen } from '../features/addons/SourceSettingsScreen';
import { BrowserScreen } from '../features/browser/BrowserScreen';
import { HomeScreen } from '../features/home/HomeScreen';
import { QRScannerScreen } from '../features/browser/QRScannerScreen';
import { SavedPageScreen } from '../features/browser/SavedPageScreen';
import { TabsScreen } from '../features/browser/TabsScreen';
import { ViewSourceScreen } from '../features/browser/ViewSourceScreen';
import { CatalogScreen } from '../features/catalog/CatalogScreen';
import { MangaSearchScreen } from '../features/catalog/MangaSearchScreen';
import { MangaDetailScreen } from '../features/detail/MangaDetailScreen';
import { DownloadsScreen } from '../features/downloads/DownloadsScreen';
import { HistoryScreen } from '../features/history/HistoryScreen';
import { BookmarksScreen } from '../features/library/BookmarksScreen';
import { NovelReaderScreen } from '../features/novel/NovelReaderScreen';
import { NovelSettingsScreen } from '../features/novel/NovelSettingsScreen';
import { ReaderScreen } from '../features/reader/ReaderScreen';
import { ViewerSettingsScreen } from '../features/reader/ViewerSettingsScreen';
import { AboutScreen } from '../features/settings/AboutScreen';
import { AdblockSettingsScreen } from '../features/settings/AdblockSettingsScreen';
import { BackupRestoreScreen } from '../features/settings/BackupRestoreScreen';
import { ClearDataScreen } from '../features/settings/ClearDataScreen';
import { CustomizeHomepageScreen } from '../features/settings/CustomizeHomepageScreen';
import { SettingsScreen } from '../features/settings/SettingsScreen';
import { ReadingStatsScreen } from '../features/stats/ReadingStatsScreen';
import { VerifyScreen } from '../features/verify/VerifyScreen';
import { msg, t } from '../i18n';
import { useTheme } from '../theme';
import { useAppNavigation, type RootStackParamList, type TabParamList } from './routes';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

const TAB_META = {
  Home: { label: msg('Home'), icon: HomeIcon },
  Bookmarks: { label: msg('Library'), icon: LibraryIcon },
  History: { label: msg('History'), icon: HistoryIcon },
  Settings: { label: msg('Settings'), icon: SettingsIcon },
} as const;

const TAB_ORDER: (keyof TabParamList)[] = ['Home', 'Bookmarks', 'History', 'Settings'];

/** The app's four places, with the search across every source in the middle. */
function useMainDock(current: keyof TabParamList) {
  const navigation = useNavigation<BottomTabNavigationProp<TabParamList>>();
  const root = useAppNavigation();
  useContextDock({
    id: 'tabs',
    kind: 'tabs',
    center: { label: t('Search stories'), icon: SearchIcon, onPress: () => root.navigate('MangaSearch') },
    items: TAB_ORDER.map(name => ({
      key: name,
      label: t(TAB_META[name].label),
      icon: TAB_META[name].icon,
      selected: name === current,
      onPress: () => {
        if (name !== current) {
          navigation.navigate(name);
        }
      },
    })),
  });
}

function HomeTab() {
  useMainDock('Home');
  return <HomeScreen />;
}

function BookmarksTab() {
  useMainDock('Bookmarks');
  return <BookmarksScreen />;
}

function HistoryTab() {
  useMainDock('History');
  return <HistoryScreen />;
}

function SettingsTab() {
  useMainDock('Settings');
  return <SettingsScreen />;
}

const noTabBar = () => null;

function Tabs() {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const rail = width >= 600;
  const reduced = useReducedMotion();
  return (
    <Tab.Navigator
      tabBar={noTabBar}
      screenOptions={{
        headerShown: false,
        // The Dock's tabs slide the page a little in the direction of the tab, unless motion is reduced.
        animation: reduced ? 'none' : 'shift',
        // Lists run under the floating Dock and leave room below their last row (useDockList). On a tablet the
        // screens sit beside the rail.
        sceneStyle: { backgroundColor: c.bg, paddingLeft: rail ? DOCK_RAIL_WIDTH : 0 },
      }}
    >
      <Tab.Screen name="Home" component={HomeTab} />
      <Tab.Screen name="Bookmarks" component={BookmarksTab} />
      <Tab.Screen name="History" component={HistoryTab} />
      <Tab.Screen name="Settings" component={SettingsTab} />
    </Tab.Navigator>
  );
}

export function RootNavigator() {
  const { c } = useTheme();
  return (
    <Stack.Navigator
      initialRouteName="Main"
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: c.bg },
      }}
    >
      <Stack.Screen name="Main" component={Tabs} />
      <Stack.Screen name="Browser" component={BrowserScreen} />
      <Stack.Screen name="Tabs" component={TabsScreen} options={{ animation: 'fade_from_bottom' }} />
      <Stack.Screen name="Downloads" component={DownloadsScreen} />
      <Stack.Screen name="Addons" component={AddonsScreen} />
      <Stack.Screen name="AddonDetail" component={AddonDetailScreen} />
      <Stack.Screen name="AddSite" component={AddSiteScreen} />
      <Stack.Screen name="SourceSettings" component={SourceSettingsScreen} />
      <Stack.Screen name="Catalog" component={CatalogScreen} options={{ animation: 'fade' }} />
      <Stack.Screen name="MangaSearch" component={MangaSearchScreen} />
      <Stack.Screen name="MangaDetail" component={MangaDetailScreen} options={{ animation: 'fade' }} />
      <Stack.Screen name="Reader" component={ReaderScreen} options={{ animation: 'fade' }} />
      <Stack.Screen name="NovelReader" component={NovelReaderScreen} options={{ animation: 'fade' }} />
      <Stack.Screen name="ReadingStats" component={ReadingStatsScreen} />
      <Stack.Screen name="ViewerSettings" component={ViewerSettingsScreen} />
      <Stack.Screen name="NovelSettings" component={NovelSettingsScreen} />
      <Stack.Screen name="AdblockSettings" component={AdblockSettingsScreen} />
      <Stack.Screen name="CustomizeHomepage" component={CustomizeHomepageScreen} />
      <Stack.Screen name="BackupRestore" component={BackupRestoreScreen} />
      <Stack.Screen name="ClearData" component={ClearDataScreen} />
      <Stack.Screen name="About" component={AboutScreen} />
      <Stack.Screen name="ViewSource" component={ViewSourceScreen} />
      <Stack.Screen name="SavedPage" component={SavedPageScreen} />
      <Stack.Screen name="QRScanner" component={QRScannerScreen} options={{ animation: 'slide_from_bottom' }} />
      <Stack.Screen name="Verify" component={VerifyScreen} options={{ animation: 'slide_from_bottom' }} />
    </Stack.Navigator>
  );
}
