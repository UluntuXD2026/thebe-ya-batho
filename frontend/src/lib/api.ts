import { API_BASE_URL } from "./config";

async function request<T>(
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {},
): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data?.message ?? `Request failed (${res.status})`);
  }

  return data as T;
}

export const registerNumber = (number: string) =>
  request<{ message: string }>("/auth/register", {
    method: "POST",
    body: { number },
  });

export const loginNumber = (number: string) =>
  request<{ message: string }>("/auth/login", {
    method: "POST",
    body: { number },
  });

export const logout = (token: string) =>
  request<{ message: string }>("/auth/logout", { method: "POST", token });

export const verifyCode = (number: string, code: string) =>
  request<{
    message: string;
    token: string;
    refreshToken: string;
    firstName?: string;
  }>("/auth/verify", { method: "POST", body: { number, code } });

export const completeProfile = (
  token: string,
  firstName: string,
  lastName: string,
) =>
  request<{ message: string }>("/auth/complete-profile", {
    method: "POST",
    token,
    body: { firstName, lastName },
  });

export interface EmergencyContact {
  _id: string;
  status: "pending" | "accepted" | "rejected";
  appUser: boolean;
  toNumber?: string;
  contactName?: string;
  to?: { _id: string; firstName?: string; lastName?: string; number: string };
}

export const getEmergencyContacts = (token: string) =>
  request<EmergencyContact[]>("/contacts/emergency-contacts", { token });

export const sendContactRequest = (token: string, number: string) =>
  request<{ message: string; request?: { _id: string; appUser: boolean } }>(
    "/contacts/request",
    {
      method: "POST",
      token,
      body: { number },
    },
  );

export interface ReceivedContactRequest {
  _id: string;
  status: "pending" | "accepted" | "rejected";
  from: { _id: string; firstName?: string; lastName?: string; number: string };
}

export const getReceivedContactRequests = (token: string) =>
  request<ReceivedContactRequest[]>("/contacts/see-requests-received", {
    token,
  });

export const acceptContactRequest = (token: string, id: string) =>
  request<{ message: string }>(`/contacts/request/${id}/accept`, {
    method: "POST",
    token,
  });

export const rejectContactRequest = (token: string, id: string) =>
  request<{ message: string }>(`/contacts/request/${id}/reject`, {
    method: "POST",
    token,
  });

export const savePushToken = (token: string, pushToken: string) =>
  request<{ message: string }>("/contacts/push-token", {
    method: "POST",
    token,
    body: { pushToken },
  });

export const markNotificationsByEmergency = (
  token: string,
  emergencyId: string,
) =>
  request<{ message: string }>(
    `/notifications/mark-read-by-emergency/${emergencyId}`,
    {
      method: "POST",
      token,
    },
  );

export const markNotificationsByRequest = (token: string, requestId: string) =>
  request<{ message: string }>(
    `/notifications/mark-read-by-request/${requestId}`,
    {
      method: "POST",
      token,
    },
  );

export const setContactName = (token: string, id: string, name: string) =>
  request<{ message: string; contactName: string }>(
    `/contacts/set-contact-name/${id}`,
    {
      method: "POST",
      token,
      body: { name },
    },
  );
