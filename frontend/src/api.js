// All calls to the backend API live here.
// The server knows who is signed in from the session cookie.
let signedOut = () => {};
export const onSignedOut = (fn) => { signedOut = fn; };

async function request(url, options) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && url !== "/api/login") signedOut();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

const post = (url, body) =>
  request(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const postForm = (url, fields) => {
  const body = new FormData();
  Object.entries(fields).forEach(([k, v]) => v != null && body.append(k, v));
  return request(url, { method: "POST", body });
};

export const getMe = () => request("/api/me");
export const login = (username, password) => post("/api/login", { username, password });
export const logout = () => post("/api/logout", {});
export const getMovies = (q = "") => request(`/api/movies?q=${encodeURIComponent(q)}`);
export const addMovie = (movie) => postForm("/api/movies", movie);
export const setMovieImage = (movieId, image) => postForm(`/api/movies/${movieId}/image`, { image });
export const rateMovie = (movieId, rating) => post(`/api/movies/${movieId}/rate`, { rating });
export const watchMovie = (movieId) => post(`/api/movies/${movieId}/watch`, {});
export const getHistory = () => request("/api/history");
export const getRecommendations = () => request("/api/recommendations");
export const getTrailer = (movieId) => request(`/api/movies/${movieId}/trailer`);
export const register = (username, email, password) => post("/api/register", { username, email, password });
export const changePassword = (current, next) => post("/api/password", { current, new: next });
