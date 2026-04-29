export interface Place {
  id?: number;
  placeId?: string;
  name: string;
  description?: string;
  city: string;
  category: string;
  latitude?: number;
  longitude?: number;
  rating?: number;
  imageUrl?: string;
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
  city: string;
  category: string;
  latitude?: number;
  longitude?: number;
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
