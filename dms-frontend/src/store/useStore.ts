import { create } from 'zustand'

interface DmsState {
  isOfflineMode: boolean;
  setOfflineMode: (status: boolean) => void;
}

// 오프라인 상태 및 전역 UI 상태 관리를 위한 Zustand 스토어
export const useStore = create<DmsState>((set) => ({
  isOfflineMode: !navigator.onLine,
  setOfflineMode: (status) => set({ isOfflineMode: status }),
}))
