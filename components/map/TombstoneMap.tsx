"use client";

import Map, { Marker, MapRef } from "react-map-gl/mapbox";
import "mapbox-gl/dist/mapbox-gl.css";

import { TYPE_COLOURS } from "@/lib/typeColours";
import type { Spot } from "@/types/location";

import { useRef, useState } from "react";
import { User } from "lucide-react";
import { APP_VERSION } from "@/lib/version";

import SpotPopup from "../spots/SpotPopup";


export default function TombstoneMap({ spots }: { spots: Spot[] }) {

  type UserLocation = {
    lat: number;
    lng: number;
  };

  const [userLocation, setUserLocation] = useState<UserLocation | null>(null);

  const [selectedSpot, setSelectedSpot] = useState<Spot | null>(null);
  const [locationMessage, setLocationMessage] = useState("");
  
  const mapRef = useRef<MapRef | null>(null);

  const validSpots = spots.filter(
    (spot) =>
      typeof spot.lat === "number" &&
      typeof spot.lng === "number" &&
      !Number.isNaN(spot.lat) &&
      !Number.isNaN(spot.lng)
  );

  function findMyLocation() {
    if (!navigator.geolocation) {
      setLocationMessage("Location is unavailable in this browser.");
      return;
    }
    setLocationMessage("Finding your location…");
  
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
  
        setUserLocation({ lat, lng });
        setLocationMessage("");
  
        mapRef.current?.flyTo({
          center: [lng, lat],
          zoom: 11,
          duration: 3000,
        });
      },
      () => {
        setLocationMessage("Location unavailable. You can still explore the map.");
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      }
    );
  }

  return (
    <div className="absolute inset-0 z-0">
      <Map
        ref={mapRef}
        mapboxAccessToken={process.env.NEXT_PUBLIC_MAPBOX_TOKEN}
        initialViewState={{
          longitude: -3,
          latitude: 54.5,
          zoom: 5.5,
        }}
        mapStyle="mapbox://styles/mapbox/dark-v11"
        performanceMetricsCollection={false}
        onClick={() => setSelectedSpot(null)}
      >
        {userLocation && (
          <Marker
            longitude={userLocation.lng}
            latitude={userLocation.lat}
            anchor="bottom"
          >
            <div className="rounded-full bg-black p-2 shadow-lg shadow-sky-500/50">
              <User className="h-4 w-4 text-white" />
            </div>
          </Marker>
        )}
        {validSpots.map((spot) => {
          const typeKey = spot.type?.toLowerCase().trim() ?? "other";
          const colour = TYPE_COLOURS[typeKey] ?? TYPE_COLOURS.other;

          return (
            <Marker
              key={spot.id}
              longitude={spot.lng}
              latitude={spot.lat}
              anchor="center"
              className="tombstone-marker"
            >
              <div className="group relative">
                <div className="relative">
                    <div 
                        className="absolute inset-0 z-0 rounded-full blur-md opacity-90"
                        style={{
                            backgroundColor: colour,
                            transform: "scale(0.75)",
                        }}
                    />
                
                    <button
                      onClick={(event) => {
                        event.stopPropagation();
                        setSelectedSpot(spot);
                      }}
                      className="relative z-10 h-3.5 w-3.5 rounded-full border border-white/80"
                      style={{
                          backgroundColor: colour,
                          boxShadow: `0 0 18px ${colour}`,
                      }}
                    />
                </div>

                <div className="pointer-events-none absolute left-1/2 top-6 z-50 hidden w-48 -translate-x-1/2 rounded-xl border border-white/10 bg-black/90 p-3 text-white shadow-2xl backdrop-blur-md group-hover:block">
                  <p className="text-sm font-semibold">{spot.name}</p>

                  <p className="mt-1 text-xs text-white/50">
                    {spot.region}, {spot.country}
                  </p>

                  <p
                    className="mt-2 text-xs uppercase tracking-[0.2em]"
                    style={{ color: colour }}
                  >
                    {spot.type}
                  </p>
                </div>
              </div>
            </Marker>
          );
        })}
        {selectedSpot && (
          <SpotPopup
            spot={selectedSpot}
            onClose={() => setSelectedSpot(null)}
          />
        )}
      </Map>
      <div className="absolute right-4 top-28 z-20 max-w-64 text-right">
        <button type="button" onClick={findMyLocation} className="rounded-xl border border-white/20 bg-black/85 px-3 py-2 text-sm text-white">Find my location</button>
        {locationMessage && <p role="status" className="mt-2 rounded-lg bg-black/85 p-2 text-xs text-white">{locationMessage}</p>}
      </div>
      <div className="pointer-events-none absolute bottom-[max(3rem,calc(env(safe-area-inset-bottom)+1rem))] left-2 z-20 md:bottom-9">
        <div className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 backdrop-blur-md">
          <div className="font-mono text-xs tracking-wide text-white/70">
            {APP_VERSION}
          </div>
        </div>
      </div>
    </div>
  );
}
