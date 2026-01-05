export const API_BASE_URL = 'http://localhost:8801'; // Default local endpoint for the Python API

export const TRANSITION_CLASS = "transition-all duration-300 ease-fluid";

export const MOCK_RECENT_DOWNLOADS = [
  { id: '1', title: 'Bohemian Rhapsody', artist: 'Queen', status: 'completed', progress: 100, type: 'track' },
  { id: '2', title: 'Late Night Vibes', artist: 'Spotify Playlist', status: 'downloading', progress: 45, type: 'playlist' },
  { id: '3', title: 'Blinding Lights', artist: 'The Weeknd', status: 'processing', progress: 90, type: 'track' },
] as const;
