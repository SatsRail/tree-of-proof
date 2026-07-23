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

/**
 * Fetch the current Reykjavík weather from Open-Meteo (needs network).
 *
 * `wind_speed_unit=ms` is explicit: Open-Meteo defaults to km/h, and the first
 * anchored day (2026-07-22) was committed with a km/h value under a `windMs`
 * field name before this was caught. That datum is immutable — the chain
 * preserves exactly what was signed, mistakes included — so the fix applies
 * from the second anchor forward. Weight is not meaning (§9, Seam V).
 */
export async function fetchReykjavikWeather(): Promise<Reading> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${REYKJAVIK.latitude}` +
    `&longitude=${REYKJAVIK.longitude}` +
    `&current=temperature_2m,wind_speed_10m,surface_pressure&wind_speed_unit=ms`;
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

/**
 * Fetch the current Reykjavík weather from MET Norway (§10.4: "the same
 * category, different source, different key, same anchor schedule"). Different
 * institution, different infrastructure, different failure modes — so
 * convergence and divergence between oracle-a and oracle-b become locatable.
 */
export async function fetchReykjavikWeatherMetNo(): Promise<Reading> {
  const url =
    `https://api.met.no/weatherapi/locationforecast/2.0/compact` +
    `?lat=${REYKJAVIK.latitude}&lon=${REYKJAVIK.longitude}`;
  const res = await fetch(url, {
    // met.no requires an identifying User-Agent.
    headers: { "User-Agent": "tree-of-proof-oracle/0.1 github.com/SatsRail/tree-of-proof" },
  });
  if (!res.ok) throw new Error(`met.no: request failed (${res.status})`);
  const j = (await res.json()) as {
    properties: {
      timeseries: {
        time: string;
        data: {
          instant: {
            details: { air_temperature: number; wind_speed: number; air_pressure_at_sea_level: number };
          };
        };
      }[];
    };
  };
  const now = j.properties.timeseries[0];
  if (!now) throw new Error("met.no: empty timeseries");
  const d = now.data.instant.details;
  const reading = {
    source: "met-no",
    station: "reykjavik",
    at: now.time,
    tempC: d.air_temperature,
    windMs: d.wind_speed,
    hPa: d.air_pressure_at_sea_level,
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
