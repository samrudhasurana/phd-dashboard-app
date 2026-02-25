import { useState, useEffect } from 'react';
import { checkOnlineStatus } from '../services/github';

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function check() {
      const online = await checkOnlineStatus();
      if (!cancelled) setIsOnline(online);
    }

    check();
    const id = setInterval(check, 30000); // check every 30s

    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  return isOnline;
}
