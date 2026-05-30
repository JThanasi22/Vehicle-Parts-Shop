import { useCallback, useEffect, useRef, useState } from 'react';
import { Autocomplete, GoogleMap, Marker, useJsApiLoader } from '@react-google-maps/api';
import { LocateFixed, MapPin, Search } from 'lucide-react';
import { clsx } from 'clsx';
import { useI18n } from '@/features/i18n';
import { useThemeStore } from '@/features/theme/store';
import { Button } from '@/components/ui/Button';

const DEFAULT_CENTER = { lat: 41.3275, lng: 19.8187 };
const MAP_CONTAINER_STYLE = { width: '100%', height: '280px' };
const LIBRARIES: ('places')[] = ['places'];

const MAP_STYLES_LIGHT: google.maps.MapTypeStyle[] = [
  { featureType: 'poi.business', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#bae6fd' }] },
  { featureType: 'landscape', elementType: 'geometry', stylers: [{ color: '#f1f5f9' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#ffffff' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#cbd5e1' }] },
];

const MAP_STYLES_DARK: google.maps.MapTypeStyle[] = [
  { elementType: 'geometry', stylers: [{ color: '#1e293b' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#94a3b8' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0f172a' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#334155' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#475569' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0f766e' }] },
];

const searchInputClass =
  'address-map-search block w-full rounded-xl border border-line bg-card py-2.5 pl-10 pr-3 text-sm text-fg shadow-soft placeholder:text-faint focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/40';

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
  const theme = useThemeStore((s) => s.theme);
  const { isLoaded, loadError } = useJsApiLoader({
    googleMapsApiKey: apiKey,
    libraries: LIBRARIES,
  });

  const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);
  const geocoderRef = useRef<google.maps.Geocoder | null>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const [marker, setMarker] = useState<{ lat: number; lng: number } | null>(
    value ? { lat: value.latitude, lng: value.longitude } : null,
  );
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');

  useEffect(() => {
    if (!value) return;
    setMarker((prev) => {
      if (prev?.lat === value.latitude && prev?.lng === value.longitude) return prev;
      return { lat: value.latitude, lng: value.longitude };
    });
  }, [value?.latitude, value?.longitude]);

  const panMapTo = useCallback((lat: number, lng: number) => {
    const map = mapRef.current;
    if (!map) return;
    map.panTo({ lat, lng });
    map.setZoom(16);
  }, []);

  useEffect(() => {
    if (marker) {
      panMapTo(marker.lat, marker.lng);
    }
  }, [marker?.lat, marker?.lng, panMapTo]);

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

  const setLocation = useCallback(
    (lat: number, lng: number, result?: GeocodedAddress) => {
      setMarker({ lat, lng });
      onChange(
        result ?? {
          line1: '',
          city: '',
          postalCode: '',
          country: 'AL',
          latitude: lat,
          longitude: lng,
        },
      );
      panMapTo(lat, lng);
    },
    [onChange, panMapTo],
  );

  const applyLocation = useCallback(
    (lat: number, lng: number) => {
      setLocation(lat, lng);
      reverseGeocode(lat, lng);
    },
    [setLocation, reverseGeocode],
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
    if (place.address_components?.length) {
      setLocation(
        lat,
        lng,
        parseAddressComponents(place.address_components, place.formatted_address ?? '', lat, lng),
      );
      return;
    }
    applyLocation(lat, lng);
  }, [applyLocation, setLocation]);

  const handleCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoError(t('account.mapGeoUnsupported'));
      return;
    }
    setGeoError('');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        applyLocation(position.coords.latitude, position.coords.longitude);
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError(t('account.mapGeoDenied'));
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setGeoError(t('account.mapGeoUnavailable'));
        } else if (err.code === err.TIMEOUT) {
          setGeoError(t('account.mapGeoTimeout'));
        } else {
          setGeoError(t('account.mapGeoUnavailable'));
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  }, [applyLocation, t]);

  if (loadError) {
    return <p className="text-sm text-red-600 dark:text-red-400">{t('account.mapLoadError')}</p>;
  }
  if (!isLoaded) {
    return (
      <div className="flex h-48 items-center justify-center rounded-2xl border border-line bg-page">
        <p className="text-sm text-muted">{t('common.loading')}</p>
      </div>
    );
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-page shadow-soft">
      <div className="border-b border-line bg-card/80 px-4 py-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t('account.addressLocationSection')}</p>
      </div>

      <div className="space-y-3 p-4">
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden />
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
                className={searchInputClass}
                autoComplete="off"
              />
            </Autocomplete>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={locating}
            className="h-[42px] shrink-0 px-3"
            aria-label={t('account.mapCurrentLocation')}
            onClick={handleCurrentLocation}
          >
            <LocateFixed className="h-4 w-4 shrink-0" aria-hidden />
            <span className="hidden sm:inline">{t('account.mapCurrentLocation')}</span>
          </Button>
        </div>

        {geoError && <p className="text-sm text-red-600 dark:text-red-400">{geoError}</p>}

        <p className="flex items-start gap-2 rounded-lg bg-brand-50/80 px-3 py-2 text-xs leading-relaxed text-brand-800 dark:bg-brand-900/25 dark:text-brand-200">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          {t('account.mapHint')}
        </p>

        <div
          className={clsx(
            'relative overflow-hidden rounded-xl ring-2 transition-shadow',
            marker ? 'ring-brand-500/50 shadow-card' : 'ring-line',
          )}
        >
          <GoogleMap
            mapContainerStyle={MAP_CONTAINER_STYLE}
            center={marker ?? DEFAULT_CENTER}
            zoom={marker ? 16 : 12}
            onLoad={(map) => {
              mapRef.current = map;
              if (marker) {
                map.panTo(marker);
                map.setZoom(16);
              }
            }}
            onClick={handleMapClick}
            options={{
              streetViewControl: false,
              mapTypeControl: false,
              fullscreenControl: true,
              styles: theme === 'dark' ? MAP_STYLES_DARK : MAP_STYLES_LIGHT,
            }}
          >
            {marker && (
              <Marker
                key={`${marker.lat.toFixed(6)}-${marker.lng.toFixed(6)}`}
                position={marker}
                draggable
                onDragEnd={handleMarkerDragEnd}
              />
            )}
          </GoogleMap>
          {marker && (
            <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg bg-card/95 px-2.5 py-1 text-xs font-medium text-fg shadow-soft ring-1 ring-line backdrop-blur-sm">
              {marker.lat.toFixed(5)}, {marker.lng.toFixed(5)}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export function AddressMapPicker(props: AddressMapPickerProps) {
  const { t } = useI18n();
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '';

  if (!apiKey) {
    return <p className="text-sm text-amber-700 dark:text-amber-400">{t('account.mapKeyMissing')}</p>;
  }

  return <AddressMapPickerMap {...props} apiKey={apiKey} />;
}
