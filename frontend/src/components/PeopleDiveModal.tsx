"use client";

import { useState, useEffect } from "react";
import {
  X,
  Clock,
  CheckCircle,
  User,
  Building,
  Link as LinkIcon,
  ExternalLink,
  Mail,
  Phone,
  Briefcase,
} from "lucide-react";
import { Button } from "./ui/button";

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

  useEffect(() => {
    if (isOpen && isLoading) {
      setStartTime(Date.now());
      setElapsedTime(0);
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
  const connections = results?.connections || {};
  const synthesis = results?.synthesis || {};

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
          {isLoading && (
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
                {/* Step 1: Entity Search */}
                <div className="flex items-center gap-3 p-3 rounded-lg bg-gray-50">
                  <div className="w-5 h-5 flex-shrink-0">
                    <div className="animate-spin rounded-full h-5 w-5 border-2 border-purple-500 border-t-transparent" />
                  </div>
                  <span className="text-sm font-medium text-purple-600">
                    Searching for entity information
                  </span>
                </div>

                {/* Step 2: Agent Lookup */}
                <div className="flex items-center gap-3 p-3 rounded-lg bg-gray-50">
                  <div className="w-5 h-5 rounded-full border-2 border-gray-300 flex-shrink-0" />
                  <span className="text-sm font-medium text-gray-500">
                    Looking up filing agent profile
                  </span>
                </div>

                {/* Step 3: Connections */}
                <div className="flex items-center gap-3 p-3 rounded-lg bg-gray-50">
                  <div className="w-5 h-5 rounded-full border-2 border-gray-300 flex-shrink-0" />
                  <span className="text-sm font-medium text-gray-500">
                    Analyzing business connections
                  </span>
                </div>

                {/* Step 4: Synthesis */}
                <div className="flex items-center gap-3 p-3 rounded-lg bg-gray-50">
                  <div className="w-5 h-5 rounded-full border-2 border-gray-300 flex-shrink-0" />
                  <span className="text-sm font-medium text-gray-500">
                    Synthesizing insights
                  </span>
                </div>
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
                      Connections
                    </p>
                    <p className="text-lg font-bold text-indigo-900">
                      {performance.connections_analysis_seconds}s
                    </p>
                  </div>
                </div>
              )}

              {/* Entity Information */}
              {entity.entity_name && (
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
                        {entity.entity_name}
                      </span>
                    </div>
                    {entity.entity_type && (
                      <div className="flex justify-between">
                        <span className="text-sm text-blue-700 font-medium">
                          Type:
                        </span>
                        <span className="text-sm text-blue-600">
                          {entity.entity_type}
                        </span>
                      </div>
                    )}
                    {entity.status && (
                      <div className="flex justify-between">
                        <span className="text-sm text-blue-700 font-medium">
                          Status:
                        </span>
                        <span className="text-sm text-blue-600">
                          {entity.status}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Filing Agent Information */}
              {filingAgent.name && (
                <div className="p-5 bg-purple-50 rounded-lg border border-purple-200">
                  <h4 className="text-sm font-bold text-purple-900 flex items-center gap-2 mb-4">
                    <User className="w-4 h-4" />
                    Filing Agent
                  </h4>
                  <div className="space-y-3">
                    <div>
                      <p className="text-lg font-bold text-purple-700">
                        {filingAgent.name}
                      </p>
                      {filingAgent.title && (
                        <p className="text-sm text-purple-600 mt-1">
                          {filingAgent.title}
                        </p>
                      )}
                    </div>

                    {/* Contact Information */}
                    <div className="border-t border-purple-200 pt-3 space-y-2">
                      {filingAgent.email && (
                        <div className="flex items-center gap-2 text-sm">
                          <Mail className="w-4 h-4 text-purple-600" />
                          <a
                            href={`mailto:${filingAgent.email}`}
                            className="text-purple-600 hover:text-purple-800 hover:underline"
                          >
                            {filingAgent.email}
                          </a>
                        </div>
                      )}
                      {filingAgent.phone && (
                        <div className="flex items-center gap-2 text-sm">
                          <Phone className="w-4 h-4 text-purple-600" />
                          <a
                            href={`tel:${filingAgent.phone}`}
                            className="text-purple-600 hover:text-purple-800 hover:underline"
                          >
                            {filingAgent.phone}
                          </a>
                        </div>
                      )}
                      {filingAgent.linkedin && (
                        <div className="flex items-center gap-2 text-sm">
                          <LinkIcon className="w-4 h-4 text-purple-600" />
                          <a
                            href={filingAgent.linkedin}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-purple-600 hover:text-purple-800 flex items-center gap-1"
                          >
                            LinkedIn Profile
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      )}
                    </div>

                    {/* Other Businesses */}
                    {filingAgent.other_businesses &&
                      filingAgent.other_businesses.length > 0 && (
                        <div className="border-t border-purple-200 pt-3">
                          <p className="text-sm font-medium text-purple-700 mb-2">
                            Other Businesses:
                          </p>
                          <ul className="space-y-1">
                            {filingAgent.other_businesses.map(
                              (business: string, idx: number) => (
                                <li
                                  key={idx}
                                  className="text-sm text-purple-600 flex items-center gap-2"
                                >
                                  <Briefcase className="w-3 h-3" />
                                  {business}
                                </li>
                              )
                            )}
                          </ul>
                        </div>
                      )}
                  </div>
                </div>
              )}

              {/* Connections */}
              {connections && Object.keys(connections).length > 0 && (
                <div className="p-5 bg-indigo-50 rounded-lg border border-indigo-200">
                  <h4 className="text-sm font-bold text-indigo-900 flex items-center gap-2 mb-4">
                    <LinkIcon className="w-4 h-4" />
                    Business Connections
                  </h4>
                  <div className="space-y-3">
                    {connections.related_entities &&
                      connections.related_entities.length > 0 && (
                        <div>
                          <p className="text-sm font-medium text-indigo-800 mb-2">
                            Related Entities:
                          </p>
                          <ul className="space-y-1">
                            {connections.related_entities.map(
                              (entity: string, idx: number) => (
                                <li
                                  key={idx}
                                  className="text-sm text-indigo-600 pl-4 border-l-2 border-indigo-300"
                                >
                                  {entity}
                                </li>
                              )
                            )}
                          </ul>
                        </div>
                      )}
                    {connections.shared_agents &&
                      connections.shared_agents.length > 0 && (
                        <div className="border-t border-indigo-200 pt-3">
                          <p className="text-sm font-medium text-indigo-800 mb-2">
                            Shared Agents:
                          </p>
                          <ul className="space-y-1">
                            {connections.shared_agents.map(
                              (agent: string, idx: number) => (
                                <li
                                  key={idx}
                                  className="text-sm text-indigo-600 pl-4 border-l-2 border-indigo-300"
                                >
                                  {agent}
                                </li>
                              )
                            )}
                          </ul>
                        </div>
                      )}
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
                            (finding: string, idx: number) => (
                              <li
                                key={idx}
                                className="text-sm text-pink-700 flex items-start gap-2"
                              >
                                <span className="text-pink-500 mt-0.5">•</span>
                                {finding}
                              </li>
                            )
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
          {results && (
            <button
              onClick={() => {
                console.log("📋 EXPORTING_PEOPLE_RESULTS", results);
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
