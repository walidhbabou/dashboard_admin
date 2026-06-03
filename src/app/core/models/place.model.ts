export interface Place {
  id?: number;
  placeId?: string;
  name: string;
  description?: string;
  address?: string;
  city?: string;
  category?: string;
  latitude?: number;
  longitude?: number;
  rating?: number;
  photoUrl?: string;
  imageUrl?: string;
  googleMapsUrl?: string;
  types?: string[];
  preferences?: string[];
  createdAt?: Date;
  updatedAt?: Date;
}

export interface PlaceResponse {
  message: string;
  places: Place[];
  city?: string;
  category?: string;
  count: number;
}

export interface CreatePlaceRequest {
  name: string;
  description?: string;
  address?: string;
  city?: string;
  category?: string;
  latitude?: number;
  longitude?: number;
  rating?: number;
  photoUrl?: string;
  imageUrl?: string;
}

export interface UpdatePlaceRequest {
  name?: string;
  description?: string;
  city?: string;
  category?: string;
  latitude?: number;
  longitude?: number;
  imageUrl?: string;
}

export interface AiSearchResultItem {
  id?: number;
  name: string;
  description?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  rating?: number;
  types?: string[];
  photo_url?: string;
  photo_urls?: string[];
  place_id?: string;
  google_maps_url?: string;
}

export interface AiSearchResponse {
  intent?: string;
  detected_language?: string;
  city?: string;
  category?: string;
  results_count?: number;
  results?: AiSearchResultItem[];
  assistant_reply?: string;
  suggested_questions?: string[];
  message?: string;
}
