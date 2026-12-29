import axios from "axios"

const options = {
  baseURL:
    import.meta.env.VITE_API_URL ||
    (import.meta.env.PROD ? "/api/v1" : "http://localhost:3000/api/v1"),
  withCredentials: true,
  timeout: 10000,
}
export const api = axios.create(options)
const raw = axios.create(options)
export const message = (error) => error.response?.data?.error || error.message

// Concurrent tabs share cookies. Recheck after acquiring the lock in case another tab rotated first.
export async function session() {
  const load = async () => {
    try {
      return (await raw.get("/users/session")).data.data
    } catch (error) {
      if (error.response?.status !== 401) throw error
      try {
        return (await raw.post("/users/refresh")).data.data
      } catch (refreshError) {
        if (refreshError.response?.status !== 401) throw refreshError
        await raw.post("/users/logout")
        return (await raw.get("/users/session")).data.data
      }
    }
  }
  return navigator.locks ? navigator.locks.request("beyond64-session", load) : load()
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config
    if (error.response?.status === 401 && !request.retry && request.url !== "/users/login") {
      request.retry = true
      if (!(await session()).guest) return api(request)
    }
    throw error
  }
)

export async function authenticate(action, values) {
  await api.post("/users/" + action, values)
  localStorage.setItem("session-change", String(Date.now()))
  const next = sessionStorage.getItem("afterLogin")
  sessionStorage.removeItem("afterLogin")
  const time = sessionStorage.getItem("time")
  sessionStorage.removeItem("time")
  location.assign(
    action !== "logout" && ["/play", "/friends", "/history", "/profile"].includes(next)
      ? next + (time ? "?time=" + encodeURIComponent(time) : "")
      : "/"
  )
}
