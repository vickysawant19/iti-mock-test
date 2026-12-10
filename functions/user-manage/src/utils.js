// Validation functions
export const validateUserId = (userId) => {
  if (!userId || typeof userId !== 'string') {
    throw new Error('Invalid userId: must be a non-empty string');
  }
  if (!/^[0-9a-zA-Z]{20}$/.test(userId)) {
    throw new Error(
      'Invalid userId format: must be 20 characters long and alphanumeric'
    );
  }
};

export const validateLabels = (labels) => {
  if (!Array.isArray(labels)) {
    throw new Error('Labels must be an array');
  }

  const invalidLabels = labels.filter(
    (label) => typeof label !== 'string' || !label.trim()
  );
  if (invalidLabels.length > 0) {
    throw new Error('All labels must be non-empty strings');
  }

  const uniqueLabels = new Set(labels);
  if (uniqueLabels.size !== labels.length) {
    throw new Error('Duplicate labels are not allowed');
  }
};

export const validateAppwriteKey = (key) => {
  if (!key || typeof key !== 'string') {
    throw new Error('Missing or invalid Appwrite API key');
  }
};

export const validateEmail = (email) => {
  if (!email || typeof email !== 'string') {
    throw new Error('Invalid email: must be a non-empty string');
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    throw new Error('Invalid email format');
  }
};

export const validatePassword = (password) => {
  if (!password || typeof password !== 'string') {
    throw new Error('Invalid password: must be a non-empty string');
  }
};

export const validateCountryCode = (countryCode) => {
  if (!countryCode || typeof countryCode !== 'string') {
    throw new Error('Invalid country code: must be a non-empty string');
  }
  const cleanCode = countryCode.replace(/^\+/, '');
  if (!/^[1-9]\d{0,2}$/.test(cleanCode)) {
    throw new Error('Invalid country code format: must be 1-3 digits');
  }
};

export const validatePhone = (phone) => {
  if (!phone || typeof phone !== 'string') {
    throw new Error('Invalid phone: must be a non-empty string');
  }
  if (!/^\d{7,15}$/.test(phone)) {
    throw new Error('Invalid phone format: must be 7-15 digits');
  }
};

export const formatPhoneNumber = (countryCode, phone) => {
  if (!countryCode || !phone) {
    return '';
  }
  const cleanCountryCode = countryCode.replace(/^\+/, '');
  const cleanPhone = phone.replace(/\D/g, '');
  return `+${cleanCountryCode}${cleanPhone}`;
};

const TRANSIENT_NETWORK_PATTERNS = [
  'timeout',
  'timed out',
  'aborted',
  'fetch failed',
  'econnreset',
  'etimedout',
  'ehostunreach',
  'enotfound',
  'socket hang up',
  'und_err',
];

export const isTransientAppwriteError = (error) => {
  if (!error) return false;
  const code = Number(error.code ?? error.status ?? error.responseStatusCode ?? 0);
  if (code === 408 || code === 429 || (code >= 500 && code < 600)) {
    return true;
  }
  const name = String(error.name || '').toLowerCase();
  if (name === 'timeouterror' || name === 'aborterror') {
    return true;
  }
  const msg = String(error.message || '').toLowerCase();
  const causeMsg = String(error.cause?.message || error.cause?.code || '').toLowerCase();
  return TRANSIENT_NETWORK_PATTERNS.some(
    (pattern) => msg.includes(pattern) || causeMsg.includes(pattern)
  );
};

export const isIdempotentRequest = (method, params) => {
  const upperMethod = String(method || '').toUpperCase();
  if (
    upperMethod === 'GET' ||
    upperMethod === 'HEAD' ||
    upperMethod === 'PUT' ||
    upperMethod === 'PATCH' ||
    upperMethod === 'DELETE'
  ) {
    return true;
  }
  // POST is safe to retry only when the caller specifies an explicit row/doc ID
  if (upperMethod === 'POST' && params && typeof params === 'object') {
    const explicitId = params.rowId || params.documentId || params.userId;
    if (explicitId && explicitId !== 'unique()') {
      return true;
    }
  }
  return false;
};

/**
 * Wrap a node-appwrite Client so every request fails fast on stalled Keep-Alive
 * sockets via AbortSignal.timeout and retries safe/idempotent requests once.
 */
export const wrapClientWithTimeoutAndRetry = (
  client,
  { timeoutMs = 5500, maxAttempts = 2, retryDelayMs = 150 } = {}
) => {
  if (!client || client.__timeoutWrapped) return client;

  if (typeof client.prepareRequest === 'function') {
    const origPrepareRequest = client.prepareRequest.bind(client);
    client.prepareRequest = (method, url, headers = {}, params = {}) => {
      const prepared = origPrepareRequest(method, url, headers, params);
      if (prepared?.options && !prepared.options.signal && typeof AbortSignal?.timeout === 'function') {
        prepared.options.signal = AbortSignal.timeout(timeoutMs);
      }
      return prepared;
    };
  }

  if (typeof client.call === 'function') {
    const origCall = client.call.bind(client);
    client.call = async (method, url, headers = {}, params = {}, responseType = 'json') => {
      const idempotent = isIdempotentRequest(method, params);
      const attempts = idempotent ? Math.max(1, maxAttempts) : 1;
      let lastError;

      for (let attempt = 1; attempt <= attempts; attempt++) {
        let timer;
        try {
          const callPromise = origCall(method, url, headers, params, responseType);
          const timeoutPromise = new Promise((_, reject) => {
            timer = setTimeout(() => {
              const err = new Error(`Appwrite API request timed out after ${timeoutMs}ms`);
              err.name = 'TimeoutError';
              err.code = 408;
              reject(err);
            }, timeoutMs + 250);
          });
          return await Promise.race([callPromise, timeoutPromise]);
        } catch (err) {
          lastError = err;
          if (attempt >= attempts || !isTransientAppwriteError(err)) {
            throw err;
          }
          if (retryDelayMs > 0) {
            await new Promise((r) => setTimeout(r, retryDelayMs));
          }
        } finally {
          if (timer) clearTimeout(timer);
        }
      }

      throw lastError;
    };
  }

  client.__timeoutWrapped = true;
  return client;
};
