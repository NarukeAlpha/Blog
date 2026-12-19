import { contextBridge, ipcRenderer } from "electron";
import type {
  AiResearchPublishPayload,
  BookmarkPublishPayload,
  PostPublishPayload,
  SaveStudioSettingsPayload,
  StudioAiResearchUpdatePayload,
  StudioBookmarkUpdatePayload,
  StudioBridge,
  StudioDeletePayload,
  StudioPostUpdatePayload
} from "@shared/types";
import { IPC_CHANNELS } from "@shared/types";

const studioBridge: StudioBridge = {
  platform: process.platform,
  getBootstrap: () => ipcRenderer.invoke(IPC_CHANNELS.GET_BOOTSTRAP),
  getStatus: () => ipcRenderer.invoke(IPC_CHANNELS.GET_STATUS),
  saveSettings: (payload: SaveStudioSettingsPayload) => ipcRenderer.invoke(IPC_CHANNELS.SAVE_SETTINGS, payload),
  listPosts: () => ipcRenderer.invoke(IPC_CHANNELS.LIST_POSTS),
  publishPost: (payload: PostPublishPayload) => ipcRenderer.invoke(IPC_CHANNELS.PUBLISH_POST, payload),
  updatePost: (payload: StudioPostUpdatePayload) => ipcRenderer.invoke(IPC_CHANNELS.UPDATE_POST, payload),
  deletePost: (payload: StudioDeletePayload) => ipcRenderer.invoke(IPC_CHANNELS.DELETE_POST, payload),
  listAiResearch: () => ipcRenderer.invoke(IPC_CHANNELS.LIST_AI_RESEARCH),
  publishAiResearch: (payload: AiResearchPublishPayload) => ipcRenderer.invoke(IPC_CHANNELS.PUBLISH_AI_RESEARCH, payload),
  updateAiResearch: (payload: StudioAiResearchUpdatePayload) => ipcRenderer.invoke(IPC_CHANNELS.UPDATE_AI_RESEARCH, payload),
  deleteAiResearch: (payload: StudioDeletePayload) => ipcRenderer.invoke(IPC_CHANNELS.DELETE_AI_RESEARCH, payload),
  publishBookmark: (payload: BookmarkPublishPayload) => ipcRenderer.invoke(IPC_CHANNELS.PUBLISH_BOOKMARK, payload),
  listBookmarks: () => ipcRenderer.invoke(IPC_CHANNELS.LIST_BOOKMARKS),
  updateBookmark: (payload: StudioBookmarkUpdatePayload) => ipcRenderer.invoke(IPC_CHANNELS.UPDATE_BOOKMARK, payload),
  deleteBookmark: (payload: StudioDeletePayload) => ipcRenderer.invoke(IPC_CHANNELS.DELETE_BOOKMARK, payload),
  openExternal: (url: string) => ipcRenderer.invoke(IPC_CHANNELS.OPEN_EXTERNAL, url),
  isWindowFocused: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_VISIBILITY)
};

contextBridge.exposeInMainWorld("studio", studioBridge);
