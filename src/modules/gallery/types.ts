export interface Album {
  id: string;
  title: string;
  count: number; // photo count
  createdAt?: string;
}

export interface Photo {
  id: string;
  albumId?: string;
  filename: string;
  mimeType?: string;
  width?: number;
  height?: number;
  createdAt?: string;
  thumbnailUrl?: string; // Google Photos baseUrl with sizing params
  isVideo?: boolean; // mimeType starts with video/
}
