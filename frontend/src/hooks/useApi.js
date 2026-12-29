import { useEffect, useState } from "react"
import { api, message } from "../services/api"

export default function useApi(path) {
  const [response, set] = useState({})
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    api
      .get(path, { signal: controller.signal })
      .then(({ data }) => set({ path, data: data.data }))
      .catch((error) => {
        if (!controller.signal.aborted) set({ path, error: message(error) })
      })
    return () => controller.abort()
  }, [path])
  return response.path === path ? response : {}
}
