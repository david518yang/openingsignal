"use client";

import { useState, useEffect } from "react";
import {
  X,
  Clock,
  CheckCircle,
  User,
  Users,
  Building,
  Mail,
  Phone,
  Linkedin,
} from "lucide-react";
import { Button } from "./ui/button";

interface ProgressStep {
  id: string;
  label: string;
  status: "pending" | "in_progress" | "completed";
  details?: string;
}

interface PeopleDiveModalProps {
  isOpen: boolean;
  onClose: () => void;
  entityName: string;
  address: string;
  results?: any;
  isLoading: boolean;
  error?: string;
}

export function PeopleDiveModal({
  isOpen,
  onClose,
  entityName,
  address,
  results,
  isLoading,
  error,
}: PeopleDiveModalProps) {
  const [elapsedTime, setElapsedTime] = useState<number>(0);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [progress, setProgress] = useState<ProgressStep[]>([]);
  const [streamingPeople, setStreamingPeople] = useState<any[]>([]);
  const [completedPeople, setCompletedPeople] = useState<Set<number>>(
    new Set()
  );
  const [activePeopleIndex, setActivePeopleIndex] = useState<number>(-1);

  useEffect(() => {
    if (isOpen && isLoading) {
      setStartTime(Date.now());
      setElapsedTime(0);
      setStreamingPeople([]);
      setCompletedPeople(new Set());
      setActivePeopleIndex(-1);

      const initialSteps: ProgressStep[] = [
        {
          id: "search",
          label: "Searching for entity in CA SOS",
          status: "in_progress",
        },
        {
          id: "agent",
          label: "Identifying filing agent",
          status: "pending",
        },
        {
          id: "extract",
          label: "Extracting people from documents",
          status: "pending",
        },
        {
          id: "synthesis",
          label: "Synthesizing findings",
          status: "pending",
        },
      ];
      setProgress(initialSteps);
    }
  }, [isOpen, isLoading]);

  // Update progress steps based on results
  useEffect(() => {
    if (results?.step) {
      const stepMap: { [key: string]: string } = {
        searching: "search",
        entity_found: "search",
        fetching_history: "agent",
        history_fetched: "agent",
        extracting_people: "extract",
        enriching_person: "extract",
        person_found: "extract",
        people_extraction_complete: "extract",
        complete: "synthesis",
      };

      const currentStepId = stepMap[results.step];

      setProgress((prev) =>
        prev.map((step) => {
          if (step.id === "search") {
            return {
              ...step,
              status: ["search", "entity_found"].includes(results.step)
                ? ("in_progress" as const)
                : ("completed" as const),
            };
          }
          if (step.id === "agent") {
            return {
              ...step,
              status: ["agent", "fetching_history", "history_fetched"].includes(
                results.step
              )
                ? ("in_progress" as const)
                : ["extract", "extraction_complete", "complete"].includes(
                    results.step
                  )
                ? ("completed" as const)
                : step.status,
            };
          }
          if (step.id === "extract") {
            return {
              ...step,
              status: [
                "extracting_people",
                "person_found",
                "people_extraction_complete",
              ].includes(results.step)
                ? ("in_progress" as const)
                : results.step === "complete"
                ? ("completed" as const)
                : step.status,
            };
          }
          if (step.id === "synthesis") {
            return {
              ...step,
              status:
                results.step === "complete"
                  ? ("completed" as const)
                  : step.status,
            };
          }
          return step;
        })
      );
    }
  }, [results?.step]);

  // Update streamed people when results change
  useEffect(() => {
    if (results?.people && Array.isArray(results.people)) {
      const newPeople = results.people;

      // Mark previously seen people as completed
      setCompletedPeople((prev) => {
        const updated = new Set(prev);
        for (let i = 0; i < newPeople.length - 1; i++) {
          updated.add(i);
        }
        return updated;
      });

      // Set active index to the last person
      setActivePeopleIndex(Math.max(0, newPeople.length - 1));
      setStreamingPeople(newPeople);
    }
  }, [results?.people]);

  // Timer to track elapsed time (stop when complete)
  useEffect(() => {
    if (startTime && isLoading && !results?.isComplete) {
      const interval = setInterval(() => {
        setElapsedTime(Math.floor((Date.now() - startTime) / 1000));
      }, 100);
      return () => clearInterval(interval);
    }
  }, [startTime, isLoading, results?.isComplete]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    if (mins > 0) {
      return `${mins}m ${secs}s`;
    }
    return `${secs}s`;
  };

  if (!isOpen) return null;

  const performance = results?.performance;
  const filingAgent = results?.filing_agent || {};
  const entity = results?.entity || {};
  const caSOSData = results?.ca_sos || {};
  const synthesis = results?.synthesis || {};
  const people = results?.people || [];

  // Debug logging
  if (results?.isComplete && isLoading) {
    console.log(
      "⚠️ MODAL DEBUG: isComplete=true but isLoading=true (should be false)"
    );
  }
  if (results?.isComplete) {
    console.log("✅ MODAL: Results are complete, should show results section");
    console.log("👥 PEOPLE DATA STRUCTURE:", {
      count: people.length,
      sample: people[0],
      hasEmail: people[0]?.email,
      hasPhone: people[0]?.phone_number,
      hasLinkedin: people[0]?.linkedin_url,
      hasApolloEnrichment: people[0]?.apollo_enrichment,
      allFields: Object.keys(people[0] || {}),
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col m-4">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b bg-gradient-to-r from-purple-50 to-pink-50">
          <div>
            <h2 className="text-lg font-bold text-gray-900">{entityName}</h2>
            <p className="text-sm text-gray-600">
              {address || "Entity Analysis"}
            </p>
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
          {isLoading || (results && !results.isComplete) ? (
            <div className="mb-8">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  People Analysis in Progress
                </h3>
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Clock className="w-4 h-4" />
                  <span>{formatTime(elapsedTime)}</span>
                </div>
              </div>

              <div className="space-y-3">
                {/* Progress Steps */}
                {progress.map((step) => (
                  <div key={step.id}>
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

                    {/* People display during extraction step */}
                    {step.id === "extract" &&
                      step.status === "in_progress" &&
                      streamingPeople.length > 0 && (
                        <div className="mt-3 px-3 py-3 bg-purple-50/50 rounded-lg border border-purple-100">
                          <div className="text-xs font-semibold text-purple-700 mb-2.5 flex items-center gap-2">
                            <div className="w-1.5 h-1.5 bg-purple-500 rounded-full animate-pulse" />
                            Finding people in real-time
                            <span className="ml-auto bg-purple-200 text-purple-900 px-2 py-0.5 rounded-full text-xs">
                              {streamingPeople.length} found
                            </span>
                          </div>
                          <div className="space-y-2">
                            {streamingPeople
                              .slice(0, Math.max(5, streamingPeople.length))
                              .map((person, idx) => {
                                const isCompleted = completedPeople.has(idx);
                                const isActive = idx === activePeopleIndex;

                                return (
                                  <div
                                    key={`${person.name}-${idx}`}
                                    className={`flex items-center gap-3 p-2 rounded-lg text-sm transition-all duration-300 ${
                                      isActive
                                        ? "bg-purple-100 border-2 border-purple-400 scale-105"
                                        : isCompleted
                                        ? "bg-green-50 border border-green-300"
                                        : "bg-white border border-purple-200 opacity-60"
                                    }`}
                                  >
                                    {/* Status indicator */}
                                    <div className="relative w-4 h-4 flex-shrink-0">
                                      {isActive ? (
                                        <div className="w-4 h-4 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
                                      ) : isCompleted ? (
                                        <div className="w-4 h-4 bg-green-500 rounded-full flex items-center justify-center">
                                          <svg
                                            className="w-2.5 h-2.5 text-white"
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
                                      ) : (
                                        <div className="w-4 h-4 rounded-full border-2 border-gray-300" />
                                      )}
                                    </div>

                                    {/* Person name and role */}
                                    <div className="flex-1 min-w-0">
                                      <p
                                        className={`text-sm font-medium truncate ${
                                          isActive
                                            ? "text-purple-900"
                                            : isCompleted
                                            ? "text-green-900"
                                            : "text-gray-700"
                                        }`}
                                      >
                                        {person.name}
                                      </p>
                                      {person.role && (
                                        <p
                                          className={`text-xs truncate ${
                                            isActive
                                              ? "text-purple-700"
                                              : isCompleted
                                              ? "text-green-700"
                                              : "text-gray-600"
                                          }`}
                                        >
                                          {person.role}
                                        </p>
                                      )}
                                    </div>

                                    {/* Loading indicator for active */}
                                    {isActive && (
                                      <div className="flex gap-0.5 flex-shrink-0">
                                        <div className="w-1 h-1 bg-purple-500 rounded-full animate-bounce" />
                                        <div
                                          className="w-1 h-1 bg-purple-500 rounded-full animate-bounce"
                                          style={{ animationDelay: "150ms" }}
                                        />
                                        <div
                                          className="w-1 h-1 bg-purple-500 rounded-full animate-bounce"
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
          ) : null}

          {/* Error Section */}
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-800">{error}</p>
            </div>
          )}

          {/* Results Section */}
          {results && (isLoading === false || results.isComplete) && (
            <div className="space-y-6">
              {/* Header with timing */}
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                  <CheckCircle className="w-6 h-6 text-green-500" />
                  People Analysis Complete
                </h3>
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
                      Entity Search
                    </p>
                    <p className="text-lg font-bold text-purple-900">
                      {performance.entity_search_seconds}s
                    </p>
                  </div>
                  <div className="p-3 bg-pink-50 rounded-lg border border-pink-200">
                    <p className="text-xs text-pink-600 font-semibold">
                      Agent Lookup
                    </p>
                    <p className="text-lg font-bold text-pink-900">
                      {performance.agent_lookup_seconds}s
                    </p>
                  </div>
                  <div className="p-3 bg-indigo-50 rounded-lg border border-indigo-200">
                    <p className="text-xs text-indigo-600 font-semibold">
                      People Extraction
                    </p>
                    <p className="text-lg font-bold text-indigo-900">
                      {performance.connections_analysis_seconds || "N/A"}s
                    </p>
                  </div>
                </div>
              )}

              {/* CA SOS Entity Information */}
              {(caSOSData.entity?.title || entity.entity_name) && (
                <div className="p-5 bg-blue-50 rounded-lg border border-blue-200">
                  <h4 className="text-sm font-bold text-blue-900 flex items-center gap-2 mb-4">
                    <Building className="w-4 h-4" />
                    Business Entity
                  </h4>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-sm text-blue-700 font-medium">
                        Entity Name:
                      </span>
                      <span className="text-sm text-blue-600">
                        {caSOSData.entity?.title || entity.entity_name}
                      </span>
                    </div>
                    {(caSOSData.entity?.entity_type || entity.entity_type) && (
                      <div className="flex justify-between">
                        <span className="text-sm text-blue-700 font-medium">
                          Type:
                        </span>
                        <span className="text-sm text-blue-600">
                          {caSOSData.entity?.entity_type || entity.entity_type}
                        </span>
                      </div>
                    )}
                    {(caSOSData.entity?.status || entity.status) && (
                      <div className="flex justify-between">
                        <span className="text-sm text-blue-700 font-medium">
                          Status:
                        </span>
                        <span className="text-sm text-blue-600">
                          {caSOSData.entity?.status || entity.status}
                        </span>
                      </div>
                    )}
                    {caSOSData.entity?.initial_filing_date && (
                      <div className="flex justify-between">
                        <span className="text-sm text-blue-700 font-medium">
                          Filed:
                        </span>
                        <span className="text-sm text-blue-600">
                          {caSOSData.entity.initial_filing_date}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* CA SOS Filing Agent Information */}
              {(caSOSData.filing_agent?.name || filingAgent.name) && (
                <div className="p-5 bg-green-50 rounded-lg border border-green-200">
                  <h4 className="text-sm font-bold text-green-900 flex items-center gap-2 mb-4">
                    <User className="w-4 h-4" />
                    Registered Agent
                  </h4>
                  <div className="space-y-2">
                    <p className="text-sm font-bold text-green-800">
                      {caSOSData.filing_agent?.name || filingAgent.name}
                    </p>
                    {filingAgent.title && (
                      <p className="text-sm text-green-600">
                        {filingAgent.title}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* People Found in CA SOS Records */}
              {people && people.length > 0 && (
                <div className="p-5 bg-amber-50 rounded-lg border border-amber-200">
                  <h4 className="text-sm font-bold text-amber-900 flex items-center gap-2 mb-4">
                    <Users className="w-4 h-4" />
                    People Found in Records
                    <span className="text-xs ml-auto bg-amber-200 text-amber-900 px-2 py-1 rounded-full">
                      {people.length}
                    </span>
                  </h4>
                  <div className="space-y-3">
                    {people.map((person: any, idx: number) => (
                      <div
                        key={idx}
                        className="p-4 bg-white rounded border border-amber-100 hover:border-amber-300 transition-colors"
                      >
                        {/* Name and Confidence */}
                        <div className="flex items-start justify-between gap-3 mb-3">
                          <div>
                            <p className="text-sm font-bold text-amber-900">
                              {person.name}
                            </p>
                            <p className="text-xs text-amber-700 mt-1">
                              <span className="font-medium">Role:</span>{" "}
                              {person.role}
                            </p>
                            {person.source_document && (
                              <p className="text-xs text-amber-600 mt-1">
                                <span className="font-medium">Document:</span>{" "}
                                {person.source_document}
                              </p>
                            )}
                          </div>
                          <span
                            className={`flex-shrink-0 px-2 py-1 text-xs font-medium rounded-full ${
                              person.confidence === "High"
                                ? "bg-green-100 text-green-800"
                                : person.confidence === "Medium"
                                ? "bg-yellow-100 text-yellow-800"
                                : "bg-gray-100 text-gray-800"
                            }`}
                          >
                            {person.confidence || "Unknown"}
                          </span>
                        </div>

                        {/* Apollo Enrichment Data */}
                        {(() => {
                          // Check both top-level and nested apollo_enrichment fields
                          const enrichment = person.apollo_enrichment || person;
                          const hasEnrichment =
                            person.email ||
                            person.phone_number ||
                            person.linkedin_url ||
                            person.personal_emails?.length > 0 ||
                            person.phone_numbers?.length > 0 ||
                            enrichment.email ||
                            enrichment.phone_number ||
                            enrichment.linkedin_url ||
                            enrichment.personal_emails?.length > 0 ||
                            enrichment.phone_numbers?.length > 0;

                          if (!hasEnrichment) return null;

                          return (
                            <div className="border-t border-amber-100 pt-3 mt-3 space-y-2">
                              {/* Email */}
                              {(person.email || enrichment.email) && (
                                <div className="flex items-center gap-2 text-xs">
                                  <Mail className="w-3 h-3 text-blue-600 flex-shrink-0" />
                                  <a
                                    href={`mailto:${
                                      person.email || enrichment.email
                                    }`}
                                    className="text-blue-600 hover:underline truncate"
                                    title={person.email || enrichment.email}
                                  >
                                    {person.email || enrichment.email}
                                  </a>
                                </div>
                              )}

                              {/* Personal Emails */}
                              {(person.personal_emails?.length > 0 ||
                                enrichment.personal_emails?.length > 0) && (
                                <div className="flex items-start gap-2 text-xs">
                                  <Mail className="w-3 h-3 text-blue-500 flex-shrink-0 mt-0.5" />
                                  <div className="flex-1">
                                    {(
                                      person.personal_emails ||
                                      enrichment.personal_emails ||
                                      []
                                    ).map((email: string, eidx: number) => (
                                      <a
                                        key={eidx}
                                        href={`mailto:${email}`}
                                        className="text-blue-600 hover:underline block truncate"
                                        title={email}
                                      >
                                        {email}
                                      </a>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {/* Phone Number */}
                              {(person.phone_number ||
                                enrichment.phone_number) && (
                                <div className="flex items-center gap-2 text-xs">
                                  <Phone className="w-3 h-3 text-green-600 flex-shrink-0" />
                                  <a
                                    href={`tel:${
                                      person.phone_number ||
                                      enrichment.phone_number
                                    }`}
                                    className="text-green-600 hover:underline"
                                    title={
                                      person.phone_number ||
                                      enrichment.phone_number
                                    }
                                  >
                                    {person.phone_number ||
                                      enrichment.phone_number}
                                  </a>
                                </div>
                              )}

                              {/* Phone Numbers Array */}
                              {(person.phone_numbers?.length > 0 ||
                                enrichment.phone_numbers?.length > 0) && (
                                <div className="flex items-start gap-2 text-xs">
                                  <Phone className="w-3 h-3 text-green-500 flex-shrink-0 mt-0.5" />
                                  <div className="flex-1">
                                    {(
                                      person.phone_numbers ||
                                      enrichment.phone_numbers ||
                                      []
                                    ).map((phone: any, pidx: number) => {
                                      // Handle both string and object formats
                                      const phoneStr = typeof phone === 'string'
                                        ? phone
                                        : (typeof phone === 'object' && phone?.number ? String(phone.number) : '');
                                      if (!phoneStr) return null;
                                      return (
                                      <a
                                        key={pidx}
                                        href={`tel:${phoneStr}`}
                                        className="text-green-600 hover:underline block"
                                        title={phoneStr}
                                      >
                                        {phoneStr}
                                      </a>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}

                              {/* LinkedIn */}
                              {(person.linkedin_url ||
                                enrichment.linkedin_url) && (
                                <div className="flex items-center gap-2 text-xs">
                                  <Linkedin className="w-3 h-3 text-blue-700 flex-shrink-0" />
                                  <a
                                    href={
                                      person.linkedin_url ||
                                      enrichment.linkedin_url
                                    }
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-blue-700 hover:underline truncate"
                                    title={
                                      person.linkedin_url ||
                                      enrichment.linkedin_url
                                    }
                                  >
                                    LinkedIn Profile
                                  </a>
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* AI Synthesis */}
              {synthesis.summary && (
                <div className="p-5 bg-pink-50 rounded-lg border border-pink-200">
                  <h4 className="text-sm font-bold text-pink-900 mb-3">
                    📊 People Insights
                  </h4>
                  <p className="text-sm text-pink-800 leading-relaxed">
                    {synthesis.summary}
                  </p>
                  {synthesis.key_findings &&
                    synthesis.key_findings.length > 0 && (
                      <div className="mt-4 pt-4 border-t border-pink-200">
                        <p className="text-sm font-medium text-pink-900 mb-2">
                          Key Findings:
                        </p>
                        <ul className="space-y-1">
                          {synthesis.key_findings.map(
                            (finding: any, idx: number) => {
                              // Handle both string and object formats
                              const text = typeof finding === 'string'
                                ? finding
                                : finding.notes || '';
                              const attribution = typeof finding === 'object' && finding.person_name
                                ? ` (${finding.person_name})`
                                : '';

                              return (
                                <li
                                  key={idx}
                                  className="text-sm text-pink-700 flex items-start gap-2"
                                >
                                  <span className="text-pink-500 mt-0.5">•</span>
                                  {text}{attribution}
                                </li>
                              );
                            }
                          )}
                        </ul>
                      </div>
                    )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t p-4 flex justify-end gap-3 bg-gray-50">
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
