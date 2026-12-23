import { useState, useEffect, useCallback, useRef } from 'react';
import type { EEGDevice, ConnectionStatus, DeviceType } from '../../core/types';
import { createDevice } from '../../core/DeviceManager';
import { Subscription } from 'rxjs';

interface UseDeviceReturn {
  device: EEGDevice | null;
  status: ConnectionStatus;
  focus: number;
  calm: number;
  connect: (type: DeviceType, deviceId?: string, credentials?: Record<string, unknown>) => Promise<void>;
  disconnect: () => Promise<void>;
  error: string | null;
}

export function useDevice(): UseDeviceReturn {
  const [device, setDevice] = useState<EEGDevice | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const [focus, setFocus] = useState(0);
  const [calm, setCalm] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const subscriptions = useRef<Subscription | null>(null);

  // Each effect owns only the streams for its committed device.
  useEffect(() => {
    if (!device) return;

    const active = new Subscription();
    subscriptions.current = active;

    try {
      active.add(device.status().subscribe(setStatus));
      active.add(device.focus().subscribe(setFocus));
      active.add(device.calm().subscribe(setCalm));
    } catch (err) {
      active.unsubscribe();
      setError(err instanceof Error ? err.message : 'Connection failed');
      setStatus('error');
    }

    return () => {
      active.unsubscribe();
      if (subscriptions.current === active) {
        subscriptions.current = null;
      }
    };
  }, [device]);

  const connect = useCallback(
    async (type: DeviceType, deviceId?: string, credentials?: Record<string, unknown>) => {
      try {
        setError(null);
        setStatus('connecting');
        const dev = createDevice(type, deviceId);
        await dev.connect(credentials);
        setDevice(dev);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Connection failed');
        setStatus('error');
      }
    },
    []
  );

  const disconnect = useCallback(async () => {
    subscriptions.current?.unsubscribe();
    subscriptions.current = null;
    if (device) {
      await device.disconnect();
    }
    setDevice(null);
    setFocus(0);
    setCalm(0);
    setStatus('disconnected');
    setError(null);
  }, [device]);

  return { device, status, focus, calm, connect, disconnect, error };
}
