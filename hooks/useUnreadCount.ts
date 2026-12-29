import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';

/** Unread notifications, refreshed whenever the screen regains focus. */
export function useUnreadCount(): number {
  const { user } = useAuth();
  const [count, setCount] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (!user?.id) return;
      (async () => {
        try {
          const { count: unread } = await supabase
            .from('notifications')
            .select('id', { count: 'exact', head: true })
            .eq('recipient_id', user.id)
            .eq('is_read', false);
          setCount(unread ?? 0);
        } catch (e) {
          console.warn('[useUnreadCount] threw:', e);
          setCount(0);
        }
      })();
    }, [user?.id]),
  );

  return count;
}
