import { useEffect, useRef, useCallback } from 'react';

// LanChat notification icon (data URI fallback)
const LANCHAT_ICON = '/favicon.ico';

export function useDesktopNotifications() {
  const permissionRef = useRef<NotificationPermission>(
    typeof Notification !== 'undefined' ? Notification.permission : 'denied'
  );

  // Request permission once on mount
  useEffect(() => {
    if (typeof Notification === 'undefined') return;
    if (Notification.permission === 'default') {
      Notification.requestPermission().then((perm) => {
        permissionRef.current = perm;
      });
    } else {
      permissionRef.current = Notification.permission;
    }
  }, []);

  const notify = useCallback(
    (title: string, body: string, tag?: string, onClick?: () => void) => {
      if (typeof Notification === 'undefined') return;
      if (Notification.permission !== 'granted') return;
      // Don't notify when the window is focused
      if (document.visibilityState === 'visible' && document.hasFocus()) return;

      try {
        const n = new Notification(title, {
          body,
          icon: LANCHAT_ICON,
          tag: tag ?? `lanchat-${Date.now()}`,
          silent: false,
        });

        n.onclick = () => {
          window.focus();
          onClick?.();
          n.close();
        };

        // Auto-close after 5s
        setTimeout(() => n.close(), 5000);
      } catch (_) {
        // Silently fail if notifications are blocked
      }
    },
    []
  );

  const notifyMessage = useCallback(
    (senderName: string, roomName: string, preview: string, onClick?: () => void) => {
      notify(
        `💬 ${senderName} in ${roomName}`,
        preview.length > 80 ? preview.slice(0, 80) + '…' : preview,
        `lanchat-msg-${senderName}`,
        onClick
      );
    },
    [notify]
  );

  const notifyCall = useCallback(
    (callerName: string, callType: 'audio' | 'video', roomName: string, onClick?: () => void) => {
      const emoji = callType === 'video' ? '📹' : '📞';
      notify(
        `${emoji} Incoming ${callType} call`,
        `${callerName} is calling you via ${roomName}`,
        `lanchat-call-${callerName}`,
        onClick
      );
    },
    [notify]
  );

  return { notifyMessage, notifyCall };
}
