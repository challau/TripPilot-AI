import { createContext, useContext } from 'react';

export const TripContext = createContext(null);
export const useTripState = () => useContext(TripContext);
