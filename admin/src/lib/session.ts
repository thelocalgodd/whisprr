const TOKEN_KEY = "adminToken";

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const saveToken = (token: string) =>
  localStorage.setItem(TOKEN_KEY, token);

export const signOut = () => {
  localStorage.removeItem(TOKEN_KEY);
  window.location.assign("/login");
};
