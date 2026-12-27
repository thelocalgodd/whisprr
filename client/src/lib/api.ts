import api from "@/utils/axios";

export type Role = "user" | "counselor" | "admin";

export interface UserProfile {
  displayName?: string;
  bio?: string;
  avatar?: string;
}

export interface CounselorInfo {
  isVerified: boolean;
  verificationStatus?: "pending" | "approved" | "rejected" | "not_submitted";
  specializations?: string[];
  certifications?: { _id: string; name?: string; issuer?: string }[];
  availabilityStatus?: boolean;
  rating?: number;
  totalSessions?: number;
}

export interface User {
  _id: string;
  username: string;
  role: Role;
  profile?: UserProfile;
  counselorInfo?: CounselorInfo;
  createdAt?: string;
}

/** The server adds this to a reply when it finds a crisis phrase. */
export interface CrisisResponse {
  severity: string;
  alertedAdmins: number;
  resources: {
    immediate: { emergency: string; mentalHealth: string };
  };
}

export interface Message {
  _id: string;
  sender: User | null;
  recipient?: User | null;
  conversationId: string;
  content: { text?: string };
  createdAt: string;
}

export interface Conversation {
  _id: string;
  type: "private" | "group";
  name?: string;
  participants: User[];
  lastMessage: Message | null;
}

export interface Group {
  _id: string;
  name: string;
  description: string;
  category: string;
  type: "public" | "private" | "support-circle";
  tags: string[];
  rules: { _id: string; rule?: string }[];
  settings: {
    requiresApproval: boolean;
    postingPermissions: "all" | "counselors-only" | "moderators-only";
  };
  statistics: { totalMembers: number };
}

