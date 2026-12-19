import { getSettings } from '../models/Settings.js';
import { storeUpdated } from '../events.js';
import { cleanSettings } from '../utils/validation.js';

export { getSettings };

export async function updateSettings(body) {
  const data = cleanSettings(body);
  const settings = await getSettings();
  // Fields the form leaves out (tagline, Friday/weekend hours) keep their values
  for (const [key, value] of Object.entries(data)) {
    if (key === 'openingHours') {
      for (const [day, hours] of Object.entries(value)) if (hours !== undefined) settings.openingHours[day] = hours;
    } else if (value !== undefined) {
      settings[key] = value;
    }
  }
  await settings.save();
  storeUpdated('settings');
  return settings;
}
