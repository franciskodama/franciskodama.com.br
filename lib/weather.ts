import 'server-only';
import { cacheLife } from 'next/cache';
import type { WeatherNow } from './dashboard-shared';

// Current weather from Open-Meteo (free, no API key).
const OTTAWA = { latitude: 45.4215, longitude: -75.6972 };

const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

// WMO weather codes: https://open-meteo.com/en/docs
function describe(code: number): Pick<WeatherNow, 'condition' | 'summary'> {
  if (code === 0) return { condition: 'clear', summary: 'Clear' };
  if (code <= 2) return { condition: 'partly', summary: 'Partly cloudy' };
  if (code === 3) return { condition: 'cloudy', summary: 'Cloudy' };
  if (code === 45 || code === 48) return { condition: 'fog', summary: 'Fog' };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { condition: 'snow', summary: 'Snow' };
  if (code >= 95) return { condition: 'storm', summary: 'Thunderstorm' };
  if (code >= 51 && code <= 57) return { condition: 'rain', summary: 'Drizzle' };
  if (code >= 61) return { condition: 'rain', summary: 'Rain' };
  return { condition: 'cloudy', summary: 'Cloudy' };
}

export async function getWeather(): Promise<WeatherNow | null> {
  'use cache';
  cacheLife('default'); // refresh about every 15 minutes
  try {
    const params = new URLSearchParams({
      latitude: String(OTTAWA.latitude),
      longitude: String(OTTAWA.longitude),
      current: 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m',
      wind_speed_unit: 'kmh',
      timezone: 'America/Toronto',
    });
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
    if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
    const { current: c } = (await res.json()) as {
      current: {
        temperature_2m: number;
        apparent_temperature: number;
        weather_code: number;
        wind_speed_10m: number;
        wind_direction_10m: number;
      };
    };
    return {
      ...describe(c.weather_code),
      tempC: Math.round(c.temperature_2m),
      feelsLikeC: Math.round(c.apparent_temperature),
      windKmh: Math.round(c.wind_speed_10m),
      windDir: DIRS[Math.round(c.wind_direction_10m / 45) % 8],
    };
  } catch (err) {
    console.error('[weather]', err instanceof Error ? err.message : err);
    return null;
  }
}
