import { useState } from 'react';
import { TripContext } from './tripState.js';

export default function TripProvider({ children }) {
  const [revision, setRevision] = useState(0);
  const refreshTrips = () => setRevision((current) => current + 1);
  return <TripContext.Provider value={{ revision, refreshTrips }}>{children}</TripContext.Provider>;
}
