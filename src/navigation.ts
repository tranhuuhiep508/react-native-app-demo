import { useCallback, useEffect, useState } from 'react';
import { BackHandler, Platform } from 'react-native';

export type Screen = 'markets' | 'trade' | 'orders';

const web = Platform.OS === 'web' && typeof window !== 'undefined';

function browserScreen(): Screen {
  const screen = window.location.hash.slice(1);
  return screen === 'trade' || screen === 'orders' ? screen : 'markets';
}

export function useNavigation() {
  const [screen, setScreen] = useState<Screen>(() => web ? browserScreen() : 'markets');

  useEffect(() => {
    if (web) {
      const onHashChange = () => setScreen(browserScreen());
      window.addEventListener('hashchange', onHashChange);
      return () => window.removeEventListener('hashchange', onHashChange);
    }

    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (screen === 'markets') return false;
      setScreen('markets');
      return true;
    });
    return () => back.remove();
  }, [screen]);

  const navigate = useCallback((destination: Screen) => {
    if (web && browserScreen() !== destination) window.location.hash = destination;
    setScreen(destination);
  }, []);

  return { screen, navigate };
}
