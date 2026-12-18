import { v4 as uuidv4 } from 'uuid';

const STORAGE_KEY = 'telemed_tab_device_id';

export function getDeviceId() {
  let id = sessionStorage.getItem(STORAGE_KEY);
  if (!id) {
    id = `web-${uuidv4().slice(0, 8)}`;
    sessionStorage.setItem(STORAGE_KEY, id);
  }
  return id;
}
