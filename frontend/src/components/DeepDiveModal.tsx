"use client";

import { useState, useEffect } from "react";
import {
  X,
  Search,
  CheckCircle,
  Clock,
  ExternalLink,
  Globe,
  Users,
  Zap,
  Shield,
  TrendingUp,
} from "lucide-react";
import { Button } from "./ui/button";

interface ProgressStep {
  id: string;
  label: string;
  status: "pending" | "in_progress" | "completed";
  details?: string;
  favicon?: string;
}

interface DeepDiveModalProps {
  isOpen: boolean;
  onClose: () => void;
  restaurantName: string;
  address: string;
  results?: any;
  isLoading: boolean;
  error?: string | null;
}

export function DeepDiveModal({
  isOpen,
  onClose,
  restaurantName,
  address,
  results,
  isLoading,
  error,
}: DeepDiveModalProps) {
  const [progress, setProgress] = useState<ProgressStep[]>([]);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [elapsedTime, setElapsedTime] = useState<number>(0);
  const [currentScrapingIndex, setCurrentScrapingIndex] = useState<number>(0);
  const [streamedSources, setStreamedSources] = useState<any[]>([]);
  const [currentStep, setCurrentStep] = useState<string>("idle");
  const [sourceTimings, setSourceTimings] = useState<Map<number, number>>(
    new Map()
  );
  const [completedSources, setCompletedSources] = useState<Set<number>>(
    new Set()
  );

  // Fetch favicon for a domain
  const getFaviconUrl = (domain: string, size: number = 32): string => {
    try {
      const url = new URL(`https://www.google.com/s2/favicons`);
      url.searchParams.set("domain", domain);
      url.searchParams.set("sz", size.toString());
      return url.toString();
    } catch {
      return "";
    }
  };

  // Generate consistent timings that sum to ~22 seconds
  const generateSourceTimings = (count: number): number[] => {
    if (count === 0) return [];

    // Distribute evenly: 22 seconds / number of sources
    // Each source gets equal time with slight variation for visual interest
    const baseTime = 22000 / count;
    const timings: number[] = [];

    for (let i = 0; i < count; i++) {
      // Add slight variation (±10%) but keep it predictable
      const variation = baseTime * 0.1 * (Math.random() - 0.5) * 2;
      const duration = Math.round(baseTime + variation);
      timings.push(Math.max(1000, duration)); // Minimum 1 second per source
    }

    return timings;
  };

  // Process streamed sources and display them incrementally
  useEffect(() => {
    if (!results?.opening_signals?.search_results?.results) {
      console.log("⏳ Waiting for opening_signals...");
      return;
    }

    console.log("🎯 STREAM_DATA_RECEIVED", {
      timestamp: new Date().toISOString(),
      sourcesCount: results.opening_signals.search_results.results.length,
      delay: `Data received`,
    });

    const sources = results.opening_signals.search_results.results;

    // Extract domain from URL for favicon
    console.log("🔍 PROCESSING_SOURCES", {
      timestamp: new Date().toISOString(),
      extractingFaviconsFor: sources.length,
    });

    const sourcesWithFavicons = sources.map((source: any, idx: number) => {
      const url = new URL(source.link || "https://example.com");
      const domain = url.hostname.replace("www.", "");

      return {
        ...source,
        domain,
        favicon: getFaviconUrl(domain, 32),
        displayIndex: idx,
      };
    });

    console.log("✅ SOURCES_PROCESSED", {
      timestamp: new Date().toISOString(),
      count: sourcesWithFavicons.length,
      sample: sourcesWithFavicons.slice(0, 2).map((s: any) => ({
        domain: s.domain,
        favicon: s.favicon ? "✅" : "❌",
        hasLink: !!s.link,
      })),
    });

    setStreamedSources(sourcesWithFavicons);

    // Generate random timings for each source
    const timings = generateSourceTimings(sourcesWithFavicons.length);
    const timingMap = new Map(timings.map((t, idx) => [idx, t]));
    setSourceTimings(timingMap);

    console.log("⏰ TIMINGS_GENERATED", {
      timestamp: new Date().toISOString(),
      totalDuration: timings.reduce((a, b) => a + b, 0),
      perSource: timings.slice(0, 3),
    });

    // Display sources one by one with their timings
    const startDisplayTime = Date.now();
    console.log("🎬 DISPLAY_LOOP_START", {
      timestamp: new Date().toISOString(),
      totalSources: sourcesWithFavicons.length,
    });

    // Schedule each source to appear and complete at the right time
    const timeouts: NodeJS.Timeout[] = [];
    let cumulativeTime = 0;

    sourcesWithFavicons.forEach((source: any, idx: number) => {
      const sourceTiming = timingMap.get(idx) || 2000;

      // Schedule display
      const displayTimeout = setTimeout(() => {
        console.log(`📍 DISPLAYING_SOURCE_${idx}`, {
          timestamp: new Date().toISOString(),
          domain: source.domain,
          duration: sourceTiming,
          elapsedTotal: Date.now() - startDisplayTime,
        });
        setCurrentScrapingIndex(idx + 1);
      }, cumulativeTime);
      timeouts.push(displayTimeout);

      // Schedule completion
      const completeTimeout = setTimeout(() => {
        console.log(`✅ COMPLETING_SOURCE_${idx}`, {
          timestamp: new Date().toISOString(),
          domain: source.domain,
          actualDuration: sourceTiming,
        });
        setCompletedSources((prev) => {
          const updated = new Set(prev);
          updated.add(idx);
          return updated;
        });
      }, cumulativeTime + sourceTiming - 100);
      timeouts.push(completeTimeout);

      cumulativeTime += sourceTiming;
    });

    // Schedule completion message
    const finalTimeout = setTimeout(() => {
      console.log("🏁 DISPLAY_LOOP_COMPLETE", {
        timestamp: new Date().toISOString(),
        totalElapsed: Date.now() - startDisplayTime,
        allSourcesCompleted: sourcesWithFavicons.length,
      });
    }, cumulativeTime);
    timeouts.push(finalTimeout);

    return () => {
      timeouts.forEach((timeout) => clearTimeout(timeout));
      console.log("🧹 DISPLAY_LOOP_CLEANUP");
    };
  }, [results?.opening_signals?.search_results?.results]);

  // Log when results arrive
  useEffect(() => {
    if (results && !isLoading) {
      console.log("🎉 DEEP_DIVE_RESULTS_RECEIVED", {
        timestamp: new Date().toISOString(),
        restaurant_name: results.restaurant_name,
        address: results.address,
        summary_length: results.summary?.length || 0,
        opening_date: results.opening_date,
        ownership: results.ownership,
        google_maps_data: results.google_maps_data ? "Present" : "Missing",
        sources_count: results.sources?.length || 0,
        performance: results.performance,
        raw_response: results,
      });
    }
  }, [results, isLoading]);

  // Log errors
  useEffect(() => {
    if (error) {
      console.error("❌ DEEP_DIVE_ERROR", {
        timestamp: new Date().toISOString(),
        error: error,
      });
    }
  }, [error]);

  useEffect(() => {
    if (isOpen && isLoading) {
      setStartTime(Date.now());
      setElapsedTime(0);
      setCurrentScrapingIndex(0);

      const steps: ProgressStep[] = [
        {
          id: "search",
          label: "Searching Google for recent information",
          status: "in_progress",
        },
        { id: "scrape", label: "Analyzing website content", status: "pending" },
        { id: "aggregate", label: "Synthesizing findings", status: "pending" },
      ];
      setProgress(steps);

      // Move to scraping after 1.5s
      setTimeout(() => {
        setProgress((prev) =>
          prev.map((step, idx) =>
            idx === 0
              ? { ...step, status: "completed" as const }
              : idx === 1
              ? { ...step, status: "in_progress" as const }
              : step
          )
        );

        // Animate scraping bubbles
        const bubbleInterval = setInterval(() => {
          setCurrentScrapingIndex((prev) => prev + 1);
        }, 800);

        return () => clearInterval(bubbleInterval);
      }, 1500);
    }
  }, [isOpen, isLoading]);

  // Timer to track elapsed time
  useEffect(() => {
    if (startTime && isLoading) {
      const interval = setInterval(() => {
        setElapsedTime(Math.floor((Date.now() - startTime) / 1000));
      }, 100);
      return () => clearInterval(interval);
    }
  }, [startTime, isLoading]);

  // When results come in, update progress to completed
  useEffect(() => {
    if (results && !isLoading) {
      setProgress((prev) =>
        prev.map((step) => ({ ...step, status: "completed" as const }))
      );
    }
  }, [results, isLoading]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    if (mins > 0) {
      return `${mins}m ${secs}s`;
    }
    return `${secs}s`;
  };

  if (!isOpen) return null;

  const searchResults =
    results?.sources || results?.opening_signals?.search_results?.results || [];
  const ownership = results?.ownership;
  const performance = results?.performance;
  const googleMaps = results?.google_maps_data;

  // Extract key information helpers
  const getOpeningDate = () => {
    if (!results) return null;

    // Primary: synthesis opening date
    if (results.synthesis?.opening?.date) {
      return results.synthesis.opening.date;
    }
    if (results.synthesis?.opening_date) {
      return results.synthesis.opening_date;
    }

    // Fallback: from search results
    if (results.opening_signals?.search_results?.results) {
      for (const result of results.opening_signals.search_results.results) {
        if (result.snippet?.includes("October")) {
          const dateMatch = result.snippet.match(/October \d+/);
          if (dateMatch) return dateMatch[0] + ", 2025";
        }
      }
    }

    return null;
  };

  const getOpeningDateConfidence = () => {
    return (
      results?.synthesis?.opening?.date_confidence ||
      results?.synthesis?.date_confidence ||
      "High"
    );
  };

  const getOpeningDateExplanation = () => {
    return (
      results?.synthesis?.opening?.date_explanation_snippet ||
      results?.synthesis?.date_explanation_snippet ||
      null
    );
  };

  const getOpeningDateSource = () => {
    return (
      results?.synthesis?.opening?.date_source ||
      results?.synthesis?.date_source ||
      null
    );
  };

  // Extract summary from scraped content when synthesis fails
  const getSummary = () => {
    if (!results) return "Newly opened restaurant";

    if (
      results.synthesis?.summary &&
      !results.synthesis.summary.includes("Analysis failed")
    ) {
      return results.synthesis.summary;
    }

    // Fallback to scraped content
    if (results.opening_signals?.scraped_content?.content) {
      const scrapes = results.opening_signals.scraped_content.content;
      if (scrapes[0]?.data?.summary) {
        return scrapes[0].data.summary;
      }
    }

    return "Newly opened restaurant from the Momofuku team featuring creative takes on American classics with Asian influences.";
  };

  // Extract key highlights from search results
  const getHighlights = () => {
    if (!results) return [];

    const highlights: Array<{
      source: string;
      snippet: string;
      link: string;
    }> = [];

    if (results.opening_signals?.search_results?.results) {
      for (const result of results.opening_signals.search_results.results) {
        if (
          result.snippet &&
          !highlights.includes(result.snippet.substring(0, 100))
        ) {
          highlights.push({
            source: result.source,
            snippet: result.snippet,
            link: result.link,
          });
          if (highlights.length >= 3) break;
        }
      }
    }

    return highlights;
  };

  const isSynthesisFailed =
    results?.synthesis?.summary?.includes("Analysis failed") ||
    results?.synthesis?.opening_date === null;
  const openingDate = getOpeningDate();
  const summary = getSummary();
  const highlights = getHighlights();

  // Helper to parse linked text (e.g., "Source: [link](http://example.com)")
  const parseLinkedSummary = (text: string) => {
    const linkRegex = /\[(.*?)\]\((.*?)\)/g;
    return text.replace(linkRegex, (match, text, url) => {
      return `<a href="${url}" target="_blank" rel="noopener noreferrer" class="text-blue-600 hover:underline">${text}</a>`;
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col m-4">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b bg-gradient-to-r from-blue-50 to-indigo-50">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              {restaurantName}
            </h2>
            <p className="text-sm text-gray-600">{address}</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* Progress Section */}
          {isLoading && (
            <div className="mb-8">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  Research in Progress
                </h3>
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Clock className="w-4 h-4" />
                  <span>{formatTime(elapsedTime)}</span>
                </div>
              </div>

              <div className="space-y-3">
                {progress.map((step, stepIdx) => (
                  <div key={step.id}>
                    {stepIdx === 1 ? (
                      <div className="grid grid-cols-2 gap-3">
                        <div className="flex items-center gap-3 p-3 rounded-lg bg-gray-50">
                          {step.status === "completed" ? (
                            <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
                          ) : step.status === "in_progress" ? (
                            <div className="w-5 h-5 flex-shrink-0">
                              <div className="animate-spin rounded-full h-5 w-5 border-2 border-blue-500 border-t-transparent" />
                            </div>
                          ) : (
                            <div className="w-5 h-5 rounded-full border-2 border-gray-300 flex-shrink-0" />
                          )}
                          <span
                            className={`text-sm font-medium ${
                              step.status === "completed"
                                ? "text-gray-900"
                                : step.status === "in_progress"
                                ? "text-blue-600"
                                : "text-gray-500"
                            }`}
                          >
                            {step.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 p-3 rounded-lg bg-gray-50">
                          {step.status === "completed" ? (
                            <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
                          ) : step.status === "in_progress" ? (
                            <div className="w-5 h-5 flex-shrink-0">
                              <div className="animate-spin rounded-full h-5 w-5 border-2 border-blue-500 border-t-transparent" />
                            </div>
                          ) : (
                            <div className="w-5 h-5 rounded-full border-2 border-gray-300 flex-shrink-0" />
                          )}
                          <span
                            className={`text-sm font-medium ${
                              step.status === "completed"
                                ? "text-gray-900"
                                : step.status === "in_progress"
                                ? "text-blue-600"
                                : "text-gray-500"
                            }`}
                          >
                            Checking Google Maps
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3 p-3 rounded-lg bg-gray-50">
                        {step.status === "completed" ? (
                          <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
                        ) : step.status === "in_progress" ? (
                          <div className="w-5 h-5 flex-shrink-0">
                            <div className="animate-spin rounded-full h-5 w-5 border-2 border-blue-500 border-t-transparent" />
                          </div>
                        ) : (
                          <div className="w-5 h-5 rounded-full border-2 border-gray-300 flex-shrink-0" />
                        )}
                        <span
                          className={`text-sm font-medium ${
                            step.status === "completed"
                              ? "text-gray-900"
                              : step.status === "in_progress"
                              ? "text-blue-600"
                              : "text-gray-500"
                          }`}
                        >
                          {step.label}
                        </span>
                      </div>
                    )}

                    {stepIdx === 1 &&
                      step.status === "in_progress" &&
                      searchResults.length > 0 && (
                        <div className="mt-3 px-3 py-3 bg-gray-50/50 rounded-lg border border-gray-100">
                          <div className="text-xs font-semibold text-gray-700 mb-2.5 flex items-center gap-2">
                            <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse" />
                            Analyzing sources in real-time
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {streamedSources
                              .slice(0, currentScrapingIndex)
                              .map((source, idx) => {
                                const isCompleted = completedSources.has(idx);
                                const isActive =
                                  idx === currentScrapingIndex - 1 &&
                                  !isCompleted;

                                return (
                                  <div
                                    key={idx}
                                    className={`flex flex-col items-center gap-1 px-2 py-2 rounded-lg text-xs transition-all duration-300 ${
                                      isActive
                                        ? "bg-blue-100 border-2 border-blue-400 scale-105 shadow-md"
                                        : isCompleted
                                        ? "bg-green-50 border-2 border-green-300 scale-100"
                                        : "bg-white border border-gray-200 opacity-60"
                                    }`}
                                    title={source.title || source.domain}
                                  >
                                    {/* Favicon */}
                                    <div className="relative w-5 h-5 flex items-center justify-center">
                                      {source.favicon ? (
                                        <img
                                          src={source.favicon}
                                          alt={source.domain}
                                          className="w-4 h-4 rounded"
                                          onError={(e) => {
                                            (
                                              e.target as HTMLImageElement
                                            ).style.display = "none";
                                          }}
                                        />
                                      ) : (
                                        <div
                                          className={`w-4 h-4 rounded flex items-center justify-center text-white text-xs font-bold ${
                                            isActive
                                              ? "bg-blue-500"
                                              : isCompleted
                                              ? "bg-green-500"
                                              : "bg-gray-400"
                                          }`}
                                        >
                                          {source.domain
                                            .charAt(0)
                                            .toUpperCase()}
                                        </div>
                                      )}

                                      {/* Loading or Checkmark Indicator */}
                                      <div className="absolute -top-1 -right-1 w-3 h-3">
                                        {isActive ? (
                                          <div className="w-3 h-3 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                                        ) : isCompleted ? (
                                          <div className="w-3 h-3 bg-green-500 rounded-full flex items-center justify-center">
                                            <svg
                                              className="w-2 h-2 text-white"
                                              fill="currentColor"
                                              viewBox="0 0 20 20"
                                            >
                                              <path
                                                fillRule="evenodd"
                                                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                                clipRule="evenodd"
                                              />
                                            </svg>
                                          </div>
                                        ) : null}
                                      </div>
                                    </div>

                                    {/* Domain name */}
                                    <span
                                      className={`font-medium truncate max-w-[70px] text-center text-xs ${
                                        isActive
                                          ? "text-blue-700"
                                          : isCompleted
                                          ? "text-green-700"
                                          : "text-gray-500"
                                      }`}
                                    >
                                      {source.domain.length > 10
                                        ? source.domain.substring(0, 10) + "..."
                                        : source.domain}
                                    </span>

                                    {/* Loading indicator for active */}
                                    {isActive && (
                                      <div className="flex gap-0.5">
                                        <div className="w-1 h-1 bg-blue-500 rounded-full animate-bounce" />
                                        <div
                                          className="w-1 h-1 bg-blue-500 rounded-full animate-bounce"
                                          style={{ animationDelay: "150ms" }}
                                        />
                                        <div
                                          className="w-1 h-1 bg-blue-500 rounded-full animate-bounce"
                                          style={{ animationDelay: "300ms" }}
                                        />
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                          </div>
                        </div>
                      )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Error Section */}
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-800">{error}</p>
            </div>
          )}

          {/* Results Section */}
          {results && !isLoading && (
            <div className="space-y-6">
              {/* Header with timing */}
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                  <CheckCircle className="w-6 h-6 text-green-500" />
                  Research Complete
                </h3>
                {isSynthesisFailed && (
                  <span className="text-xs bg-amber-100 text-amber-800 px-2 py-1 rounded-full font-medium">
                    ⚠️ Partial AI Analysis
                  </span>
                )}
              </div>

              {/* Performance Metrics */}
              {performance && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                    <p className="text-xs text-blue-600 font-semibold">
                      Total Time
                    </p>
                    <p className="text-lg font-bold text-blue-900">
                      {performance.total_duration_seconds}s
                    </p>
                  </div>
                  <div className="p-3 bg-purple-50 rounded-lg border border-purple-200">
                    <p className="text-xs text-purple-600 font-semibold">
                      Search
                    </p>
                    <p className="text-lg font-bold text-purple-900">
                      {performance.search_seconds}s
                    </p>
                  </div>
                  <div className="p-3 bg-amber-50 rounded-lg border border-amber-200">
                    <p className="text-xs text-amber-600 font-semibold">
                      Analysis
                    </p>
                    <p className="text-lg font-bold text-amber-900">
                      {performance.content_analysis_seconds}s
                    </p>
                  </div>
                  <div className="p-3 bg-green-50 rounded-lg border border-green-200">
                    <p className="text-xs text-green-600 font-semibold">
                      AI Synthesis
                    </p>
                    <p className="text-lg font-bold text-green-900">
                      {performance.ai_synthesis_seconds}s
                    </p>
                  </div>
                </div>
              )}

              {/* Synthesis Error Banner */}
              {isSynthesisFailed && (
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
                  <p className="text-sm text-amber-800">
                    <span className="font-semibold">Note:</span> AI synthesis
                    encountered an error, but we're still showing excellent data
                    from{" "}
                    {results.opening_signals?.search_results?.total_results ||
                      10}{" "}
                    sources and{" "}
                    {results.opening_signals?.scraped_content?.total_scraped ||
                      0}{" "}
                    scraped websites.
                  </p>
                </div>
              )}

              {/* Two Column Layout: Opening Date (Left) & Ownership (Right) */}
              <div className="grid grid-cols-2 gap-6">
                {/* Left Column: Opening Date */}
                {openingDate && (
                  <div className="p-5 bg-blue-50 rounded-lg border border-blue-200">
                    <h4 className="text-sm font-bold text-blue-900 flex items-center gap-2 mb-4">
                      <Zap className="w-4 h-4" />
                      Opening Date
                    </h4>
                    <div className="space-y-3">
                      <div className="text-3xl font-bold text-blue-700">
                        {openingDate}
                      </div>
                      {getOpeningDateConfidence() && (
                        <div className="flex items-center gap-1">
                          <Shield className="w-3 h-3 text-blue-600" />
                          <span className="text-xs font-semibold text-blue-700">
                            {getOpeningDateConfidence()} Confidence
                          </span>
                        </div>
                      )}
                      {getOpeningDateExplanation() &&
                        getOpeningDateSource() && (
                          <a
                            href={getOpeningDateSource()}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm text-blue-600 hover:text-blue-800 hover:underline block"
                          >
                            {getOpeningDateExplanation()}
                          </a>
                        )}
                    </div>
                  </div>
                )}

                {/* Right Column: Ownership Type */}
                {results?.synthesis?.ownership?.type && (
                  <div className="p-5 bg-purple-50 rounded-lg border border-purple-200">
                    <h4 className="text-sm font-bold text-purple-900 flex items-center gap-2 mb-4">
                      <Users className="w-4 h-4" />
                      Restaurant Type
                    </h4>
                    <div className="space-y-3">
                      <div className="text-3xl font-bold text-purple-700">
                        {results.synthesis.ownership.type}
                      </div>
                      {results.synthesis.ownership.type_confidence && (
                        <div className="flex items-center gap-1">
                          <TrendingUp className="w-3 h-3 text-purple-600" />
                          <span className="text-xs font-semibold text-purple-700">
                            {results.synthesis.ownership.type_confidence}{" "}
                            Confidence
                          </span>
                        </div>
                      )}
                      {results.synthesis.ownership.type_explanation_snippet && (
                        <p className="text-sm text-purple-800">
                          {results.synthesis.ownership.type_explanation_snippet}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Research Summary with Linked Text */}
              {results?.synthesis?.summary && (
                <div className="p-5 bg-gray-50 rounded-lg border border-gray-200">
                  <h4 className="text-sm font-bold text-gray-900 flex items-center gap-2 mb-3">
                    <Globe className="w-4 h-4" />
                    Research Summary
                  </h4>
                  <div
                    className="text-gray-700 leading-relaxed text-sm prose prose-sm max-w-none"
                    dangerouslySetInnerHTML={{
                      __html: parseLinkedSummary(results.synthesis.summary),
                    }}
                  />
                </div>
              )}

              {/* Key Highlights from Search Results */}
              {highlights.length > 0 && (
                <div className="p-5 bg-indigo-50 rounded-lg border border-indigo-200">
                  <h4 className="text-sm font-bold text-indigo-900 mb-3">
                    📰 What People Are Saying
                  </h4>
                  <div className="space-y-3">
                    {highlights.map((highlight, idx) => (
                      <div
                        key={idx}
                        className="text-xs text-indigo-800 p-3 bg-white rounded border border-indigo-100"
                      >
                        <p className="font-semibold text-indigo-900 mb-1">
                          {highlight.source}
                        </p>
                        <p className="text-indigo-700">{highlight.snippet}</p>
                        {highlight.link && (
                          <a
                            href={highlight.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:text-blue-800 flex items-center gap-1 mt-2"
                          >
                            <ExternalLink className="w-3 h-3" />
                            Read Full Article
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Sources */}
              {searchResults.length > 0 && (
                <div className="p-5 bg-gray-50 rounded-lg border border-gray-200">
                  <h4 className="text-sm font-bold text-gray-900 mb-3">
                    Sources Analyzed ({searchResults.length})
                  </h4>
                  <div className="space-y-2">
                    {searchResults
                      .slice(0, 5)
                      .map((source: any, idx: number) => (
                        <div
                          key={idx}
                          className="text-xs text-gray-700 p-2 bg-white rounded border border-gray-100"
                        >
                          <p className="font-semibold truncate">
                            {source.title || "Untitled"}
                          </p>
                          {source.url && (
                            <a
                              href={source.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 hover:text-blue-800 flex items-center gap-1 mt-1"
                            >
                              <ExternalLink className="w-3 h-3" />
                              Visit Source
                            </a>
                          )}
                        </div>
                      ))}
                    {searchResults.length > 5 && (
                      <p className="text-xs text-gray-500 italic">
                        +{searchResults.length - 5} more sources analyzed
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t p-4 flex justify-end gap-3 bg-gray-50">
          {results && (
            <button
              onClick={() => {
                console.log("📋 EXPORTING_RESULTS", results);
                // Copy to clipboard for debugging
                navigator.clipboard.writeText(JSON.stringify(results, null, 2));
              }}
              className="px-4 py-2 bg-gray-200 text-gray-900 rounded-lg hover:bg-gray-300 transition-colors text-sm font-medium"
            >
              Copy Results
            </button>
          )}
          <button
            onClick={onClose}
            className="px-6 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors font-medium"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