export interface Resource {
  _id: string;
  title: string;
  description: string;
  type: string;
  category: string;
  content?: {
    text?: string;
    externalUrl?: string;
    fileUrl?: string;
    fileName?: string;
  };
  metadata: { views: number };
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

export type ReportReason =
  | "harassment"
  | "hate_speech"
  | "inappropriate_content"
  | "spam"
  | "self_harm"
  | "threatening_behavior"
  | "other";

export interface Session {
  user: User;
  token: string;
}

export interface SentMessage {
  message: Message;
  crisis: CrisisResponse | null;
}

export interface ChatbotTurn {
  role: "user" | "assistant";
  content: string;
}

export const authApi = {
  async login(username: string, password: string) {
    const { data } = await api.post<{ data: Session }>("/auth/login", {
      username,
      password,
    });
    return data.data;
  },
  async register(username: string, password: string, role: Role) {
    const { data } = await api.post<{ data: Session }>("/auth/register", {
      username,
      password,
      role,
    });
    return data.data;
  },
  async getProfile() {
    const { data } = await api.get<{ data: User }>("/auth/profile");
    return data.data;
  },
  async updateProfile(profile: Pick<UserProfile, "displayName" | "bio">) {
    const { data } = await api.put<{
      data: User;
      crisis: CrisisResponse | null;
    }>("/auth/profile", { profile });
    return { user: data.data, crisis: data.crisis };
  },
  /** The server ends all sessions and returns a new one. */
  async changePassword(currentPassword: string, newPassword: string) {
    const { data } = await api.post<{ data: Session }>(
      "/auth/change-password",
      { currentPassword, newPassword }
    );
    return data.data;
  },
};

export const messageApi = {
  async getConversations() {
    const { data } = await api.get<{ conversations: Conversation[] }>(
      "/messages/conversations"
    );
    return data.conversations;
  },
  async getMessages(conversationId: string) {
    const { data } = await api.get<{ messages: Message[] }>(
      `/messages/${conversationId}`
    );
    return data.messages;
  },
  async send(recipient: string, text: string): Promise<SentMessage> {
    const { data } = await api.post<{
      data: Message;
      crisis: CrisisResponse | null;
    }>("/messages", { recipient, content: { text } });
    return { message: data.data, crisis: data.crisis };
  },
};

export const groupApi = {
  async getGroups() {
    const { data } = await api.get<{ groups: Group[] }>("/groups", {
      params: { limit: 100 },
    });
    return data.groups;
  },
  async getMyGroups() {
    const { data } = await api.get<{ groups: Group[] }>("/groups/my-groups", {
      params: { limit: 100 },
    });
    return data.groups;
  },
  async canPost(groupId: string) {
    const { data } = await api.get<{ membership: { canPost: boolean } }>(
      `/groups/${groupId}`
    );
    return data.membership.canPost;
  },
  async join(groupId: string) {
    await api.post(`/groups/${groupId}/join`);
  },
  async leave(groupId: string) {
    await api.post(`/groups/${groupId}/leave`);
  },
  async getMessages(groupId: string) {
    const { data } = await api.get<{ data: { messages: Message[] } }>(
      `/groups/${groupId}/messages`
    );
    return data.data.messages;
  },
  async send(groupId: string, text: string): Promise<SentMessage> {
    const { data } = await api.post<{
      data: Message;
      crisis: CrisisResponse | null;
    }>(`/groups/${groupId}/messages`, { content: { text } });
    return { message: data.data, crisis: data.crisis };
  },
};

export const counselorApi = {
  async getVerified() {
    const { data } = await api.get<{ counselors: User[] }>("/counselors", {
      params: { verified: true, limit: 50 },
    });
    return data.counselors;
  },
  async getStats() {
    const { data } = await api.get<{
      stats: {
        totalSessions: number;
        totalMessages: number;
        verificationStatus: string;
      };
    }>("/counselors/stats");
    return data.stats;
  },
  async getVerificationStatus() {
    const { data } = await api.get<{
      verificationStatus: NonNullable<CounselorInfo["verificationStatus"]>;
    }>("/counselors/verification-status");
    return data.verificationStatus;
  },
  async applyForVerification(form: FormData) {
    await api.post("/counselors/apply-verification", form);
  },
};

export const resourceApi = {
  async getResources() {
    const { data } = await api.get<{ resources: Resource[] }>("/resources", {
      params: { limit: 100 },
    });
    return data.resources;
  },
  async getResource(id: string) {
    const { data } = await api.get<{ resource: Resource }>(`/resources/${id}`);
    return data.resource;
  },
  async getFile(id: string) {
    const { data } = await api.get<Blob>(`/resources/${id}/file`, {
      responseType: "blob",
    });
    return data;
  },
};

export const notificationApi = {
  async getLatest() {
    const { data } = await api.get<{
      data: { notifications: Notification[]; unreadCount: number };
    }>("/notifications", { params: { limit: 10 } });
    return data.data;
  },
  async markAsRead(id: string) {
    await api.patch(`/notifications/${id}/read`);
  },
  async markAllAsRead() {
    await api.patch("/notifications/read-all");
  },
};

export const chatbotApi = {
  async isAiEnabled() {
    const { data } = await api.get<{ aiEnabled: boolean }>("/chatbot/status");
    return data.aiEnabled;
  },
  async send(message: string, history: ChatbotTurn[]) {
    const { data } = await api.post<{
      reply: string;
      crisis: CrisisResponse | null;
    }>("/chatbot/messages", { message, history });
    return data;
  },
};

export const safetyApi = {
  async panic() {
    const { data } = await api.post<{ message: string }>("/moderation/panic");
    return data.message;
  },
  async reportMessage(
    messageId: string,
    reason: ReportReason,
    description: string
  ) {
    const { data } = await api.post<{ crisis: CrisisResponse | null }>(
      "/moderation/report",
      { contentId: messageId, contentType: "message", reason, description }
    );
    return data.crisis;
  },
  async isBlocked(userId: string) {
    const { data } = await api.get<{ blockedUsers: { _id: string }[] }>(
      "/moderation/blocked"
    );
    return data.blockedUsers.some((blocked) => blocked._id === userId);
  },
  async block(userId: string) {
    await api.post(`/moderation/block/${userId}`);
  },
  async unblock(userId: string) {
    await api.delete(`/moderation/block/${userId}`);
  },
};
