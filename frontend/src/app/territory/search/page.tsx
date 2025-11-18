import TerritoryJobCreator from "@/components/TerritoryJobCreator";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function TerritorySearchPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl">
        {/* Compact Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-2">
            Territory Enrichment
          </h1>
          <p className="text-gray-600 text-sm md:text-base">
            Enrich restaurants with CA Secretary of State contact data
          </p>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Form Section - Left Side / Top on Mobile */}
          <div className="lg:col-span-2">
            <TerritoryJobCreator />
          </div>

          {/* Info Sidebar - Right Side / Bottom on Mobile */}
          <div className="bg-white rounded-lg shadow-md p-5 h-fit">
            <h3 className="font-semibold text-gray-900 mb-4 text-sm">
              Key Features
            </h3>
            <div className="space-y-3">
              <div className="flex gap-3 text-sm">
                <div className="text-lg flex-shrink-0">📍</div>
                <div>
                  <p className="font-medium text-gray-900">Map View</p>
                  <p className="text-gray-600 text-xs">
                    See all restaurants mapped
                  </p>
                </div>
              </div>
              <div className="flex gap-3 text-sm">
                <div className="text-lg flex-shrink-0">✓</div>
                <div>
                  <p className="font-medium text-gray-900">Contact Data</p>
                  <p className="text-gray-600 text-xs">Green = has contact</p>
                </div>
              </div>
              <div className="flex gap-3 text-sm">
                <div className="text-lg flex-shrink-0">⚡</div>
                <div>
                  <p className="font-medium text-gray-900">Real-time Updates</p>
                  <p className="text-gray-600 text-xs">
                    Live progress tracking
                  </p>
                </div>
              </div>
              <div className="flex gap-3 text-sm">
                <div className="text-lg flex-shrink-0">💾</div>
                <div>
                  <p className="font-medium text-gray-900">Saved Results</p>
                  <p className="text-gray-600 text-xs">
                    Access anytime offline
                  </p>
                </div>
              </div>
            </div>

            {/* Quick Links */}
            <div className="mt-5 pt-5 border-t border-gray-200">
              <Link
                href="/"
                className="text-xs text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1 mb-2"
              >
                ← Restaurant Search
              </Link>
              <p className="text-xs text-gray-500">
                Switch to restaurant search mode for individual lookups
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
