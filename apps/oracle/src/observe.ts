/**
 * Observation sources for the demo oracle.
 *
 * The book's worked example is a Reykjavík weather station (§2, §10.1). Open-Meteo
 * is free and needs no API key, so it is the default live source. A manual source
 * is provided for offline use and for the committed examples.
 */

import { utf8ToBytes } from "@top/core";

export interface Reading {
  datum: Uint8Array;
  summary: string;
}

const REYKJAVIK = { latitude: 64.1466, longitude: -21.9426 };

/** Fetch the current Reykjavík weather from Open-Meteo (needs network). */
export async function fetchReykjavikWeather(): Promise<Reading> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${REYKJAVIK.latitude}` +
    `&longitude=${REYKJAVIK.longitude}` +
    `&current=temperature_2m,wind_speed_10m,surface_pressure`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`open-meteo: request failed (${res.status})`);
  const j = (await res.json()) as {
    current: { time: string; temperature_2m: number; wind_speed_10m: number; surface_pressure: number };
  };
  const reading = {
    source: "open-meteo",
    station: "reykjavik",
    at: j.current.time,
    tempC: j.current.temperature_2m,
    windMs: j.current.wind_speed_10m,
    hPa: j.current.surface_pressure,
  };
  return {
    datum: utf8ToBytes(JSON.stringify(reading)),
    summary: `${reading.tempC}°C, wind ${reading.windMs} m/s, ${reading.hPa} hPa`,
  };
}

/** Wrap arbitrary text as an observation datum. */
export function textReading(text: string): Reading {
  return { datum: utf8ToBytes(text), summary: text.slice(0, 60) };
}
