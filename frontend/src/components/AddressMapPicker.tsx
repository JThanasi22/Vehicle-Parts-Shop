import { useCallback, useEffect, useRef, useState } from 'react';
import { Autocomplete, GoogleMap, Marker, useJsApiLoader } from '@react-google-maps/api';
import { useI18n } from '@/features/i18n';

const DEFAULT_CENTER = { lat: 41.3275, lng: 19.8187 };
const MAP_CONTAINER_STYLE = { width: '100%', height: '240px' };
const LIBRARIES: ('places')[] = ['places'];

export interface GeocodedAddress {
  line1: string;
  city: string;
  postalCode: string;
  country: string;
  latitude: number;
  longitude: number;
}

interface AddressMapPickerProps {
  value: { latitude: number; longitude: number } | null;
  onChange: (result: GeocodedAddress) => void;
}

function component(components: google.maps.GeocoderAddressComponent[] | undefined, type: string, short = false) {
  const match = components?.find((c) => c.types.includes(type));
  return short ? match?.short_name ?? '' : match?.long_name ?? '';
}

function parseAddressComponents(
  components: google.maps.GeocoderAddressComponent[] | undefined,
  formattedAddress: string,
  lat: number,
  lng: number,
): GeocodedAddress {
  const route = component(components, 'route');
  const streetNumber = component(components, 'street_number');
  const line1 = [route, streetNumber].filter(Boolean).join(' ') || formattedAddress.split(',')[0] || '';

  return {
    line1,
    city:
      component(components, 'locality') ||
      component(components, 'administrative_area_level_2') ||
      component(components, 'administrative_area_level_1'),
    postalCode: component(components, 'postal_code'),
    country: component(components, 'country', true) || 'AL',
    latitude: lat,
    longitude: lng,
  };
}

function AddressMapPickerMap({ apiKey, value, onChange }: AddressMapPickerProps & { apiKey: string }) {
  const { t } = useI18n();
  const { isLoaded, loadError } = useJsApiLoader({
    googleMapsApiKey: apiKey,
    libraries: LIBRARIES,
  });

  const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);
  const geocoderRef = useRef<google.maps.Geocoder | null>(null);
  const [marker, setMarker] = useState<{ lat: number; lng: number } | null>(
    value ? { lat: value.latitude, lng: value.longitude } : null,
  );

  useEffect(() => {
    if (value) {
      setMarker({ lat: value.latitude, lng: value.longitude });
    } else {
      setMarker(null);
    }
  }, [value?.latitude, value?.longitude]);

  const reverseGeocode = useCallback(
    (lat: number, lng: number) => {
      if (!geocoderRef.current) {
        geocoderRef.current = new google.maps.Geocoder();
      }
      geocoderRef.current.geocode({ location: { lat, lng } }, (results, status) => {
        if (status === 'OK' && results?.[0]) {
          onChange(parseAddressComponents(results[0].address_components, results[0].formatted_address, lat, lng));
          return;
        }
        onChange({
          line1: '',
          city: '',
          postalCode: '',
          country: 'AL',
          latitude: lat,
          longitude: lng,
        });
      });
    },
    [onChange],
  );

  const applyLocation = useCallback(
    (lat: number, lng: number) => {
      setMarker({ lat, lng });
      reverseGeocode(lat, lng);
    },
    [reverseGeocode],
  );

  const handleMapClick = useCallback(
    (e: google.maps.MapMouseEvent) => {
      const lat = e.latLng?.lat();
      const lng = e.latLng?.lng();
      if (lat == null || lng == null) return;
      applyLocation(lat, lng);
    },
    [applyLocation],
  );

  const handleMarkerDragEnd = useCallback(
    (e: google.maps.MapMouseEvent) => {
      const lat = e.latLng?.lat();
      const lng = e.latLng?.lng();
      if (lat == null || lng == null) return;
      applyLocation(lat, lng);
    },
    [applyLocation],
  );

  const onPlaceChanged = useCallback(() => {
    const place = autocompleteRef.current?.getPlace();
    const loc = place?.geometry?.location;
    if (!loc) return;
    const lat = loc.lat();
    const lng = loc.lng();
    setMarker({ lat, lng });
    if (place.address_components?.length) {
      onChange(parseAddressComponents(place.address_components, place.formatted_address ?? '', lat, lng));
      return;
    }
    reverseGeocode(lat, lng);
  }, [onChange, reverseGeocode]);

  if (loadError) {
    return <p className="text-sm text-red-600">{t('account.mapLoadError')}</p>;
  }
  if (!isLoaded) {
    return <p className="text-sm text-gray-500">{t('common.loading')}</p>;
  }

  return (
    <div className="space-y-3">
      <Autocomplete
        onLoad={(ac) => {
          autocompleteRef.current = ac;
        }}
        onPlaceChanged={onPlaceChanged}
        options={{ componentRestrictions: { country: 'al' } }}
      >
        <input
          type="text"
          placeholder={t('account.mapSearchPlaceholder')}
          className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
      </Autocomplete>
      <p className="text-xs text-gray-500">{t('account.mapHint')}</p>
      <div className="overflow-hidden rounded-xl border border-gray-200">
        <GoogleMap
          mapContainerStyle={MAP_CONTAINER_STYLE}
          center={marker ?? DEFAULT_CENTER}
          zoom={marker ? 15 : 12}
          onClick={handleMapClick}
          options={{ streetViewControl: false, mapTypeControl: false }}
        >
          {marker && <Marker position={marker} draggable onDragEnd={handleMarkerDragEnd} />}
        </GoogleMap>
      </div>
    </div>
  );
}

export function AddressMapPicker(props: AddressMapPickerProps) {
  const { t } = useI18n();
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '';

  if (!apiKey) {
    return <p className="text-sm text-amber-700">{t('account.mapKeyMissing')}</p>;
  }

  return <AddressMapPickerMap {...props} apiKey={apiKey} />;
}
