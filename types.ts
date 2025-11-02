
export type Theme = 'light' | 'dark';
export type AppMode = 'vector' | 'matrix' | 'illustrate' | 'hairstyle' | 'lookbook';
export type OutputStatus = 'pending' | 'generating' | 'complete' | 'error';
export type ArtisticStyleKey = 'oil' | 'pencil' | 'watercolor' | 'oriental';
export type ArtisticStyle = ArtisticStyleKey | '';
export type IllustrationStyleKey = 'minimalist' | 'cartoon' | 'watercolor' | 'graphic';
export type IllustrationStyle = IllustrationStyleKey | '';
export type HairStyleKey = 'bang_short_bob' | 'shaggy_cut' | 'chin_length_blunt_bob' | 'medium_length_c_curl_layered' | 'wavy_bob_without_bangs' | 'long_straight_with_bangs' | 'long_wavy' | 'long_straight_one_length';
export type HairStyle = HairStyleKey | '';
export type FashionStyleKey = 'vintage' | 'minimalist' | 'athleisure' | 'business_casual' | 'direct_input' | 'upload_image';
export type FashionStyle = FashionStyleKey | '';


export interface UploadedImage {
  id: number;
  file: File;
  base64Data: string;
  mimeType: string;
}

export interface Prompt {
  id: number;
  title: string;
  text: string;
}

export interface OutputItem {
  id: number;
  sourceImageId: number;
  promptId: number;
  imageUrl: string | null;
  status: OutputStatus;
  error: string | null;
}

export interface QueueItem {
    outputId: number;
    sourceImageId?: number;
    promptId?: number;
}