import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { JurisdictionStat } from '../types/hospital';
import { useTheme } from '../context/ThemeContext';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import {
  Navigation,
  Search,
  Building2,
  MapPin,
  Clock,
  Route as RouteIcon,
  X,
  Star,
  ExternalLink,
  Crosshair,
  Loader2,
} from 'lucide-react';

interface NearbyFacility {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: { lat: number; lng: number };
  rating?: number;
  userRatingCount?: number;
  isOpenNow?: boolean;
  googleMapsURI?: string;
}

interface RouteSummary {
  destinationName: string;
  distanceText: string;
  durationText: string;
  originLabel: string;
}

interface MapPolyline {
  setMap: (map: unknown) => void;
}

interface GmpPlaceResult {
  id?: string;
  displayName?: string | null;
  formattedAddress?: string | null;
  location?: { lat: () => number; lng: () => number } | null;
  rating?: number | null;
  userRatingCount?: number | null;
  regularOpeningHours?: { periods?: unknown[] } | null;
  googleMapsURI?: string | null;
}

interface RegionalMapWidgetProps {
  jurisdictions: JurisdictionStat[];
  selectedId: string;
  onSelect: (id: string) => void;
}

function checkQuotaError(err: unknown) {
  const msg =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null
      ? JSON.stringify(err)
      : String(err);
  if (
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('QuotaExceeded') ||
    msg.includes('OverQuotaMapError')
  ) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
}

interface MapCanvasProps {
  jurisdictions: JurisdictionStat[];
  selectedId: string;
  onSelect: (id: string) => void;
  facilities: NearbyFacility[];
  setFacilities: React.Dispatch<React.SetStateAction<NearbyFacility[]>>;
  selectedFacility: NearbyFacility | null;
  setSelectedFacility: React.Dispatch<React.SetStateAction<NearbyFacility | null>>;
  isSearchingPlaces: boolean;
  setIsSearchingPlaces: React.Dispatch<React.SetStateAction<boolean>>;
  searchQuery: string;
  searchTrigger: number;
  routeSummary: RouteSummary | null;
  setRouteSummary: React.Dispatch<React.SetStateAction<RouteSummary | null>>;
  isComputingRoute: boolean;
  setIsComputingRoute: React.Dispatch<React.SetStateAction<boolean>>;
  routeError: string | null;
  setRouteError: React.Dispatch<React.SetStateAction<string | null>>;
  userOrigin: { lat: number; lng: number } | null;
  clearRouteSignal: number;
}

