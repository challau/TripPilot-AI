import { useTripState } from '../context/tripState.js';
import { tripService } from '../services/tripService.js';
import { useRemote } from './useRemote.js';

const empty = async () => [];
export function useTrips(enabled = true) {
  const { revision } = useTripState();
  return useRemote(enabled ? revision : 'guest', enabled ? tripService.list : empty);
}
