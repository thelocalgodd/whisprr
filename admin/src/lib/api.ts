import http from "./http";

export type Role = "user" | "counselor" | "admin";

export interface User {
  _id: string;
  username: string;
  role: Role;
  profile?: { displayName?: string; bio?: string };
  counselorInfo?: { isVerified?: boolean };
  isBanned: boolean;
  banReason?: string;
  createdAt: string;
}

export interface UserDetails {
  user: User;
  activity: {
    recentSessions: { _id: string }[];
    recentMessages: { _id: string; createdAt: string }[];
    memberGroups: { _id: string; name: string }[];
  };
}

export interface CounselorApplication {
  _id: string;
  username: string;
  profile?: { displayName?: string; languages?: string[] };
  counselorInfo: {
    specializations: string[];
    certifications: { _id: string; name?: string; issuer?: string }[];
    verificationDocuments: string[];
  };
  updatedAt: string;
}

export interface FlaggedMessage {
  _id: string;
  sender: { username: string } | null;
  recipient?: { username: string } | null;
  group?: { name: string } | null;
  content: { text?: string };
  reports: {
    _id: string;
    reason?: string;
    description?: string;
    status: string;
  }[];
  moderation: { flagReason?: string; action: string };
  crisis: { detected: boolean; severity: string };
  isDeleted: boolean;
  createdAt: string;
}

export type ModerationAction = "approve" | "warn" | "hide" | "delete";

export interface Analytics {
  overview: {
    totalUsers: number;
    totalCounselors: number;
    verifiedCounselors: number;
    totalGroups: number;
    totalMessages: number;
    totalSessions: number;
    activeUsersToday: number;
    newUsersThisWeek: number;
    messagesThisWeek: number;
    sessionsThisWeek: number;
  };
  moderation: {
    pendingVerifications: number;
    flaggedMessages: number;
    crisisAlerts: number;
    reportedContent: number;
  };
  charts: {
    userGrowth: { _id: string; count: number }[];
    messageVolume: { _id: string; count: number }[];
  };
  topGroups: {
    _id: string;
    name: string;
    statistics: { totalMembers: number };
  }[];
}

export interface SystemHealth {
  status: string;
  metrics: {
    sessionsActive: number;
    database: { connected: boolean; responseTime: number };
    server: { uptime: number };
  };
}

export interface Notification {
  _id: string;
  type: string;
  title: string;
  message: string;
  priority: "low" | "normal" | "high" | "urgent";
  status: { read: boolean };
  createdAt: string;
}

export const authApi = {
  async login(username: string, password: string) {
    const { data } = await http.post<{
      data: { user: { role: Role }; token: string };
    }>("/auth/login", { username, password });
    if (data.data.user.role !== "admin") {
      throw new Error("This account is not an administrator account.");
    }
    return data.data.token;
  },
};

export const dashboardApi = {
  async getAnalytics() {
    return (await http.get<Analytics>("/admin/dashboard")).data;
  },
  async getSystemHealth() {
    return (await http.get<SystemHealth>("/admin/system-health")).data;
  },
};

export const userApi = {
  async getUsers() {
    const { data } = await http.get<{ users: User[] }>("/admin/users", {
      params: { limit: 100 },
    });
    return data.users;
  },
  async getUser(id: string) {
    return (await http.get<UserDetails>(`/admin/users/${id}`)).data;
  },
  async ban(id: string, reason: string) {
    await http.post(`/admin/users/${id}/ban`, { reason, permanent: true });
  },
  async unban(id: string) {
    await http.post(`/admin/users/${id}/unban`);
  },
};

export const moderationApi = {
  async getFlagged() {
    const { data } = await http.get<{ messages: FlaggedMessage[] }>(
      "/moderation/flagged",
      { params: { limit: 50 } }
    );
    return data.messages;
  },
  async moderate(id: string, action: ModerationAction) {
    await http.post(`/moderation/messages/${id}`, { action });
  },
};

export const counselorApi = {
  async getPending() {
    const { data } = await http.get<{ counselors: CounselorApplication[] }>(
      "/counselors/pending-verifications",
      { params: { limit: 100 } }
    );
    return data.counselors;
  },
  async approve(id: string) {
    await http.post(`/counselors/${id}/approve`);
  },
  async reject(id: string, reason: string) {
    await http.post(`/counselors/${id}/reject`, { reason });
  },
  async getDocument(id: string, index: number) {
    const { data } = await http.get<Blob>(
      `/counselors/${id}/documents/${index}`,
      { responseType: "blob" }
    );
    return data;
  },
};

export const notificationApi = {
  async getLatest() {
    const { data } = await http.get<{
      data: { notifications: Notification[]; unreadCount: number };
    }>("/notifications", { params: { limit: 10 } });
    return data.data;
  },
  async markAsRead(id: string) {
    await http.patch(`/notifications/${id}/read`);
  },
  async markAllAsRead() {
    await http.patch("/notifications/read-all");
  },
};
