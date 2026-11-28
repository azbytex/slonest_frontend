import { io, type Socket } from 'socket.io-client';

export type RoomPhase =
  | 'pairing'
  | 'connected'
  | 'ketuk'
  | 'nego'
  | 'reda'
  | 'emergency_dark'
  | 'beralih'
  | 'simpan';

export interface SyncedStoryPayload {
  id: string;
  objectName: string;
  photoDataUrl: string;
  storyText: string;
  chatQuestion: string;
  createdAt: string;
}

export interface RoomSettings {
  redaDurationMin: 1 | 2 | 3;
  negoAllowed: boolean;
  localDetectionEnabled: boolean;
}

export interface RoomStatePayload {
  code: string;
  phase: RoomPhase;
  ibuConnected: boolean;
  anakConnected: boolean;
  darkModeActive: boolean;
  darkAcked: boolean;
  negoUsed: boolean;
  negoRemainingSec: number;
  redaRemainingSec: number;
  settings: RoomSettings;
  parentNote: string;
  lastEvent: string;
  currentStory: SyncedStoryPayload | null;
  memories: SyncedStoryPayload[];
}

export interface RoomAckResponse {
  ok: boolean;
  code?: string;
  error?: string;
  state?: RoomStatePayload;
}

export interface ServerToClientEvents {
  'room:created': (payload: { code: string; state: RoomStatePayload }) => void;
  'room:joined': (payload: { code: string; role: 'ibu' | 'anak'; state: RoomStatePayload }) => void;
  'room:state': (state: RoomStatePayload) => void;
  'phase:ketuk': (payload: { message: string; state: RoomStatePayload }) => void;
  'ketuk:nego': (payload: { remainingSec: number; state: RoomStatePayload }) => void;
  'nego:tick': (payload: { remainingSec: number }) => void;
  'phase:reda': (payload: { state: RoomStatePayload }) => void;
  'reda:tick': (payload: { remainingSec: number }) => void;
  'emergency:dark': (payload: { active: boolean; state: RoomStatePayload }) => void;
  'room:settings': (payload: { settings: RoomSettings; state: RoomStatePayload }) => void;
  'phase:beralih': (payload: { state: RoomStatePayload }) => void;
  'story:preview': (payload: { story: SyncedStoryPayload; state: RoomStatePayload }) => void;
  'story:synced': (payload: { story: SyncedStoryPayload; state: RoomStatePayload }) => void;
}

export interface ClientToServerEvents {
  'room:create': (
    payload: { preferredCode?: string } | undefined,
    callback?: (res: RoomAckResponse) => void
  ) => void;
  'room:join': (
    payload: { code: string; role?: 'ibu' | 'anak' },
    callback?: (res: RoomAckResponse) => void
  ) => void;
  'room:sync': (
    payload: { code: string; role?: 'ibu' | 'anak' },
    callback?: (res: RoomAckResponse) => void
  ) => void;
  'room:settings': (
    payload: { code: string; settings: Partial<RoomSettings> },
    callback?: (res: RoomAckResponse) => void
  ) => void;
  'phase:ketuk': (payload: { code: string; message?: string }) => void;
  'ketuk:nego': (payload: { code: string }) => void;
  'phase:reda': (payload: { code: string }) => void;
  'emergency:dark': (payload: { code: string; active: boolean }) => void;
  'emergency:ack': (payload: { code: string }) => void;
  'phase:beralih': (payload: { code: string }) => void;
  'story:preview': (payload: {
    code: string;
    objectName: string;
    photoDataUrl: string;
    storyText: string;
    chatQuestion: string;
  }) => void;
  'story:synced': (payload: {
    code: string;
    objectName: string;
    photoDataUrl: string;
    storyText: string;
    chatQuestion: string;
  }) => void;
  'room:reset': (payload: { code: string; keepPaired?: boolean }) => void;
}

export type SlonestSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let socketInstance: SlonestSocket | null = null;

export function getSocket(): SlonestSocket {
  if (typeof window === 'undefined') {
    throw new Error('Socket.IO client hanya dapat diakses di browser.');
  }
  if (!socketInstance) {
    socketInstance = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });
  }
  return socketInstance;
}

