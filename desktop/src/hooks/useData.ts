import {useCallback, useEffect, useState} from 'react';
import type {Data} from '../../shared/types';

export function useData() {
  const [data, setData] = useState<Data | null>(null);

  const reload = useCallback(() => {
    window.spectrum.data.all().then(setData);
  }, []);

  useEffect(() => {
    reload();
    return window.spectrum.on('data:changed', reload);
  }, [reload]);

  const save = useCallback(<K extends keyof Data>(key: K, value: Data[K]) => {
    setData(d => (d ? {...d, [key]: value} : d));
    return window.spectrum.data.set(key, value);
  }, []);

  return {data, save, reload};
}
