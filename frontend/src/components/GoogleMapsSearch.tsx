"use client";

import { useState } from "react";
import Image from "next/image";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Info } from "lucide-react";

interface TakeoverCandidate {
  name: string;
  status: string;
}

interface SearchResult {
  business_status: string;
  google_place_url: string;
  website: string;
  takeover_candidate: TakeoverCandidate | null;
}

interface GoogleMapsSearchProps {
  restaurantName: string;
  address: string;
}

export function GoogleMapsSearch({
  restaurantName,
  address,
}: GoogleMapsSearchProps) {
  const [result, setResult] = useState<SearchResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL;

  const handleSearch = async () => {
    if (!restaurantName || !address) {
      setError("Missing restaurant name or address.");
      return;
    }
    if (!apiBaseUrl) {
      setError("API base URL is not configured.");
      return;
    }
    setIsLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch(
        `${apiBaseUrl}/api/google-maps-search?restaurant_name=${encodeURIComponent(
          restaurantName
        )}&address=${encodeURIComponent(address)}`
      );

      if (!response.ok) {
        if (response.status === 404) {
          throw new Error("Restaurant not found on Google Maps.");
        }
        const errorData = await response.json();
        throw new Error(errorData.detail || "Search failed");
      }

      const data = await response.json();
      setResult(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusVariant = (status: string) => {
    switch (status) {
      case "OPERATIONAL":
        return "success";
      case "CLOSED_TEMPORARILY":
        return "warning";
      case "CLOSED_PERMANENTLY":
        return "destructive";
      default:
        return "secondary";
    }
  };

  return (
    <div>
      <Button
        onClick={handleSearch}
        disabled={isLoading}
        variant="outline"
        size="sm"
        className="flex items-center"
      >
        <Image
          src="/google-maps-icon.png"
          alt="Google Maps"
          width={16}
          height={16}
          className="mr-2"
        />
        {isLoading ? "Searching..." : "Google Maps Search"}
      </Button>

      {error && <p className="text-red-500 text-xs mt-2">{error}</p>}

      {result && (
        <div className="space-y-2 mt-2 text-xs">
          <div>
            <span className="font-medium">Status: </span>
            <Badge variant={getStatusVariant(result.business_status)}>
              {result.business_status.replace("_", " ")}
            </Badge>
          </div>
          {result.google_place_url && (
            <div>
              <a
                href={result.google_place_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-500 hover:underline"
              >
                Google Maps URL
              </a>
            </div>
          )}
          {result.website && (
            <div>
              <a
                href={result.website}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-500 hover:underline"
              >
                Website
              </a>
            </div>
          )}
          {result.takeover_candidate && (
            <div className="mt-2 p-2 bg-yellow-50 border border-yellow-200 rounded-md text-yellow-800">
              <div className="flex items-start">
                <Info className="w-4 h-4 mr-2 flex-shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">Takeover Signal:</span> A
                  permanently closed restaurant (
                  <i>{result.takeover_candidate.name}</i>) was also found at
                  this address.
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
