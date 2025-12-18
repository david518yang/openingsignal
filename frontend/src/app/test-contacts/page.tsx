"use client";

import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase-client";
import { api } from "@/lib/api";

export default function TestContactsPage() {
  const [contacts, setContacts] = useState<any>(null);
  const [restaurants, setRestaurants] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const supabase = getSupabaseClient();
        if (!supabase) {
          setError("Supabase client not configured");
          return;
        }

        console.log("Fetching restaurant_contacts from Supabase...");
        const { data: contactsResult, error: contactsErr } = await supabase
          .from("restaurant_contacts")
          .select("*");

        console.log("Contacts query result:", { count: contactsResult?.length, contactsErr });
        setContacts(contactsResult);

        // Also fetch restaurants to compare IDs
        console.log("Fetching restaurants from API...");
        const restaurantsResult = await api.getRestaurants({
          page: 1,
          per_page: 100,
        });

        console.log("Restaurants query result:", {
          count: restaurantsResult.restaurants.length,
          firstRestaurant: restaurantsResult.restaurants[0],
        });
        setRestaurants(restaurantsResult.restaurants);

        if (contactsErr) {
          setError(contactsErr);
        }
      } catch (e) {
        console.error("Exception:", e);
        setError(e);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  if (loading)
    return <div className="ml-20 p-8 text-xl">Loading...</div>;

  return (
    <div className="ml-20 p-8 max-w-6xl">
      <h1 className="text-3xl font-bold mb-4">Debug: Contacts vs Restaurants</h1>

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
          <p className="font-bold">Error</p>
          <pre className="text-xs overflow-auto">
            {JSON.stringify(error, null, 2)}
          </pre>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="bg-blue-100 border border-blue-400 text-blue-700 px-4 py-3 rounded">
          <p className="font-bold">Contacts in DB: {contacts?.length || 0}</p>
        </div>
        <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded">
          <p className="font-bold">Restaurants: {restaurants?.length || 0}</p>
        </div>
      </div>

      {/* Show sample contacts */}
      <div className="mb-8">
        <h2 className="text-xl font-bold mb-3">Sample Contacts (first 1 - ALL FIELDS)</h2>
        {contacts && contacts.length > 0 ? (
          <div className="space-y-3">
            {contacts.slice(0, 1).map((record: any, idx: number) => (
              <div key={idx} className="border border-gray-300 p-3 rounded bg-gray-50">
                <p className="text-xs mb-2 text-gray-600">All columns in this record:</p>
                <pre className="bg-white p-2 border rounded text-xs overflow-auto">
                  {JSON.stringify(record, null, 2)}
                </pre>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-red-600">No contacts found</div>
        )}
      </div>

      {/* Show sample restaurants */}
      <div className="mb-8">
        <h2 className="text-xl font-bold mb-3">Sample Restaurants (first 3)</h2>
        {restaurants && restaurants.length > 0 ? (
          <div className="space-y-3">
            {restaurants.slice(0, 3).map((record: any, idx: number) => (
              <div key={idx} className="border border-gray-300 p-3 rounded bg-gray-50">
                <p className="text-sm font-mono">
                  <span className="font-bold">id:</span> {record.id} (type: {typeof record.id})
                </p>
                <p className="text-sm font-mono">
                  <span className="font-bold">name:</span>{" "}
                  {record.dba_name || record.llc_name || "N/A"}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-red-600">No restaurants found</div>
        )}
      </div>

      {/* Check if any IDs match */}
      <div className="mb-8">
        <h2 className="text-xl font-bold mb-3">ID Matching Check</h2>
        {contacts && restaurants ? (
          (() => {
            const contactIds = new Set(
              contacts.map((c: any) => String(c.restaurant_id).toLowerCase())
            );
            const restaurantIds = new Set(
              restaurants.map((r: any) => String(r.id).toLowerCase())
            );
            const matches = Array.from(contactIds).filter((id) =>
              restaurantIds.has(id)
            );

            return (
              <div>
                <p className="mb-2">
                  Unique contact restaurant_ids: {contactIds.size}
                </p>
                <p className="mb-2">Unique restaurant ids: {restaurantIds.size}</p>
                <p className="mb-2 font-bold">Matching IDs: {matches.length}</p>
                {matches.length > 0 && (
                  <p className="text-green-600 font-bold">
                    ✓ Good! IDs are matching
                  </p>
                )}
                {matches.length === 0 && (
                  <div className="bg-red-100 border border-red-400 text-red-700 p-3 rounded">
                    <p className="font-bold">✗ Problem: IDs are NOT matching!</p>
                    <p className="text-sm mt-2">
                      Sample contact IDs: {Array.from(contactIds).slice(0, 2).join(", ")}
                    </p>
                    <p className="text-sm">
                      Sample restaurant IDs: {Array.from(restaurantIds).slice(0, 2).join(", ")}
                    </p>
                  </div>
                )}
              </div>
            );
          })()
        ) : null}
      </div>
    </div>
  );
}
