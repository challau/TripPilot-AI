import { useTripState } from '../context/tripState.js';
import { tripService } from '../services/tripService.js';
import { useRemote } from './useRemote.js';

export function useTrips() {
  const { revision } = useTripState();
  return useRemote(revision, tripService.list);
}
