import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import axios from 'axios';
import { apiClient } from '../src/api/client';

apiClient.defaults.adapter = async (config) => {
  const headers = config.headers.toJSON();
  const response = await globalThis.fetch(axios.getUri(config), {
    method: config.method.toUpperCase(),
    headers,
    credentials: 'omit',
    signal: config.signal,
    ...(config.data !== undefined ? { body: config.data } : {}),
  });
  let data;
  if (config.responseType === 'blob') {
    data = await response.blob();
  } else {
    try {
      data = await response.clone().json();
    } catch {
      data = await response.text();
    }
  }
  const result = {
    data,
    status: response.status,
    statusText: response.statusText,
    headers: Object.fromEntries(response.headers.entries()),
    config,
  };
  if (!config.validateStatus(response.status)) {
    throw new axios.AxiosError(
      `Request failed with status code ${response.status}`,
      response.status >= 500 ? 'ERR_BAD_RESPONSE' : 'ERR_BAD_REQUEST',
      config,
      undefined,
      result,
    );
  }
  return result;
};

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});
