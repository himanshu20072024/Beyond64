import { configureStore, createSlice } from "@reduxjs/toolkit"

const session = createSlice({
  name: "session",
  initialState: { user: null, online: null, room: null, challenges: [], error: "" },
  reducers: {
    update: (state, { payload }) => Object.assign(state, payload),
  },
})

export const { update } = session.actions
export const store = configureStore({ reducer: session.reducer })