const SurveillanceMapCanvas: React.FC<MapCanvasProps> = ({
  jurisdictions,
  selectedId,
  onSelect,
  facilities,
  setFacilities,
  selectedFacility,
  setSelectedFacility,
  setIsSearchingPlaces,
  searchQuery,
  searchTrigger,
  setRouteSummary,
  isComputingRoute,
  setIsComputingRoute,
  setRouteError,
  userOrigin,
  clearRouteSignal,
}) => {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');
  const { theme } = useTheme();

  const [selectedOutbreakPin, setSelectedOutbreakPin] = useState<JurisdictionStat | null>(null);
  const polylinesRef = useRef<MapPolyline[]>([]);

  const selectedZone =
    jurisdictions.find((j) => j.jurisdictionId === selectedId) || jurisdictions[0];

  const clearPolylines = useCallback(() => {
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];
  }, []);

  useEffect(() => {
    clearPolylines();
    setRouteSummary(null);
    setRouteError(null);
  }, [clearRouteSignal, clearPolylines, setRouteSummary, setRouteError]);

  useEffect(() => {
    return () => {
      clearPolylines();
    };
  }, [clearPolylines]);

  // Pan map when selected outbreak jurisdiction changes
  useEffect(() => {
    if (!map || !selectedZone) return;
    map.panTo({ lat: selectedZone.lat, lng: selectedZone.lng });
    map.setZoom(12);
  }, [map, selectedZone]);

  // Fetch nearby hospitals & medical clinics via Places API (New)
  useEffect(() => {
    if (!placesLib || !selectedZone) return;
    let cancelled = false;

    const loadNearbyHospitals = async () => {
      setIsSearchingPlaces(true);
      try {
        const request = {
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'location',
            'rating',
            'userRatingCount',
            'regularOpeningHours',
            'googleMapsURI',
          ],
          locationRestriction: {
            center: { lat: selectedZone.lat, lng: selectedZone.lng },
            radius: 15000,
          },
          includedPrimaryTypes: ['hospital', 'medical_clinic'],
          maxResultCount: 10,
        };

        const { places } = (await (placesLib.Place as any).searchNearby(request)) as {
          places?: GmpPlaceResult[];
        };
        if (cancelled) return;

        const mapped: NearbyFacility[] = (places || [])
          .filter((p): p is GmpPlaceResult & { location: { lat: () => number; lng: () => number } } => Boolean(p.location))
          .map((p) => ({
            id: p.id || `${p.location.lat()}-${p.location.lng()}`,
            displayName: p.displayName || 'Medical Facility',
            formattedAddress: p.formattedAddress || 'Address unavailable',
            location: { lat: p.location.lat(), lng: p.location.lng() },
            rating: p.rating ?? undefined,
            userRatingCount: p.userRatingCount ?? undefined,
            isOpenNow: p.regularOpeningHours?.periods ? true : undefined,
            googleMapsURI: p.googleMapsURI ?? undefined,
          }));

        setFacilities(mapped);
      } catch (err) {
        checkQuotaError(err);
        if (!cancelled) {
          setFacilities([]);
        }
      } finally {
        if (!cancelled) {
          setIsSearchingPlaces(false);
        }
      }
    };

    loadNearbyHospitals();
    return () => {
      cancelled = true;
    };
  }, [placesLib, selectedZone, setFacilities, setIsSearchingPlaces]);

  // Execute custom text search for hospitals/clinics
  useEffect(() => {
    if (!placesLib || !searchQuery.trim() || searchTrigger === 0) return;
    let cancelled = false;

    const runTextSearch = async () => {
      setIsSearchingPlaces(true);
      try {
        const request = {
          textQuery: `${searchQuery.trim()} hospital clinic`,
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'location',
            'rating',
            'userRatingCount',
            'googleMapsURI',
          ],
          locationBias: selectedZone
            ? { lat: selectedZone.lat, lng: selectedZone.lng }
            : undefined,
          maxResultCount: 10,
        };

        const { places } = (await (placesLib.Place as any).searchByText(request)) as {
          places?: GmpPlaceResult[];
        };
        if (cancelled) return;

        const mapped: NearbyFacility[] = (places || [])
          .filter((p): p is GmpPlaceResult & { location: { lat: () => number; lng: () => number } } => Boolean(p.location))
          .map((p) => ({
            id: p.id || `${p.location.lat()}-${p.location.lng()}`,
            displayName: p.displayName || 'Medical Facility',
            formattedAddress: p.formattedAddress || 'Address unavailable',
            location: { lat: p.location.lat(), lng: p.location.lng() },
            rating: p.rating ?? undefined,
            userRatingCount: p.userRatingCount ?? undefined,
            googleMapsURI: p.googleMapsURI ?? undefined,
          }));

        setFacilities(mapped);
        if (mapped.length > 0 && map) {
          map.panTo(mapped[0].location);
          map.setZoom(13);
          setSelectedFacility(mapped[0]);
        }
      } catch (err) {
        checkQuotaError(err);
      } finally {
        if (!cancelled) {
          setIsSearchingPlaces(false);
        }
      }
    };

    runTextSearch();
    return () => {
      cancelled = true;
    };
  }, [placesLib, searchQuery, searchTrigger, selectedZone, map, setFacilities, setIsSearchingPlaces, setSelectedFacility]);

  // Compute driving route via modern Routes API (Route.computeRoutes)
  const handleGetDirections = useCallback(
    async (facility: NearbyFacility) => {
      if (!routesLib || !map) return;
      setIsComputingRoute(true);
      setRouteError(null);
      clearPolylines();

      const originCoords = userOrigin || {
        lat: selectedZone.lat,
        lng: selectedZone.lng,
      };
      const originLabel = userOrigin ? 'Your current location' : selectedZone.name;

      try {
        const RouteClass = (routesLib as any).Route;
        const result = await RouteClass.computeRoutes({
          origin: originCoords,
          destination: facility.location,
          travelMode: 'DRIVING',
          fields: ['path', 'distanceMeters', 'durationMillis', 'localizedValues', 'viewport'],
        });

        const primaryRoute = result?.routes?.[0];
        if (!primaryRoute) {
          setRouteError('No drivable route found between these coordinates.');
          return;
        }

        const polylines: MapPolyline[] = primaryRoute.createPolylines({
          strokeColor: '#0F766E',
          strokeWeight: 5,
          strokeOpacity: 0.92,
        });
        polylines.forEach((p) => p.setMap(map));
        polylinesRef.current = polylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 60);
        }

        const distanceText =
          primaryRoute.localizedValues?.distance ||
          (primaryRoute.distanceMeters
            ? `${(primaryRoute.distanceMeters / 1000).toFixed(1)} km`
            : 'Distance calculated');

        const durationText =
          primaryRoute.localizedValues?.duration ||
          (primaryRoute.durationMillis
            ? `${Math.max(1, Math.round(primaryRoute.durationMillis / 60000))} min`
            : 'ETA calculated');

        setRouteSummary({
          destinationName: facility.displayName,
          distanceText,
          durationText,
          originLabel,
        });
      } catch (err) {
        checkQuotaError(err);
        setRouteError('Unable to compute driving directions to this facility.');
      } finally {
        setIsComputingRoute(false);
      }
    },
    [routesLib, map, userOrigin, selectedZone, clearPolylines, setIsComputingRoute, setRouteError, setRouteSummary]
  );

  // Listen for custom "route-to-facility" event from sidebar list
  useEffect(() => {
    const onRouteRequest = (e: Event) => {
      const custom = e as CustomEvent<NearbyFacility>;
      if (custom.detail) {
        setSelectedFacility(custom.detail);
        handleGetDirections(custom.detail);
      }
    };
    window.addEventListener('hospichain-route-facility', onRouteRequest);
    return () => window.removeEventListener('hospichain-route-facility', onRouteRequest);
  }, [handleGetDirections, setSelectedFacility]);

  return (
    <GoogleMap
      mapId="DEMO_MAP_ID"
      internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
      colorScheme={theme === 'dark' ? 'DARK' : 'LIGHT'}
      defaultCenter={{ lat: selectedZone.lat, lng: selectedZone.lng }}
      defaultZoom={11}
      gestureHandling="greedy"
      disableDefaultUI={false}
      mapTypeControl={false}
      streetViewControl={false}
      className="w-full h-[460px]"
    >
      {/* Outbreak Jurisdiction Markers */}
      {jurisdictions.map((zone) => {
        const isCritical = zone.alertLevel === 'Critical';
        const isElevated = zone.alertLevel === 'Elevated';
        const bg = isCritical ? '#DC2626' : isElevated ? '#D97706' : '#0F766E';
        const border = isCritical ? '#991B1B' : isElevated ? '#92400E' : '#115E59';

        return (
          <AdvancedMarker
            key={zone.jurisdictionId}
            position={{ lat: zone.lat, lng: zone.lng }}
            title={`${zone.name} (${zone.activeCases} active cases)`}
            onClick={() => {
              onSelect(zone.jurisdictionId);
              setSelectedOutbreakPin(zone);
              setSelectedFacility(null);
            }}
          >
            <Pin background={bg} borderColor={border} glyphColor="#FFFFFF" scale={zone.jurisdictionId === selectedId ? 1.2 : 1.0} />
          </AdvancedMarker>
        );
      })}

      {/* Live Nearby Hospital / Clinic Markers from Places API (New) */}
      {facilities.map((facility) => (
        <AdvancedMarker
          key={facility.id}
          position={facility.location}
          title={facility.displayName}
          onClick={() => {
            setSelectedFacility(facility);
            setSelectedOutbreakPin(null);
          }}
        >
          <div className="flex items-center justify-center h-7 w-7 rounded-full bg-white dark:bg-slate-900 border-2 border-teal-700 dark:border-teal-400 shadow-md text-teal-700 dark:text-teal-300 cursor-pointer hover:scale-110 transition-transform">
            <Building2 className="h-3.5 w-3.5" />
          </div>
        </AdvancedMarker>
      ))}

      {/* Outbreak Zone InfoWindow */}
      {selectedOutbreakPin && (
        <InfoWindow
          position={{ lat: selectedOutbreakPin.lat, lng: selectedOutbreakPin.lng }}
          onCloseClick={() => setSelectedOutbreakPin(null)}
        >
          <div className="p-1 max-w-[240px] text-slate-900 font-sans space-y-1.5">
            <div className="font-semibold text-sm leading-snug">{selectedOutbreakPin.name}</div>
            <div className="text-xs text-slate-600">{selectedOutbreakPin.focalPathogen}</div>
            <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-200">
              <span>Active cases:</span>
              <strong className="font-mono">{selectedOutbreakPin.activeCases} / {selectedOutbreakPin.thresholdMax}</strong>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span>Quarantined:</span>
              <strong className="font-mono">{selectedOutbreakPin.quarantinedCount}</strong>
            </div>
          </div>
        </InfoWindow>
      )}

      {/* Nearby Hospital InfoWindow with Directions Action */}
      {selectedFacility && (
        <InfoWindow
          position={selectedFacility.location}
          onCloseClick={() => setSelectedFacility(null)}
        >
          <div className="p-1 max-w-[260px] text-slate-900 font-sans space-y-2">
            <div className="font-semibold text-sm leading-snug">{selectedFacility.displayName}</div>
            <div className="text-xs text-slate-600 leading-relaxed">
              {selectedFacility.formattedAddress}
            </div>
            {typeof selectedFacility.rating === 'number' && (
              <div className="flex items-center gap-1 text-xs text-slate-700">
                <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
                <span className="font-medium">{selectedFacility.rating.toFixed(1)}</span>
                {selectedFacility.userRatingCount ? (
                  <span className="text-slate-500">({selectedFacility.userRatingCount})</span>
                ) : null}
              </div>
            )}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleGetDirections(selectedFacility)}
                disabled={isComputingRoute}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium cursor-pointer disabled:opacity-60"
              >
                <Navigation className="h-3.5 w-3.5" />
                <span>{isComputingRoute ? 'Routing…' : 'Get Directions'}</span>
              </button>
              {selectedFacility.googleMapsURI && (
                <a
                  href={selectedFacility.googleMapsURI}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center p-1.5 rounded-md border border-slate-300 hover:bg-slate-100 text-slate-700"
                  title="Open in Google Maps"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>
        </InfoWindow>
      )}
    </GoogleMap>
  );
};

