/**
 * Tactical Data Definitions
 */

export enum ThreatLevel {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL'
}

export interface DroneTarget {
  id: string;
  distance: number; // in km
  bearing: number; // in degrees
  altitude: number; // in feet
  speed: number; // in knots
  type: string;
  threatLevel: ThreatLevel;
  lastUpdated: number;
  origin?: string;
  destination?: string;
  countryCode?: string;
}

export interface RadarPoint {
  x: number;
  y: number;
  opacity: number;
  id: string;
}
