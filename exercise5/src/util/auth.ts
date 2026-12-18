/*
 * Various utility functions to make API calls and deal with
 * authentication.
 */
import { jwtDecode } from 'jwt-decode';
import { redirect, type LoaderFunctionArgs } from 'react-router';
import { Ok, Err } from './result';

type AccessTokenResponse = {
  accessToken: string;
  accessExpiresInSec: number;
  refreshExpiresInSec: number;
};

type AccessPayload = {
  id: number; // user id
  sub: string; // user name
  role: string; // role: user/admin
  iat: number; // issued-at time
  exp: number; // expires at time
};

/*
 * Store an AccessTokenResponse in localStorage.
 */
export function storeAccessToken(response: AccessTokenResponse) {
  if ('accessToken' in response) {
    jwtDecode<AccessPayload>(response.accessToken);
    localStorage.setItem('access', JSON.stringify(response));
  }
}

/*
 * Renew the access token via /refresh
 */
async function renewAccessToken() {
  const res = await fetch('/api/user/refresh', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
    },
    credentials: 'include',
  });
  if (res.status == 200) {
    storeAccessToken(await res.json());
  }
}

/*
 * To make sure the server will not invalidate our refresh token
 * we ensure that only one refresh request is in progress at a time.
 */
let refreshInProgress: Promise<void> | undefined;

/*
 * Make an authenticated request to an API end point.
 */
export async function makeAuthenticatedAPIRequest({
  url,
  tryrenew = true,
  method = 'GET',
  body = undefined,
}: {
  url: string; // URL to target
  tryrenew?: boolean; // if 401 is returned, whether an attempt should be made to renew the access token
  method?: string; // HTTP method
  body?: string | undefined; // body (for POST/PUT)
}) {
  const accessToken = localStorage.getItem('access');
  const storedResponse = accessToken && JSON.parse(accessToken);
  const Authorization =
    storedResponse && `Bearer ${storedResponse.accessToken}`;
  // Create headers
  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: Authorization || '',
  };

  // Only include Content-Type if there is a body
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  // Send API request
  const res = await fetch(url, {
    method,
    headers,
    body,
  });

  // I need to read the JSON body here to clearly find out whether
  // the token expires; this means that for the caller, the JSON
  // body will have been consumed.  Calling .json() might
  // throw if the response is not JSON.
  // Q.: should I just assume that all 401 are due to expired tokens?
  try {
    const response = await res.json();
    if (
      res.status === 401 &&
      response.detail === 'missing or invalid bearer token' &&
      tryrenew
    ) {
      if (refreshInProgress === undefined) {
        refreshInProgress = renewAccessToken();
      }
      try {
        await refreshInProgress;
      } finally {
        refreshInProgress = undefined;
      }
      return makeAuthenticatedAPIRequest({
        url,
        tryrenew: false,
        method,
        body,
      });
    }

    if (res.status == 200 || res.status == 201) {
      return Ok(response);
    } else {
      return Err({
        message: `${response.title}: ${response.detail}`,
      });
    }
  } catch {
    return Err({ message: `${res.status}: ${res.statusText}` });
  }
}

/*
 * Returns true if user appears authenticated
 * TODO: check token expiration
 */
export async function isAuthenticated({
  mustbeadmin = false,
}): Promise<boolean> {
  try {
    const accessToken = localStorage.getItem('access');
    if (accessToken) {
      const storedResponse = JSON.parse(accessToken);
      const decoded = jwtDecode<AccessPayload>(storedResponse.accessToken);
      return !mustbeadmin || decoded.role === 'admin';
    }
  } catch {
    return false;
  }
  return false;
}

/*
 * Load the current loadUser
 */
export async function loadUser() {
  try {
    if ('access' in localStorage) {
      const storedResponse = JSON.parse(localStorage['access']);
      const decoded = jwtDecode<AccessPayload>(storedResponse.accessToken);
      return await makeAuthenticatedAPIRequest({
        url: `/api/user/${decoded.id}`,
      });
    }
  } catch (er) {
    return Err({ message: String(er) });
  }
  return Err({ message: 'no access token' });
}

/*
 * Submit login form.
 * Could be reused for registration form.
 */
export async function submitLoginForm(url: string, request: Request) {
  const data = await request.formData();
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(Object.fromEntries(data)),
  });
  const response = await unwrapAPIResponse(res);
  if (response.isOk) {
    storeAccessToken(response.value);
    const url = new URL(request.url);
    const returnTo = url.searchParams.get('returnTo') || '/';
    return redirect(returnTo);
  }
  return response;
}

/*
 * unwrapAPIResponse and convert to Result
 */
async function unwrapAPIResponse(res: Response) {
  try {
    const response = await res.json();
    if (res.status == 200 || res.status == 201) {
      return Ok(response);
    } else {
      return Err({ message: `${response.title}: ${response.detail}` });
    }
  } catch {
    return Err({ message: `${res.status}: ${res.statusText}` });
  }
}

/*
 * HOC loader function that wraps a loader function and returns
 * that loader's result only if the user is authenticated.
 */
export function requireAuthentication<T>(
  loader: (args: LoaderFunctionArgs) => Promise<T> | T,
  mustbeadmin = false,
) {
  return async (args: LoaderFunctionArgs) => {
    if (await isAuthenticated({ mustbeadmin })) return loader(args);

    const url = new URL(args.request.url);
    const returnTo = url.pathname + url.search + url.hash;
    return redirect(`/login?returnTo=${encodeURIComponent(returnTo)}`);
  };
}

/*
 * Send form request for /login
 */
export async function postLogin({ request }: { request: Request }) {
  return submitLoginForm('/api/user/login', request);
}