export const RegionalMapWidget: React.FC<RegionalMapWidgetProps> = ({
  jurisdictions,
  selectedId,
  onSelect,
}) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const [facilities, setFacilities] = useState<NearbyFacility[]>([]);
  const [selectedFacility, setSelectedFacility] = useState<NearbyFacility | null>(null);
  const [isSearchingPlaces, setIsSearchingPlaces] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchTrigger, setSearchTrigger] = useState(0);
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [isComputingRoute, setIsComputingRoute] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [userOrigin, setUserOrigin] = useState<{ lat: number; lng: number } | null>(null);
  const [clearRouteSignal, setClearRouteSignal] = useState(0);

  const selectedZone =
    jurisdictions.find((j) => j.jurisdictionId === selectedId) || jurisdictions[0];

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserOrigin({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      () => {
        setUserOrigin(null);
      }
    );
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setSearchTrigger((prev) => prev + 1);
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar: Jurisdiction Selector + Hospital Search + Geolocation */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {jurisdictions.map((j) => {
            const active = j.jurisdictionId === selectedId;
            return (
              <button
                key={j.jurisdictionId}
                type="button"
                onClick={() => onSelect(j.jurisdictionId)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-teal-700 dark:bg-teal-500 text-white dark:text-slate-950 border-teal-700 dark:border-teal-500'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {j.name.split(' ')[0]} {j.name.split(' ')[1] || ''}
                <span className="ml-1.5 font-mono opacity-80">({j.activeCases})</span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search hospitals or clinics…"
              className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
            />
          </div>
          <Button type="submit" variant="outline" size="sm" disabled={isSearchingPlaces}>
            {isSearchingPlaces ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Search'}
          </Button>
          <Button
            type="button"
            variant={userOrigin ? 'primary' : 'outline'}
            size="sm"
            onClick={handleUseMyLocation}
            title="Use my current location as route origin"
          >
            <Crosshair className="h-3.5 w-3.5" />
          </Button>
        </form>
      </div>

      {/* Active Route Summary Banner */}
      {routeSummary && (
        <div className="rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-semibold text-teal-950 dark:text-teal-200 flex items-center gap-1.5">
              <RouteIcon className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              <span>Route to {routeSummary.destinationName}</span>
            </span>
            <span className="text-slate-600 dark:text-slate-300">
              From {routeSummary.originLabel}
            </span>
            <span className="font-mono font-semibold text-teal-800 dark:text-teal-300 flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {routeSummary.distanceText}
            </span>
            <span className="font-mono font-semibold text-teal-800 dark:text-teal-300 flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {routeSummary.durationText}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setClearRouteSignal((s) => s + 1)}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            <span>Clear route</span>
          </button>
        </div>
      )}

      {routeError && (
        <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200">
          {routeError}
        </div>
      )}

      {/* Map + Nearby Hospitals Directory Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Live Google Map */}
        <div className="lg:col-span-8 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 relative min-h-[460px]">
          {apiKey ? (
            <APIProvider apiKey={apiKey} language="en">
              <SurveillanceMapCanvas
                jurisdictions={jurisdictions}
                selectedId={selectedId}
                onSelect={onSelect}
                facilities={facilities}
                setFacilities={setFacilities}
                selectedFacility={selectedFacility}
                setSelectedFacility={setSelectedFacility}
                isSearchingPlaces={isSearchingPlaces}
                setIsSearchingPlaces={setIsSearchingPlaces}
                searchQuery={searchQuery}
                searchTrigger={searchTrigger}
                routeSummary={routeSummary}
                setRouteSummary={setRouteSummary}
                isComputingRoute={isComputingRoute}
                setIsComputingRoute={setIsComputingRoute}
                routeError={routeError}
                setRouteError={setRouteError}
                userOrigin={userOrigin}
                clearRouteSignal={clearRouteSignal}
              />
            </APIProvider>
          ) : (
            <div className="h-[460px] flex flex-col items-center justify-center p-6 text-center text-sm text-slate-500 dark:text-slate-400">
              <MapPin className="h-6 w-6 mb-2 text-slate-400" />
              <p>Google Maps API key is required to load live surveillance mapping.</p>
            </div>
          )}

          {/* Subtle Legend Overlay */}
          <div className="absolute bottom-3 left-3 bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 flex items-center gap-3 text-[11px] text-slate-700 dark:text-slate-300 shadow-xs">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-600" /> Critical
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Elevated
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-teal-700" /> Normal
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="h-3 w-3 text-teal-700 dark:text-teal-400" /> Hospital
            </span>
          </div>
        </div>

        {/* Nearby Hospitals & Clinics Live List */}
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col max-h-[460px]">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Nearby Care Facilities
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Around {selectedZone.name}
              </p>
            </div>
            <Badge variant="secondary" className="font-mono">
              {facilities.length}
            </Badge>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {isSearchingPlaces ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400 flex flex-col items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-teal-700 dark:text-teal-400" />
                <span>Searching nearby hospitals…</span>
              </div>
            ) : facilities.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No nearby medical facilities returned for this radius. Try searching a city or hospital name above.
              </div>
            ) : (
              facilities.map((facility) => {
                const isSelected = selectedFacility?.id === facility.id;
                return (
                  <div
                    key={facility.id}
                    className={`p-3.5 transition-colors ${
                      isSelected
                        ? 'bg-teal-50/60 dark:bg-teal-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedFacility(facility)}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {facility.displayName}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                          {facility.formattedAddress}
                        </div>
                      </button>
                      {typeof facility.rating === 'number' && (
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-mono text-slate-600 dark:text-slate-300 shrink-0">
                          <Star className="h-3 w-3 text-amber-500 fill-amber-500" />
                          {facility.rating.toFixed(1)}
                        </span>
                      )}
                    </div>

                    <div className="mt-2.5 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          window.dispatchEvent(
                            new CustomEvent('hospichain-route-facility', { detail: facility })
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-teal-700 hover:text-white dark:hover:bg-teal-500 dark:hover:text-slate-950 text-slate-700 dark:text-slate-200 text-[11px] font-medium transition-colors cursor-pointer"
                      >
                        <Navigation className="h-3 w-3" />
                        <span>Directions</span>
                      </button>
                      {facility.googleMapsURI && (
                        <a
                          href={facility.googleMapsURI}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-teal-700 dark:text-teal-400 hover:underline"
                        >
                          <span>Maps</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
